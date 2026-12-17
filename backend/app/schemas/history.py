from typing import Any, Dict, List, Optional
from pydantic import BaseModel


class HistoryMessageItem(BaseModel):
    id: int
    role: str
    content: str
    structured_json: Optional[Dict[str, Any]] = None
    sources_json: Optional[List[Dict[str, Any]]] = None
    search_mode: Optional[str] = "internal_first"
    source_type: Optional[str] = "internal_kb"
    web_sources_json: Optional[List[Dict[str, Any]]] = None
    fallback_triggered: bool = False
    retrieval_info_json: Optional[Dict[str, Any]] = None
    feedback: Optional[int] = None
    created_at: str


class ConversationSummary(BaseModel):
    conversation_id: str
    title: str
    category: str
    language: str
    last_question: Optional[str] = None
    last_answer: Optional[str] = None
    message_count: int
    created_at: str
    updated_at: str


class ConversationDetail(BaseModel):
    conversation_id: str
    title: str
    category: str
    language: str
    created_at: str
    updated_at: str
    messages: List[HistoryMessageItem]


class HistoryListResponse(BaseModel):
    conversations: List[ConversationSummary]
    total: int
