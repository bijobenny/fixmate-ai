import re
from typing import List, Optional, Tuple

from fastapi import HTTPException, status

from app.core.config import get_settings
from app.core.security import sanitize_text
from app.database.models import ErrorAnalysisRepository
from app.rag.confidence import compute_retrieval_confidence
from app.rag.generator import (
    GeminiConfigurationError,
    GeminiGenerationError,
    generate_rag_response,
)
from app.rag.retriever import retrieve_relevant_chunks
from app.schemas.advanced import ErrorAnalyzeRequest, ErrorAnalyzeResponse
from app.schemas.chat import ConfidenceInfo, SourceReference
from app.services.chat_service import infer_category


def detect_error_signatures(raw_text: str) -> Tuple[str, List[str]]:
    """Extract common error codes, exceptions, and OS/language fingerprints from logs."""
    codes: List[str] = []

    patterns = [
        r"\b0x[0-9a-fA-F]{4,8}\b",
        r"\bERR_[A-Z0-9_]+\b",
        r"\bDNS_PROBE_[A-Z0-9_]+\b",
        r"\b[A-Za-z]+Error\b",
        r"\b[A-Za-z]+Exception\b",
        r"\bCRITICAL_[A-Z0-9_]+\b",
        r"\bVIDEO_[A-Z0-9_]+\b",
        r"\bVCRUNTIME[0-9_]+\.dll\b",
        r"\bMSVCP[0-9_]+\.dll\b",
        r"\bHTTP\s+[45]\d{2}\b",
    ]
    for pat in patterns:
        for m in re.findall(pat, raw_text):
            if m not in codes:
                codes.append(m)

    lower = raw_text.lower()
    os_or_lang = "General System / Application"
    if "traceback (most recent call last)" in lower or "modulenotfounderror" in lower or "pip" in lower:
        os_or_lang = "Python"
    elif "metro" in lower or "react native" in lower or "expo" in lower or "npm" in lower:
        os_or_lang = "JavaScript / React Native (Expo)"
    elif "cors" in lower or "fastapi" in lower or "uvicorn" in lower:
        os_or_lang = "FastAPI / Web API"
    elif "spooler" in lower or "0x0000011b" in lower or "printer" in lower:
        os_or_lang = "Windows Print Subsystem"
    elif "ipconfig" in lower or "nxdomain" in lower or "dns" in lower or "wi-fi" in lower:
        os_or_lang = "Network / TCP-IP / DNS"
    elif "bsod" in lower or ".dll" in lower or "c:\\windows" in lower or "sfc /scannow" in lower:
        os_or_lang = "Microsoft Windows"
    elif "android" in lower or "webview" in lower or "bluetooth" in lower:
        os_or_lang = "Mobile OS (Android / iOS)"

    return os_or_lang, codes[:8]


class ErrorAnalysisService:
    @staticmethod
    def analyze_error(
        payload: ErrorAnalyzeRequest,
        user_id: Optional[int] = None,
    ) -> ErrorAnalyzeResponse:
        settings = get_settings()
        threshold = (
            payload.similarity_threshold
            if payload.similarity_threshold is not None
            else settings.SIMILARITY_THRESHOLD
        )

        clean_input = sanitize_text(payload.error_text, max_length=8000)
        os_or_lang, detected_codes = detect_error_signatures(clean_input)
        category = infer_category(clean_input, payload.category)

        search_query = f"{os_or_lang} {' '.join(detected_codes)} {clean_input[:600]}".strip()

        retrieved = retrieve_relevant_chunks(
            query=search_query,
            category=category if category != "general" else None,
            similarity_threshold=threshold,
        )

        assessment = compute_retrieval_confidence(retrieved, similarity_threshold=threshold)
        confidence_info = ConfidenceInfo(
            level=assessment.level,  # type: ignore
            score=assessment.score,
            matched_chunks=assessment.matched_chunks,
            matched_documents=assessment.matched_documents,
            similarity_threshold=assessment.similarity_threshold,
            explanation=assessment.explanation,
            disclaimer=assessment.disclaimer,
        )

        sources = [
            SourceReference(
                document_name=ch.document_name,
                category=ch.category,
                page_number=ch.page_number,
                similarity_score=ch.similarity_score,
                excerpt=ch.text[:220] + ("..." if len(ch.text) > 220 else ""),
            )
            for ch in retrieved
        ]

        prompt_question = (
            f"Analyze this error/log ({os_or_lang}; detected codes: {', '.join(detected_codes) or 'None'}):\n"
            f"{clean_input[:2000]}"
        )

        try:
            answer_text, structured = generate_rag_response(
                question=prompt_question,
                retrieved_chunks=retrieved,
                language=payload.language,
                is_error_explanation=True,
            )
        except GeminiConfigurationError as exc:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)
            ) from exc
        except GeminiGenerationError as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)
            ) from exc

        saved = ErrorAnalysisRepository.save_analysis(
            user_id=user_id,
            raw_input=clean_input[:2000],
            detected_os_or_lang=os_or_lang,
            detected_codes=detected_codes,
            category=category,
            language=payload.language,
            explanation=answer_text,
            solutions=structured.model_dump(),
            confidence_label=f"{confidence_info.level} ({confidence_info.score:.2f})",
            sources=[s.model_dump() for s in sources],
        )

        return ErrorAnalyzeResponse(
            analysis_id=int(saved["id"]),
            detected_os_or_lang=os_or_lang,
            detected_codes=detected_codes,
            category=category,
            language=payload.language,
            answer_text=answer_text,
            structured_solution=structured,
            sources=sources,
            confidence=confidence_info,
            created_at=str(saved["created_at"]),
        )
