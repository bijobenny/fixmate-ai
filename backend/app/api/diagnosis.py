from typing import Optional

from fastapi import APIRouter, Depends, Request

from app.core.config import get_settings
from app.core.security import get_optional_user_payload, limiter
from app.schemas.advanced import (
    DiagnosisAnswerRequest,
    DiagnosisSkipRequest,
    DiagnosisStartRequest,
    DiagnosisStepResponse,
)
from app.services.diagnosis_service import DiagnosisService

router = APIRouter(prefix="/api/diagnosis", tags=["Interactive Diagnosis"])
settings = get_settings()


@router.post("/start", response_model=DiagnosisStepResponse)
@limiter.limit(settings.RATE_LIMIT_CHAT)
def start_diagnosis(
    request: Request,
    payload: DiagnosisStartRequest,
    user_payload: Optional[dict] = Depends(get_optional_user_payload),
) -> DiagnosisStepResponse:
    user_id = int(user_payload["sub"]) if user_payload and "sub" in user_payload else None
    return DiagnosisService.start_diagnosis(payload=payload, user_id=user_id)


@router.post("/answer", response_model=DiagnosisStepResponse)
@limiter.limit(settings.RATE_LIMIT_CHAT)
def answer_diagnosis(
    request: Request,
    payload: DiagnosisAnswerRequest,
    user_payload: Optional[dict] = Depends(get_optional_user_payload),
) -> DiagnosisStepResponse:
    user_id = int(user_payload["sub"]) if user_payload and "sub" in user_payload else None
    return DiagnosisService.submit_answer(payload=payload, user_id=user_id)


@router.post("/skip", response_model=DiagnosisStepResponse)
@limiter.limit(settings.RATE_LIMIT_CHAT)
def skip_diagnosis(
    request: Request,
    payload: DiagnosisSkipRequest,
    user_payload: Optional[dict] = Depends(get_optional_user_payload),
) -> DiagnosisStepResponse:
    user_id = int(user_payload["sub"]) if user_payload and "sub" in user_payload else None
    return DiagnosisService.skip_to_solution(payload=payload, user_id=user_id)


@router.get("/{session_id}", response_model=DiagnosisStepResponse)
def get_diagnosis(session_id: str) -> DiagnosisStepResponse:
    return DiagnosisService.get_session(session_id)
