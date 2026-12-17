import uuid
from typing import Optional

from fastapi import HTTPException, status

from app.core.security import sanitize_text
from app.database.models import TroubleshootingRepository
from app.schemas.advanced import (
    TroubleshootingFeedbackRequest,
    TroubleshootingRunResponse,
    TroubleshootingStartRequest,
    TroubleshootingStepActionRequest,
)


def _to_response(run: dict) -> TroubleshootingRunResponse:
    return TroubleshootingRunResponse(
        run_id=run["id"],
        problem_title=run["problem_title"],
        category=run["category"],
        status=run["status"],
        current_step_index=int(run["current_step_index"]),
        total_steps=len(run["steps"]),
        steps=run["steps"],
        completed_steps=run["completed_steps"],
        resolved_by_step=run.get("resolved_by_step"),
        feedback_note=run.get("feedback_note"),
        created_at=str(run["created_at"]),
        updated_at=str(run["updated_at"]),
    )


class TroubleshootingService:
    @staticmethod
    def start_run(
        payload: TroubleshootingStartRequest,
        user_id: Optional[int] = None,
    ) -> TroubleshootingRunResponse:
        run_id = f"ts-{uuid.uuid4().hex[:12]}"
        steps_dicts = [s.model_dump() for s in payload.steps]
        run = TroubleshootingRepository.create_run(
            run_id=run_id,
            user_id=user_id,
            conversation_id=payload.conversation_id,
            message_id=payload.message_id,
            problem_title=sanitize_text(payload.problem_title, max_length=200),
            category=payload.category,
            steps=steps_dicts,
        )
        return _to_response(run)

    @staticmethod
    def get_run(run_id: str) -> TroubleshootingRunResponse:
        run = TroubleshootingRepository.get_run(run_id)
        if not run:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Troubleshooting session not found.",
            )
        return _to_response(run)

    @staticmethod
    def apply_step_action(
        run_id: str,
        payload: TroubleshootingStepActionRequest,
    ) -> TroubleshootingRunResponse:
        run = TroubleshootingRepository.get_run(run_id)
        if not run:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Troubleshooting session not found.",
            )

        steps = run["steps"]
        idx = int(run["current_step_index"])
        completed = list(run["completed_steps"])
        total = len(steps)

        if payload.action == "back":
            new_idx = max(0, idx - 1)
            updated = TroubleshootingRepository.update_run(
                run_id=run_id,
                completed_steps=completed,
                current_step_index=new_idx,
                status="in_progress",
            )
            return _to_response(updated)  # type: ignore

        current_step_num = steps[idx]["step"] if idx < total else total
        completed = [c for c in completed if c.get("step") != current_step_num]
        completed.append(
            {
                "step": current_step_num,
                "result": payload.action,
                "note": sanitize_text(payload.note, max_length=300) if payload.note else None,
            }
        )

        if payload.action == "fixed":
            updated = TroubleshootingRepository.update_run(
                run_id=run_id,
                completed_steps=completed,
                current_step_index=idx,
                status="resolved",
                resolved_by_step=current_step_num,
            )
            return _to_response(updated)  # type: ignore

        # action == "not_fixed"
        next_idx = idx + 1
        if next_idx >= total:
            updated = TroubleshootingRepository.update_run(
                run_id=run_id,
                completed_steps=completed,
                current_step_index=max(0, total - 1),
                status="unresolved",
            )
            return _to_response(updated)  # type: ignore

        updated = TroubleshootingRepository.update_run(
            run_id=run_id,
            completed_steps=completed,
            current_step_index=next_idx,
            status="in_progress",
        )
        return _to_response(updated)  # type: ignore

    @staticmethod
    def submit_resolution_feedback(
        run_id: str,
        payload: TroubleshootingFeedbackRequest,
    ) -> TroubleshootingRunResponse:
        run = TroubleshootingRepository.get_run(run_id)
        if not run:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Troubleshooting session not found.",
            )
        final_status = "resolved" if payload.resolved else "unresolved"
        updated = TroubleshootingRepository.update_run(
            run_id=run_id,
            completed_steps=run["completed_steps"],
            current_step_index=run["current_step_index"],
            status=final_status,
            feedback_note=sanitize_text(payload.note, max_length=500) if payload.note else None,
        )
        return _to_response(updated)  # type: ignore
