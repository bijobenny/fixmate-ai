from typing import Optional

from fastapi import APIRouter, Depends, Request

from app.core.config import get_settings
from app.core.security import get_optional_user_payload, limiter
from app.database.models import ErrorAnalysisRepository
from app.schemas.advanced import ErrorAnalyzeRequest, ErrorAnalyzeResponse
from app.services.error_analysis_service import ErrorAnalysisService

router = APIRouter(prefix="/api/errors", tags=["Error & Log Analyzer"])
settings = get_settings()


@router.post("/analyze", response_model=ErrorAnalyzeResponse)
@limiter.limit(settings.RATE_LIMIT_CHAT)
def analyze_error_log(
    request: Request,
    payload: ErrorAnalyzeRequest,
    user_payload: Optional[dict] = Depends(get_optional_user_payload),
) -> ErrorAnalyzeResponse:
    user_id = int(user_payload["sub"]) if user_payload and "sub" in user_payload else None
    return ErrorAnalysisService.analyze_error(payload=payload, user_id=user_id)


@router.get("/history")
def get_error_history(
    user_payload: Optional[dict] = Depends(get_optional_user_payload),
) -> dict:
    user_id = int(user_payload["sub"]) if user_payload and "sub" in user_payload else None
    return {"items": ErrorAnalysisRepository.list_recent(user_id=user_id)}
