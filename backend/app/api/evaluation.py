from fastapi import APIRouter, Depends

from app.core.security import require_admin_user
from app.schemas.advanced import EvaluationRunRequest
from app.services.evaluation_service import EvaluationService

router = APIRouter(prefix="/api/evaluation", tags=["Research Evaluation"])


@router.get("/dataset")
def get_evaluation_dataset(_admin: dict = Depends(require_admin_user)) -> dict:
    return EvaluationService.get_dataset()


@router.post("/run")
def run_evaluation(
    payload: EvaluationRunRequest,
    _admin: dict = Depends(require_admin_user),
) -> dict:
    return EvaluationService.run_evaluation(payload)


@router.get("/history")
def list_evaluation_history(_admin: dict = Depends(require_admin_user)) -> dict:
    return EvaluationService.list_runs()
