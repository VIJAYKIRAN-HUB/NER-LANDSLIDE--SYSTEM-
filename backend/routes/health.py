"""Health check endpoints."""

from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Response, status

from config import get_settings
from database import check_database_health
from schemas.common import HealthResponse

router = APIRouter(tags=["Health"])


@router.get(
    "/health",
    response_model=HealthResponse,
    summary="Check API and PostgreSQL health",
)
def health_check(response: Response) -> HealthResponse:
    """Return service status and live PostgreSQL connectivity."""
    settings = get_settings()
    db_ok, db_status = check_database_health()

    if not db_ok:
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE

    return HealthResponse(
        status="healthy" if db_ok else "degraded",
        database=db_status,
        environment=settings.app_env,
        timestamp=datetime.now(timezone.utc),
    )
