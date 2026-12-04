"""Early warning alert API endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
import psycopg

from database import get_db
from schemas.alert import AlertListResponse, AlertResponse
from services import alert_service

router = APIRouter(prefix="/alerts", tags=["Alerts"])


@router.get(
    "",
    response_model=AlertListResponse,
    summary="Fetch high-risk alerts",
)
def list_alerts(
    status_filter: str | None = Query(
        default=None,
        alias="status",
        description="Filter by 'unacknowledged' or 'acknowledged'",
    ),
    station_id: int | None = Query(default=None, gt=0),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    conn: psycopg.Connection = Depends(get_db),
) -> AlertListResponse:
    """Return high-risk alerts stored in PostgreSQL."""
    return alert_service.list_alerts(
        conn=conn,
        status_filter=status_filter,
        station_id=station_id,
        limit=limit,
        offset=offset,
    )


@router.put(
    "/{alert_id}/acknowledge",
    response_model=AlertResponse,
    summary="Acknowledge an alert",
)
def acknowledge_alert(
    alert_id: int,
    conn: psycopg.Connection = Depends(get_db),
) -> AlertResponse:
    """Mark an unacknowledged alert as acknowledged."""
    return alert_service.acknowledge_alert(conn, alert_id)
