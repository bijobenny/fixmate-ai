import uuid
from typing import Optional

from fastapi import HTTPException, status

from app.core.config import get_settings
from app.core.security import sanitize_text
from app.database.history import HistoryRepository
from app.rag.confidence import compute_retrieval_confidence
from app.rag.generator import (
    GeminiConfigurationError,
    GeminiGenerationError,
    generate_rag_response,
)
from app.rag.retriever import retrieve_relevant_chunks
from app.schemas.chat import ChatRequest, ChatResponse, ConfidenceInfo, SourceReference


def infer_category(question: str, requested_category: Optional[str]) -> str:
    if requested_category and requested_category != "general":
        return requested_category
    q = question.lower()
    if any(k in q for k in ("wifi", "wi-fi", "internet", "dns", "router", "network", "vpn")):
        return "network"
    if any(k in q for k in ("printer", "print", "spooler", "ink", "paper jam", "toner", "0x0000011b")):
        return "printer"
    if any(k in q for k in ("python", "pip", "fastapi", "cors", "javascript", "react", "git", "syntax", "traceback", "modulenotfounderror")):
        return "programming"
    if any(k in q for k in ("phone", "android", "iphone", "mobile", "bluetooth", "battery", "overheating")):
        return "mobile"
    if any(k in q for k in ("dll", "vcruntime", "browser", "chrome", "install", "update", "crash", "software")):
        return "software"
    if any(k in q for k in ("laptop", "computer", "pc", "windows", "macos", "blue screen", "bsod", "fan", "slow")):
        return "computer"
    return "general"


class ChatService:
    @staticmethod
    def process_chat(
        payload: ChatRequest,
        user_id: Optional[int] = None,
    ) -> ChatResponse:
        settings = get_settings()
        threshold = (
            payload.similarity_threshold
            if payload.similarity_threshold is not None
            else settings.SIMILARITY_THRESHOLD
        )

        clean_question = sanitize_text(payload.question, max_length=2000)
        category = infer_category(clean_question, payload.category)
        conversation_id = payload.conversation_id or f"conv-{uuid.uuid4().hex[:12]}"

        recent_history = HistoryRepository.get_recent_messages(conversation_id, limit=6)

        title = clean_question[:80] + ("..." if len(clean_question) > 80 else "")
        HistoryRepository.ensure_conversation(
            conversation_id=conversation_id,
            user_id=user_id,
            title=title,
            category=category,
            language=payload.language,
        )

        HistoryRepository.add_message(
            conversation_id=conversation_id,
            role="user",
            content=clean_question,
        )

        retrieved = retrieve_relevant_chunks(
            query=clean_question,
            category=category if category != "general" else None,
            similarity_threshold=threshold,
        )

        assessment = compute_retrieval_confidence(retrieved, similarity_threshold=threshold)
        confidence_info = ConfidenceInfo(
            level=assessment.level,  # type: ignore
            score=assessment.score,
            matched_chunks=assessment.matched_chunks,
            matched_documents=assessment.matched_documents,
            similarity_threshold=assessment.similarity_threshold,
            explanation=assessment.explanation,
            disclaimer=assessment.disclaimer,
        )

        sources = [
            SourceReference(
                document_name=ch.document_name,
                category=ch.category,
                page_number=ch.page_number,
                similarity_score=ch.similarity_score,
                excerpt=ch.text[:220] + ("..." if len(ch.text) > 220 else ""),
            )
            for ch in retrieved
        ]

        try:
            answer_text, structured = generate_rag_response(
                question=clean_question,
                retrieved_chunks=retrieved,
                language=payload.language,
                conversation_history=recent_history,
                is_error_explanation=payload.is_error_explanation,
            )
        except GeminiConfigurationError as exc:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=str(exc),
            ) from exc
        except GeminiGenerationError as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=str(exc),
            ) from exc

        sources_dict = [s.model_dump() for s in sources]
        structured_dict = structured.model_dump()
        structured_dict["confidence"] = confidence_info.model_dump()

        assistant_msg = HistoryRepository.add_message(
            conversation_id=conversation_id,
            role="assistant",
            content=answer_text,
            structured=structured_dict,
            sources=sources_dict,
        )

        return ChatResponse(
            conversation_id=conversation_id,
            message_id=int(assistant_msg["id"]),
            question=clean_question,
            answer_text=answer_text,
            category=category,
            language=payload.language,
            structured_solution=structured,
            sources=sources,
            confidence=confidence_info,
            created_at=str(assistant_msg["created_at"]),
        )
