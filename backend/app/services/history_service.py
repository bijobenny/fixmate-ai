from typing import Optional

from fastapi import HTTPException, status

from app.database.history import HistoryRepository
from app.schemas.history import (
    ConversationDetail,
    ConversationSummary,
    HistoryListResponse,
    HistoryMessageItem,
)


class HistoryService:
    @staticmethod
    def list_user_conversations(user_id: Optional[int] = None) -> HistoryListResponse:
        rows = HistoryRepository.list_conversations(user_id=user_id)
        summaries = [ConversationSummary(**row) for row in rows]
        return HistoryListResponse(conversations=summaries, total=len(summaries))

    @staticmethod
    def get_conversation(
        conversation_id: str, user_id: Optional[int] = None
    ) -> ConversationDetail:
        detail = HistoryRepository.get_conversation_detail(
            conversation_id=conversation_id,
            user_id=user_id,
        )
        if not detail:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Conversation '{conversation_id}' not found.",
            )
        return ConversationDetail(
            conversation_id=detail["conversation_id"],
            title=detail["title"],
            category=detail["category"],
            language=detail["language"],
            created_at=detail["created_at"],
            updated_at=detail["updated_at"],
            messages=[HistoryMessageItem(**m) for m in detail["messages"]],
        )

    @staticmethod
    def delete_conversation(
        conversation_id: str, user_id: Optional[int] = None
    ) -> dict:
        deleted = HistoryRepository.delete_conversation(
            conversation_id=conversation_id,
            user_id=user_id,
        )
        if not deleted:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Conversation '{conversation_id}' not found.",
            )
        return {"deleted": True, "conversation_id": conversation_id}
