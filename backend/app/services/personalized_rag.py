import uuid
from typing import Any, Dict, List, Optional

from fastapi import HTTPException, status

from app.core.config import get_settings
from app.core.security import sanitize_text
from app.database.history import HistoryRepository
from app.database.models import (
    DeviceRepository,
    DiagnosticRepository,
    PersonalizedSolutionRepository,
)
from app.rag.confidence import compute_retrieval_confidence
from app.rag.generator import (
    GeminiConfigurationError,
    GeminiGenerationError,
    generate_personalized_rag_response,
)
from app.rag.retriever import retrieve_relevant_chunks
from app.schemas.advanced import PersonalizedChatRequest, PersonalizedChatResponse
from app.schemas.chat import ConfidenceInfo, SolutionStep, SourceReference
from app.services.chat_service import infer_category


class PersonalizedRAGService:
    @staticmethod
    def run_personalized_troubleshooting(
        payload: PersonalizedChatRequest,
        user_id: Optional[int] = None,
    ) -> PersonalizedChatResponse:
        settings = get_settings()
        threshold = (
            payload.similarity_threshold
            if payload.similarity_threshold is not None
            else settings.SIMILARITY_THRESHOLD
        )

        clean_question = sanitize_text(payload.question, max_length=2000)
        detected_error = sanitize_text(payload.extracted_error or "", max_length=1500)

        # Resolve device context (inline -> device_profile_id -> latest saved)
        device_info: Dict[str, Any] = {}
        device_profile_id = payload.device_profile_id
        if payload.device_info:
            device_info = payload.device_info.model_dump()
        elif device_profile_id:
            latest = DeviceRepository.get_latest(user_id=user_id)
            if latest and int(latest["id"]) == device_profile_id:
                device_info = {
                    "os_name": latest["os_name"],
                    "os_version": latest["os_version"],
                    "device_type": latest["device_type"],
                    "device_model": latest["device_model"],
                    "available_ram": latest["available_ram"],
                    "storage_info": latest["storage_info"],
                    "software_details": latest["software_details"],
                }
        else:
            latest = DeviceRepository.get_latest(user_id=user_id)
            if latest:
                device_profile_id = int(latest["id"])
                device_info = {
                    "os_name": latest["os_name"],
                    "os_version": latest["os_version"],
                    "device_type": latest["device_type"],
                    "device_model": latest["device_model"],
                    "available_ram": latest["available_ram"],
                    "storage_info": latest["storage_info"],
                    "software_details": latest["software_details"],
                }

        # Resolve diagnostic Q&A answers
        diag_answers: List[Dict[str, str]] = list(payload.diagnostic_answers)
        if payload.diagnostic_session_id and not diag_answers:
            diag = DiagnosticRepository.get_session(payload.diagnostic_session_id)
            if diag:
                diag_answers = diag.get("answers") or []

        # Combine complete problem context into semantic retrieval query
        context_parts = [clean_question]
        if detected_error:
            context_parts.append(detected_error)
        if device_info.get("os_name"):
            context_parts.append(
                f"{device_info.get('os_name', '')} {device_info.get('os_version', '')} {device_info.get('device_type', '')}"
            )
        if diag_answers:
            context_parts.append(
                " ".join(f"{a.get('question', '')} {a.get('answer', '')}" for a in diag_answers)
            )
        combined_query = " | ".join(p.strip() for p in context_parts if p.strip())

        category = infer_category(combined_query, payload.category)

        retrieved = retrieve_relevant_chunks(
            query=combined_query,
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

        try:
            gen = generate_personalized_rag_response(
                question=clean_question,
                retrieved_chunks=retrieved,
                device_info=device_info,
                detected_error=detected_error,
                diagnostic_answers=diag_answers,
                language=payload.language,
            )
        except GeminiConfigurationError as exc:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)
            ) from exc
        except GeminiGenerationError as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)
            ) from exc

        conversation_id = f"conv-{uuid.uuid4().hex[:12]}"
        HistoryRepository.ensure_conversation(
            conversation_id=conversation_id,
            user_id=user_id,
            title=clean_question[:80],
            category=category,
            language=payload.language,
        )
        HistoryRepository.add_message(
            conversation_id=conversation_id,
            role="user",
            content=clean_question,
        )
        steps_models = [SolutionStep(**s) for s in gen["step_by_step_instructions"]]
        structured_payload = {
            "problem_summary": gen["problem_summary"],
            "possible_causes": gen["possible_root_causes"],
            "step_by_step_solution": [s.model_dump() for s in steps_models],
            "safety_warnings": gen["safety_warnings"],
            "additional_tips": gen["general_suggestions"],
            "found_in_knowledge_base": gen["knowledge_base_supported"],
            "confidence": confidence_info.model_dump(),
            "device_information": device_info,
            "detected_error": gen["detected_error"],
        }
        msg_row = HistoryRepository.add_message(
            conversation_id=conversation_id,
            role="assistant",
            content=gen["answer_text"],
            structured=structured_payload,
            sources=[s.model_dump() for s in sources],
        )

        pers_row = PersonalizedSolutionRepository.save_solution(
            user_id=user_id,
            conversation_id=conversation_id,
            device_profile_id=device_profile_id,
            image_id=payload.image_id,
            diagnostic_session_id=payload.diagnostic_session_id,
            problem_summary=gen["problem_summary"],
            detected_error=gen["detected_error"],
            device_info=device_info,
            root_causes=gen["possible_root_causes"],
            recommended_solutions=gen["recommended_solutions"],
            steps=[s.model_dump() for s in steps_models],
            safety_warnings=gen["safety_warnings"],
            general_suggestions=gen["general_suggestions"],
            kb_supported=gen["knowledge_base_supported"],
        )

        return PersonalizedChatResponse(
            personalized_id=int(pers_row["id"]),
            conversation_id=conversation_id,
            message_id=int(msg_row["id"]),
            problem_summary=gen["problem_summary"],
            detected_error=gen["detected_error"],
            device_information=device_info,
            possible_root_causes=gen["possible_root_causes"],
            recommended_solutions=gen["recommended_solutions"],
            step_by_step_instructions=steps_models,
            safety_warnings=gen["safety_warnings"],
            general_suggestions=gen["general_suggestions"],
            knowledge_base_supported=gen["knowledge_base_supported"],
            troubleshooting_success_check=gen["troubleshooting_success_check"],
            confidence=confidence_info,
            sources=sources,
            answer_text=gen["answer_text"],
            created_at=str(pers_row["created_at"]),
        )
