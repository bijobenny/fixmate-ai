from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field

from app.schemas.chat import CategoryLiteral, ChatResponse, ConfidenceInfo, SolutionStep, SourceReference, StructuredSolution


# --- Interactive Diagnosis ---
class DiagnosisStartRequest(BaseModel):
    problem: str = Field(..., min_length=3, max_length=1500)
    category: Optional[CategoryLiteral] = None
    language: Literal["en", "ml"] = "en"


class DiagnosisAnswerRequest(BaseModel):
    session_id: str = Field(..., min_length=4, max_length=80)
    answer: str = Field(..., min_length=1, max_length=1000)


class DiagnosisSkipRequest(BaseModel):
    session_id: str = Field(..., min_length=4, max_length=80)


class DiagnosisStepResponse(BaseModel):
    session_id: str
    status: Literal["in_progress", "ready", "skipped", "completed"]
    category: str
    language: str
    question_number: int
    next_question: Optional[str] = None
    suggested_quick_replies: List[str] = Field(default_factory=list)
    answers: List[Dict[str, str]] = Field(default_factory=list)
    final_solution: Optional[ChatResponse] = None


# --- Error Log & Code Analyzer ---
class ErrorAnalyzeRequest(BaseModel):
    error_text: str = Field(..., min_length=3, max_length=8000)
    category: Optional[CategoryLiteral] = None
    language: Literal["en", "ml"] = "en"
    similarity_threshold: Optional[float] = Field(default=None, ge=0.0, le=0.95)


class ErrorAnalyzeResponse(BaseModel):
    analysis_id: int
    detected_os_or_lang: str
    detected_codes: List[str]
    category: str
    language: str
    answer_text: str
    structured_solution: StructuredSolution
    sources: List[SourceReference]
    confidence: ConfidenceInfo
    created_at: str


# --- Screenshot / Image Analysis ---
class ImageAnalyzeResponse(BaseModel):
    image_id: int
    filename: str
    unclear_screenshot: bool = False
    clarification_question: Optional[str] = None
    extracted_text: str
    detected_category: str
    detected_software_or_os: str = "Unknown"
    short_issue_title: str
    rag_response: Optional[ChatResponse] = None


# --- Interactive Step-by-Step Troubleshooting ---
class TroubleshootingStartRequest(BaseModel):
    problem_title: str = Field(..., min_length=2, max_length=200)
    category: CategoryLiteral = "general"
    steps: List[SolutionStep] = Field(..., min_length=1)
    conversation_id: Optional[str] = None
    message_id: Optional[int] = None


class TroubleshootingStepActionRequest(BaseModel):
    action: Literal["fixed", "not_fixed", "back"]
    note: Optional[str] = Field(default=None, max_length=500)


class TroubleshootingFeedbackRequest(BaseModel):
    resolved: bool
    note: Optional[str] = Field(default=None, max_length=500)


class TroubleshootingRunResponse(BaseModel):
    run_id: str
    problem_title: str
    category: str
    status: Literal["in_progress", "resolved", "unresolved"]
    current_step_index: int
    total_steps: int
    steps: List[SolutionStep]
    completed_steps: List[Dict[str, Any]]
    resolved_by_step: Optional[int] = None
    feedback_note: Optional[str] = None
    created_at: str
    updated_at: str


# --- Research Evaluation ---
class EvaluationRunRequest(BaseModel):
    run_name: str = Field(default="RAG vs Baseline Comparison", max_length=120)
    top_k: int = Field(default=4, ge=1, le=10)
    similarity_threshold: float = Field(default=0.25, ge=0.0, le=0.95)
    include_live_gemini: bool = False


# --- Automatic Device / System Diagnosis ---
class DeviceInfoRequest(BaseModel):
    os_name: str = Field(..., min_length=1, max_length=80)
    os_version: str = Field(default="", max_length=80)
    device_type: str = Field(default="Laptop / Desktop", max_length=60)
    device_model: str = Field(default="", max_length=120)
    available_ram: str = Field(default="", max_length=60)
    storage_info: str = Field(default="", max_length=80)
    software_details: str = Field(default="", max_length=300)
    consent_granted: bool = True
    collection_source: str = Field(default="auto+manual", max_length=40)


class DeviceInfoResponse(BaseModel):
    device_profile_id: int
    os_name: str
    os_version: str
    device_type: str
    device_model: str
    available_ram: str
    storage_info: str
    software_details: str
    collection_source: str
    created_at: str


# --- Personalized RAG Troubleshooting ---
class PersonalizedChatRequest(BaseModel):
    question: str = Field(..., min_length=2, max_length=2000)
    category: Optional[CategoryLiteral] = None
    language: Literal["en", "ml"] = "en"
    device_info: Optional[DeviceInfoRequest] = None
    device_profile_id: Optional[int] = None
    extracted_error: Optional[str] = Field(default=None, max_length=2000)
    image_id: Optional[int] = None
    diagnostic_session_id: Optional[str] = None
    diagnostic_answers: List[Dict[str, str]] = Field(default_factory=list)
    similarity_threshold: Optional[float] = Field(default=None, ge=0.0, le=0.95)


class PersonalizedChatResponse(BaseModel):
    personalized_id: int
    conversation_id: str
    message_id: int
    problem_summary: str
    detected_error: str
    device_information: Dict[str, Any]
    possible_root_causes: List[str]
    recommended_solutions: List[str]
    step_by_step_instructions: List[SolutionStep]
    safety_warnings: List[str]
    general_suggestions: List[str]
    knowledge_base_supported: bool
    troubleshooting_success_check: str
    confidence: ConfidenceInfo
    sources: List[SourceReference]
    answer_text: str
    created_at: str


class TroubleshootingProgressRequest(BaseModel):
    run_id: str
    action: Literal["fixed", "not_fixed", "back"]
    note: Optional[str] = Field(default=None, max_length=500)


# --- Hybrid RAG + Serper Google Search ---
HybridSearchMode = Literal["internal_first", "web_search", "hybrid"]
HybridSourceType = Literal["internal_kb", "web_search", "hybrid", "general_chat", "insufficient"]


class WebSourceReference(BaseModel):
    title: str
    url: str
    domain: str
    snippet: str
    position: int = 1
    favicon_url: Optional[str] = None
    credibility_score: float = 0.0


class EvidenceBreakdown(BaseModel):
    internal_pdf_supported: List[str] = Field(default_factory=list)
    web_search_supported: List[str] = Field(default_factory=list)
    general_ai_explanation: List[str] = Field(default_factory=list)


class HybridChatRequest(BaseModel):
    question: str = Field(..., min_length=1, max_length=2000)
    category: Optional[CategoryLiteral] = None
    conversation_id: Optional[str] = None
    language: Literal["en", "ml"] = "en"
    search_mode: HybridSearchMode = "internal_first"
    device_context: Optional[str] = Field(default=None, max_length=500)
    similarity_threshold: Optional[float] = Field(default=None, ge=0.0, le=0.95)


class HybridChatResponse(BaseModel):
    conversation_id: str
    message_id: int
    answer_text: str
    structured_solution: StructuredSolution
    source_type: HybridSourceType
    search_mode: HybridSearchMode
    internal_sources: List[SourceReference] = Field(default_factory=list)
    web_sources: List[WebSourceReference] = Field(default_factory=list)
    retrieval_confidence: ConfidenceInfo
    fallback_triggered: bool = False
    conflict_notice: Optional[str] = None
    evidence_breakdown: EvidenceBreakdown = Field(default_factory=EvidenceBreakdown)
    processing_steps: List[str] = Field(default_factory=list)
    search_query_used: Optional[str] = None
    created_at: str
