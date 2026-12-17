from typing import Optional

from fastapi import APIRouter, Depends, File, Form, Request, UploadFile

from app.core.config import get_settings
from app.core.security import get_optional_user_payload, limiter
from app.database.models import ImageRepository
from app.schemas.advanced import ImageAnalyzeResponse
from app.services.image_service import ImageAnalysisService

router = APIRouter(prefix="/api/image", tags=["Screenshot & Image Analysis"])
settings = get_settings()


@router.post("/analyze", response_model=ImageAnalyzeResponse)
@limiter.limit(settings.RATE_LIMIT_CHAT)
async def analyze_error_screenshot(
    request: Request,
    file: UploadFile = File(...),
    user_note: str = Form(default=""),
    language: str = Form(default="en"),
    user_payload: Optional[dict] = Depends(get_optional_user_payload),
) -> ImageAnalyzeResponse:
    user_id = int(user_payload["sub"]) if user_payload and "sub" in user_payload else None
    lang = "ml" if language == "ml" else "en"
    return await ImageAnalysisService.analyze_error_image(
        file=file,
        user_note=user_note,
        language=lang,
        user_id=user_id,
    )


@router.get("/history")
def list_image_history(
    user_payload: Optional[dict] = Depends(get_optional_user_payload),
) -> dict:
    user_id = int(user_payload["sub"]) if user_payload and "sub" in user_payload else None
    return {"items": ImageRepository.list_records(user_id=user_id)}
