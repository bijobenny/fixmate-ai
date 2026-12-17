from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request, status

from app.core.config import get_settings
from app.core.security import get_optional_user_payload, limiter
from app.database.history import HistoryRepository
from app.schemas.advanced import (
    HybridChatRequest,
    HybridChatResponse,
    PersonalizedChatRequest,
    PersonalizedChatResponse,
)
from app.schemas.chat import ChatRequest, ChatResponse, FeedbackRequest
from app.services.chat_service import ChatService
from app.services.hybrid_chat_service import HybridChatService
from app.services.personalized_rag import PersonalizedRAGService

router = APIRouter(prefix="/api/chat", tags=["Troubleshooting Chat"])
settings = get_settings()


@router.post("", response_model=ChatResponse)
@limiter.limit(settings.RATE_LIMIT_CHAT)
def ask_troubleshooting(
    request: Request,
    payload: ChatRequest,
    user_payload: Optional[dict] = Depends(get_optional_user_payload),
) -> ChatResponse:
    user_id = int(user_payload["sub"]) if user_payload and "sub" in user_payload else None
    return ChatService.process_chat(payload=payload, user_id=user_id)


@router.post("/personalized", response_model=PersonalizedChatResponse)
@limiter.limit(settings.RATE_LIMIT_CHAT)
def ask_personalized_troubleshooting(
    request: Request,
    payload: PersonalizedChatRequest,
    user_payload: Optional[dict] = Depends(get_optional_user_payload),
) -> PersonalizedChatResponse:
    user_id = int(user_payload["sub"]) if user_payload and "sub" in user_payload else None
    return PersonalizedRAGService.run_personalized_troubleshooting(
        payload=payload, user_id=user_id
    )


@router.post("/hybrid", response_model=HybridChatResponse)
@limiter.limit(settings.RATE_LIMIT_CHAT)
def ask_hybrid_troubleshooting(
    request: Request,
    payload: HybridChatRequest,
    user_payload: Optional[dict] = Depends(get_optional_user_payload),
) -> HybridChatResponse:
    """Hybrid RAG + Serper Google Search fallback troubleshooting endpoint."""
    user_id = int(user_payload["sub"]) if user_payload and "sub" in user_payload else None
    return HybridChatService.process_hybrid_chat(payload=payload, user_id=user_id)


@router.post("/feedback")
def submit_feedback(payload: FeedbackRequest) -> dict:
    updated = HistoryRepository.set_message_feedback(
        message_id=payload.message_id,
        is_helpful=payload.is_helpful,
    )
    if not updated:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Message {payload.message_id} not found.",
        )
    return {
        "status": "recorded",
        "message_id": payload.message_id,
        "is_helpful": payload.is_helpful,
    }
