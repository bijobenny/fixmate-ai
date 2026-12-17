from typing import Optional

from fastapi import APIRouter, Depends

from app.core.security import get_optional_user_payload
from app.schemas.history import ConversationDetail, HistoryListResponse
from app.services.history_service import HistoryService

router = APIRouter(prefix="/api/history", tags=["Troubleshooting History"])


@router.get("", response_model=HistoryListResponse)
def list_history(
    user_payload: Optional[dict] = Depends(get_optional_user_payload),
) -> HistoryListResponse:
    user_id = int(user_payload["sub"]) if user_payload and "sub" in user_payload else None
    return HistoryService.list_user_conversations(user_id=user_id)


@router.get("/{conversation_id}", response_model=ConversationDetail)
def get_history_detail(
    conversation_id: str,
    user_payload: Optional[dict] = Depends(get_optional_user_payload),
) -> ConversationDetail:
    user_id = int(user_payload["sub"]) if user_payload and "sub" in user_payload else None
    return HistoryService.get_conversation(
        conversation_id=conversation_id,
        user_id=user_id,
    )


@router.delete("/{conversation_id}")
def delete_history_item(
    conversation_id: str,
    user_payload: Optional[dict] = Depends(get_optional_user_payload),
) -> dict:
    user_id = int(user_payload["sub"]) if user_payload and "sub" in user_payload else None
    return HistoryService.delete_conversation(
        conversation_id=conversation_id,
        user_id=user_id,
    )
