"""Pydantic schemas for ML risk predictions and prediction history."""

from __future__ import annotations

from datetime import datetime
from pydantic import BaseModel, Field


class PredictionRequest(BaseModel):
    """Input sensor payload for ML landslide risk prediction."""

    station_id: int = Field(..., gt=0, examples=[1])
    rainfall: float = Field(..., ge=0.0, le=2000.0)
    soil_moisture: float = Field(..., ge=0.0, le=100.0)
    temperature: float = Field(..., ge=-20.0, le=60.0)
    humidity: float = Field(..., ge=0.0, le=100.0)
    ground_movement: float = Field(..., ge=0.0, le=1000.0)


class PredictionRecord(BaseModel):
    """Stored prediction record from PostgreSQL."""

    id: int
    station_id: int
    station_name: str | None = None
    district: str | None = None
    rainfall: float
    soil_moisture: float
    temperature: float
    humidity: float
    ground_movement: float
    risk_level: str
    risk_score: float | None = None
    model_version: str
    predicted_at: datetime


class PredictionResponse(PredictionRecord):
    """Full prediction response including probabilities and guidance."""

    class_probabilities: dict[str, float] | None = None
    is_synthetic_model: bool = True
    explanation: str
    recommendation: str
    alert_created: bool = False


class PredictionListResponse(BaseModel):
    """Paginated list of historical predictions."""

    items: list[PredictionRecord]
    total: int
    limit: int
    offset: int
