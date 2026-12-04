"""Pydantic schemas for high-risk early warning alerts."""

from __future__ import annotations

from datetime import datetime
from pydantic import BaseModel


class AlertResponse(BaseModel):
    """Alert generated when a high-risk prediction is recorded."""

    id: int
    station_id: int
    station_name: str | None = None
    district: str | None = None
    prediction_id: int
    risk_level: str
    risk_score: float | None = None
    message: str
    status: str
    created_at: datetime
    acknowledged_at: datetime | None = None


class AlertListResponse(BaseModel):
    """Paginated list of alerts with unacknowledged summary count."""

    items: list[AlertResponse]
    total: int
    unacknowledged_count: int
    limit: int
    offset: int
