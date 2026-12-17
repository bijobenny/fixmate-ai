from typing import List, Literal, Optional
from pydantic import BaseModel, Field, field_validator


CategoryLiteral = Literal[
    "computer",
    "network",
    "printer",
    "mobile",
    "software",
    "programming",
    "general",
]


class SourceReference(BaseModel):
    document_name: str
    category: str
    page_number: int
    similarity_score: float
    excerpt: str


class ConfidenceInfo(BaseModel):
    level: Literal["High", "Medium", "Low", "None"]
    score: float
    matched_chunks: int
    matched_documents: int
    similarity_threshold: float
    explanation: str
    disclaimer: str


class SolutionStep(BaseModel):
    step: int
    title: str
    instruction: str


class StructuredSolution(BaseModel):
    problem_summary: str
    possible_causes: List[str]
    step_by_step_solution: List[SolutionStep]
    safety_warnings: List[str] = Field(default_factory=list)
    additional_tips: List[str] = Field(default_factory=list)
    found_in_knowledge_base: bool = True


class ChatRequest(BaseModel):
    question: str = Field(..., min_length=2, max_length=2000)
    category: Optional[CategoryLiteral] = None
    conversation_id: Optional[str] = Field(default=None, max_length=80)
    language: Literal["en", "ml"] = "en"
    is_error_explanation: bool = False
    similarity_threshold: Optional[float] = Field(default=None, ge=0.0, le=0.95)

    @field_validator("question")
    @classmethod
    def clean_question(cls, v: str) -> str:
        q = v.strip()
        if len(q) < 2:
            raise ValueError("Question must contain at least 2 characters.")
        return q


class ChatResponse(BaseModel):
    conversation_id: str
    message_id: int
    question: str
    answer_text: str
    category: str
    language: str
    structured_solution: StructuredSolution
    sources: List[SourceReference]
    confidence: Optional[ConfidenceInfo] = None
    created_at: str


class FeedbackRequest(BaseModel):
    message_id: int = Field(..., gt=0)
    is_helpful: bool
    comment: Optional[str] = Field(default=None, max_length=500)
