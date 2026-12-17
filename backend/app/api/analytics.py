from fastapi import APIRouter, Depends

from app.core.security import require_admin_user
from app.services.analytics_service import AnalyticsService

router = APIRouter(prefix="/api/analytics", tags=["Admin Analytics"])


@router.get("/overview")
def get_analytics_overview(_admin: dict = Depends(require_admin_user)) -> dict:
    return AnalyticsService.get_overview()
