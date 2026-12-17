import uuid
from typing import Optional

from fastapi import HTTPException, status

from app.core.security import sanitize_text
from app.database.models import DiagnosticRepository
from app.rag.generator import (
    GeminiConfigurationError,
    GeminiGenerationError,
    generate_diagnostic_question,
)
from app.schemas.advanced import (
    DiagnosisAnswerRequest,
    DiagnosisSkipRequest,
    DiagnosisStartRequest,
    DiagnosisStepResponse,
)
from app.schemas.chat import ChatRequest
from app.services.chat_service import ChatService, infer_category


class DiagnosisService:
    @staticmethod
    def start_diagnosis(
        payload: DiagnosisStartRequest, user_id: Optional[int] = None
    ) -> DiagnosisStepResponse:
        clean_problem = sanitize_text(payload.problem, max_length=1500)
        category = infer_category(clean_problem, payload.category)
        session_id = f"diag-{uuid.uuid4().hex[:12]}"

        try:
            gen = generate_diagnostic_question(
                initial_problem=clean_problem,
                category=category,
                language=payload.language,
                answers=[],
            )
        except GeminiConfigurationError as exc:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)
            ) from exc
        except GeminiGenerationError as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)
            ) from exc

        suspected_cat = gen.get("suspected_category") or category
        if gen["ready_for_rag"]:
            DiagnosticRepository.create_session(
                session_id=session_id,
                user_id=user_id,
                initial_problem=clean_problem,
                category=suspected_cat,
                language=payload.language,
                current_question=None,
            )
            final_chat = ChatService.process_chat(
                ChatRequest(
                    question=gen.get("refined_query") or clean_problem,
                    category=suspected_cat if suspected_cat in ("computer", "network", "printer", "mobile", "software", "programming", "general") else "general",
                    language=payload.language,
                ),
                user_id=user_id,
            )
            DiagnosticRepository.update_session(
                session_id=session_id,
                answers=[],
                status="completed",
                current_question=None,
                question_count=0,
                conversation_id=final_chat.conversation_id,
                summary=final_chat.answer_text,
            )
            return DiagnosisStepResponse(
                session_id=session_id,
                status="completed",
                category=suspected_cat,
                language=payload.language,
                question_number=0,
                answers=[],
                final_solution=final_chat,
            )

        session = DiagnosticRepository.create_session(
            session_id=session_id,
            user_id=user_id,
            initial_problem=clean_problem,
            category=suspected_cat,
            language=payload.language,
            current_question=gen["next_question"],
        )
        return DiagnosisStepResponse(
            session_id=session["id"],
            status="in_progress",
            category=session["category"],
            language=session["language"],
            question_number=session["question_count"],
            next_question=session["current_question"],
            suggested_quick_replies=gen.get("suggested_quick_replies") or ["Yes", "No", "Not sure"],
            answers=[],
        )

    @staticmethod
    def submit_answer(
        payload: DiagnosisAnswerRequest, user_id: Optional[int] = None
    ) -> DiagnosisStepResponse:
        session = DiagnosticRepository.get_session(payload.session_id)
        if not session:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Diagnostic session not found.",
            )
        if session["status"] == "completed":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Diagnostic session is already completed.",
            )

        clean_answer = sanitize_text(payload.answer, max_length=1000)
        answers = list(session["answers"])
        answers.append(
            {
                "question": session.get("current_question") or "Symptom details",
                "answer": clean_answer,
            }
        )

        try:
            gen = generate_diagnostic_question(
                initial_problem=session["initial_problem"],
                category=session["category"],
                language=session["language"],
                answers=answers,
            )
        except GeminiConfigurationError as exc:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)
            ) from exc
        except GeminiGenerationError as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)
            ) from exc

        suspected_cat = gen.get("suspected_category") or session["category"]

        if gen["ready_for_rag"]:
            refined = gen.get("refined_query") or (
                f"{session['initial_problem']} ({'; '.join(a['answer'] for a in answers)})"
            )
            final_chat = ChatService.process_chat(
                ChatRequest(
                    question=refined,
                    category=suspected_cat if suspected_cat in ("computer", "network", "printer", "mobile", "software", "programming", "general") else "general",
                    language=session["language"],
                ),
                user_id=user_id,
            )
            updated = DiagnosticRepository.update_session(
                session_id=session["id"],
                answers=answers,
                status="completed",
                current_question=None,
                question_count=len(answers),
                category=suspected_cat,
                summary=final_chat.answer_text,
                conversation_id=final_chat.conversation_id,
            )
            return DiagnosisStepResponse(
                session_id=updated["id"],
                status="completed",
                category=updated["category"],
                language=updated["language"],
                question_number=len(answers),
                answers=answers,
                final_solution=final_chat,
            )

        updated = DiagnosticRepository.update_session(
            session_id=session["id"],
            answers=answers,
            status="in_progress",
            current_question=gen["next_question"],
            question_count=len(answers) + 1,
            category=suspected_cat,
        )
        return DiagnosisStepResponse(
            session_id=updated["id"],
            status="in_progress",
            category=updated["category"],
            language=updated["language"],
            question_number=updated["question_count"],
            next_question=updated["current_question"],
            suggested_quick_replies=gen.get("suggested_quick_replies") or ["Yes", "No", "Not sure"],
            answers=answers,
        )

    @staticmethod
    def skip_to_solution(
        payload: DiagnosisSkipRequest, user_id: Optional[int] = None
    ) -> DiagnosisStepResponse:
        session = DiagnosticRepository.get_session(payload.session_id)
        if not session:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Diagnostic session not found.",
            )

        answers = list(session["answers"])
        context_suffix = (
            f" Additional info: {'; '.join(a['answer'] for a in answers)}"
            if answers
            else ""
        )
        final_chat = ChatService.process_chat(
            ChatRequest(
                question=f"{session['initial_problem']}{context_suffix}",
                category=session["category"] if session["category"] in ("computer", "network", "printer", "mobile", "software", "programming", "general") else "general",
                language=session["language"],
            ),
            user_id=user_id,
        )
        DiagnosticRepository.update_session(
            session_id=session["id"],
            answers=answers,
            status="skipped",
            current_question=None,
            question_count=len(answers),
            summary=final_chat.answer_text,
            conversation_id=final_chat.conversation_id,
        )
        return DiagnosisStepResponse(
            session_id=session["id"],
            status="skipped",
            category=session["category"],
            language=session["language"],
            question_number=len(answers),
            answers=answers,
            final_solution=final_chat,
        )

    @staticmethod
    def get_session(session_id: str) -> DiagnosisStepResponse:
        session = DiagnosticRepository.get_session(session_id)
        if not session:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Diagnostic session not found.",
            )
        return DiagnosisStepResponse(
            session_id=session["id"],
            status=session["status"],
            category=session["category"],
            language=session["language"],
            question_number=session["question_count"],
            next_question=session.get("current_question"),
            answers=session["answers"],
        )
