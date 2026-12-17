from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request, status

from app.core.config import get_settings
from app.core.security import get_optional_user_payload, limiter, sanitize_text
from app.database.models import DeviceRepository
from app.schemas.advanced import (
    DeviceInfoRequest,
    DeviceInfoResponse,
    DiagnosisStartRequest,
    DiagnosisStepResponse,
)
from app.services.diagnosis_service import DiagnosisService

router = APIRouter(prefix="/api/diagnosis", tags=["Device & Interactive Diagnosis"])
settings = get_settings()


@router.post("/device", response_model=DeviceInfoResponse)
@limiter.limit(settings.RATE_LIMIT_CHAT)
def save_device_diagnosis(
    request: Request,
    payload: DeviceInfoRequest,
    user_payload: Optional[dict] = Depends(get_optional_user_payload),
) -> DeviceInfoResponse:
    if not payload.consent_granted:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="User consent is required before storing device diagnostic details.",
        )
    user_id = int(user_payload["sub"]) if user_payload and "sub" in user_payload else None
    rec = DeviceRepository.save_profile(
        user_id=user_id,
        os_name=sanitize_text(payload.os_name, max_length=80),
        os_version=sanitize_text(payload.os_version, max_length=80),
        device_type=sanitize_text(payload.device_type, max_length=60),
        device_model=sanitize_text(payload.device_model, max_length=120),
        available_ram=sanitize_text(payload.available_ram, max_length=60),
        storage_info=sanitize_text(payload.storage_info, max_length=80),
        software_details=sanitize_text(payload.software_details, max_length=300),
        consent_granted=payload.consent_granted,
        collection_source=sanitize_text(payload.collection_source, max_length=40),
    )
    return DeviceInfoResponse(
        device_profile_id=int(rec["id"]),
        os_name=rec["os_name"],
        os_version=rec["os_version"],
        device_type=rec["device_type"],
        device_model=rec["device_model"],
        available_ram=rec["available_ram"],
        storage_info=rec["storage_info"],
        software_details=rec["software_details"],
        collection_source=rec["collection_source"],
        created_at=str(rec["created_at"]),
    )


@router.get("/device/latest", response_model=Optional[DeviceInfoResponse])
def get_latest_device(
    user_payload: Optional[dict] = Depends(get_optional_user_payload),
) -> Optional[DeviceInfoResponse]:
    user_id = int(user_payload["sub"]) if user_payload and "sub" in user_payload else None
    rec = DeviceRepository.get_latest(user_id=user_id)
    if not rec:
        return None
    return DeviceInfoResponse(
        device_profile_id=int(rec["id"]),
        os_name=rec["os_name"],
        os_version=rec["os_version"],
        device_type=rec["device_type"],
        device_model=rec["device_model"],
        available_ram=rec["available_ram"],
        storage_info=rec["storage_info"],
        software_details=rec["software_details"],
        collection_source=rec["collection_source"],
        created_at=str(rec["created_at"]),
    )


@router.post("/questions", response_model=DiagnosisStepResponse)
@limiter.limit(settings.RATE_LIMIT_CHAT)
def generate_diagnostic_questions(
    request: Request,
    payload: DiagnosisStartRequest,
    user_payload: Optional[dict] = Depends(get_optional_user_payload),
) -> DiagnosisStepResponse:
    user_id = int(user_payload["sub"]) if user_payload and "sub" in user_payload else None
    return DiagnosisService.start_diagnosis(payload=payload, user_id=user_id)
