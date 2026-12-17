from typing import Optional

from fastapi import APIRouter, Depends

from app.core.security import get_optional_user_payload
from app.schemas.advanced import (
    TroubleshootingFeedbackRequest,
    TroubleshootingProgressRequest,
    TroubleshootingRunResponse,
    TroubleshootingStartRequest,
    TroubleshootingStepActionRequest,
)
from app.services.troubleshooting_service import TroubleshootingService

router = APIRouter(prefix="/api/troubleshooting", tags=["Interactive Troubleshooting"])


@router.post("/progress", response_model=TroubleshootingRunResponse)
def update_troubleshooting_progress(
    payload: TroubleshootingProgressRequest,
) -> TroubleshootingRunResponse:
    return TroubleshootingService.apply_step_action(
        run_id=payload.run_id,
        payload=TroubleshootingStepActionRequest(action=payload.action, note=payload.note),
    )


@router.post("/start", response_model=TroubleshootingRunResponse)
def start_troubleshooting_run(
    payload: TroubleshootingStartRequest,
    user_payload: Optional[dict] = Depends(get_optional_user_payload),
) -> TroubleshootingRunResponse:
    user_id = int(user_payload["sub"]) if user_payload and "sub" in user_payload else None
    return TroubleshootingService.start_run(payload=payload, user_id=user_id)


@router.get("/{run_id}", response_model=TroubleshootingRunResponse)
def get_troubleshooting_run(run_id: str) -> TroubleshootingRunResponse:
    return TroubleshootingService.get_run(run_id)


@router.post("/{run_id}/step", response_model=TroubleshootingRunResponse)
def advance_troubleshooting_step(
    run_id: str,
    payload: TroubleshootingStepActionRequest,
) -> TroubleshootingRunResponse:
    return TroubleshootingService.apply_step_action(run_id=run_id, payload=payload)


@router.post("/{run_id}/feedback", response_model=TroubleshootingRunResponse)
def submit_troubleshooting_resolution(
    run_id: str,
    payload: TroubleshootingFeedbackRequest,
) -> TroubleshootingRunResponse:
    return TroubleshootingService.submit_resolution_feedback(run_id=run_id, payload=payload)
