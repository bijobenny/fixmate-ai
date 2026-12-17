import base64
import io
import uuid
from pathlib import Path
from typing import Optional

from fastapi import HTTPException, UploadFile, status
from PIL import Image, UnidentifiedImageError

from app.core.config import get_settings
from app.core.security import resolve_safe_subpath, safe_filename, sanitize_text
from app.database.models import ImageRepository
from app.rag.generator import (
    GeminiConfigurationError,
    GeminiGenerationError,
    analyze_screenshot_with_gemini,
)
from app.schemas.advanced import ImageAnalyzeResponse
from app.schemas.chat import ChatRequest
from app.services.chat_service import ChatService

ALLOWED_IMAGE_EXTENSIONS = (".png", ".jpg", ".jpeg", ".webp")
ALLOWED_MIME_TYPES = {
    "PNG": "image/png",
    "JPEG": "image/jpeg",
    "WEBP": "image/webp",
}


class ImageAnalysisService:
    @staticmethod
    async def analyze_error_image(
        file: UploadFile,
        user_note: str = "",
        language: str = "en",
        user_id: Optional[int] = None,
    ) -> ImageAnalyzeResponse:
        settings = get_settings()
        clean_name = safe_filename(file.filename or "screenshot.png", ALLOWED_IMAGE_EXTENSIONS)
        raw_bytes = await file.read()

        if not raw_bytes:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Uploaded image file is empty.",
            )
        if len(raw_bytes) > settings.MAX_IMAGE_SIZE_BYTES:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail=f"Image exceeds maximum allowed size of {settings.MAX_IMAGE_SIZE_BYTES // (1024 * 1024)} MB.",
            )

        try:
            with Image.open(io.BytesIO(raw_bytes)) as img:
                img.verify()
            with Image.open(io.BytesIO(raw_bytes)) as img_meta:
                fmt = (img_meta.format or "").upper()
        except (UnidentifiedImageError, Exception) as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid or corrupted image file. Upload a valid PNG, JPG, or WEBP screenshot.",
            ) from exc

        mime_type = ALLOWED_MIME_TYPES.get(fmt)
        if not mime_type:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Unsupported image format '{fmt}'. Allowed: PNG, JPEG, WEBP.",
            )

        upload_root = settings.resolve_path(settings.UPLOAD_DIR) / "error_images"
        upload_root.mkdir(parents=True, exist_ok=True)
        stored_name = f"{uuid.uuid4().hex[:12]}_{clean_name}"
        target_path = resolve_safe_subpath(upload_root, stored_name)
        target_path.write_bytes(raw_bytes)

        clean_note = sanitize_text(user_note, max_length=600)
        image_b64 = base64.b64encode(raw_bytes).decode("ascii")

        try:
            extracted = analyze_screenshot_with_gemini(
                image_b64=image_b64,
                mime_type=mime_type,
                user_note=clean_note,
                language=language,
            )
        except GeminiConfigurationError as exc:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)
            ) from exc
        except GeminiGenerationError as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)
            ) from exc

        detected_cat = extracted["detected_category"]
        if detected_cat not in (
            "computer",
            "network",
            "printer",
            "mobile",
            "software",
            "programming",
            "general",
        ):
            detected_cat = "general"

        # Handle unclear screenshots honestly without fabricating details
        if extracted.get("unclear_screenshot"):
            rec = ImageRepository.save_record(
                user_id=user_id,
                conversation_id=None,
                filename=clean_name,
                stored_path=str(Path("uploads") / "error_images" / stored_name),
                mime_type=mime_type,
                file_size=len(raw_bytes),
                extracted_text="",
                detected_category=detected_cat,
                analysis=extracted,
            )
            return ImageAnalyzeResponse(
                image_id=int(rec["id"]),
                filename=clean_name,
                unclear_screenshot=True,
                clarification_question=extracted.get("clarification_question")
                or "I could not clearly read an error message in this screenshot. Please describe the issue or upload a clearer image.",
                extracted_text="",
                detected_category=detected_cat,
                detected_software_or_os=extracted.get("detected_software_or_os") or "Unknown",
                short_issue_title="Clarification Needed",
                rag_response=None,
            )

        rag_query = extracted["rag_search_query"]
        if extracted["extracted_text"]:
            rag_query = f"{extracted['extracted_text']}\n{clean_note}".strip()

        chat_res = ChatService.process_chat(
            ChatRequest(
                question=rag_query,
                category=detected_cat,  # type: ignore
                language="ml" if language == "ml" else "en",
                is_error_explanation=True,
            ),
            user_id=user_id,
        )

        rec = ImageRepository.save_record(
            user_id=user_id,
            conversation_id=chat_res.conversation_id,
            filename=clean_name,
            stored_path=str(Path("uploads") / "error_images" / stored_name),
            mime_type=mime_type,
            file_size=len(raw_bytes),
            extracted_text=extracted["extracted_text"],
            detected_category=detected_cat,
            analysis=extracted,
        )

        return ImageAnalyzeResponse(
            image_id=int(rec["id"]),
            filename=clean_name,
            unclear_screenshot=False,
            clarification_question=None,
            extracted_text=extracted["extracted_text"] or "Error context extracted from image.",
            detected_category=detected_cat,
            detected_software_or_os=extracted.get("detected_software_or_os") or "Unknown",
            short_issue_title=extracted["short_issue_title"],
            rag_response=chat_res,
        )
