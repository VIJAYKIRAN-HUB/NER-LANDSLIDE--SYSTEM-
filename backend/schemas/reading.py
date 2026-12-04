"""Pydantic schemas for environmental and geological sensor readings."""

from __future__ import annotations

from datetime import datetime
from pydantic import BaseModel, Field


class ReadingBase(BaseModel):
    """Validated sensor measurement fields."""

    station_id: int = Field(..., gt=0, examples=[1])
    rainfall: float = Field(..., ge=0.0, le=2000.0, description="Rainfall (mm)")
    soil_moisture: float = Field(
        ..., ge=0.0, le=100.0, description="Soil moisture (%)"
    )
    temperature: float = Field(
        ..., ge=-20.0, le=60.0, description="Temperature (°C)"
    )
    humidity: float = Field(..., ge=0.0, le=100.0, description="Humidity (%)")
    ground_movement: float = Field(
        ..., ge=0.0, le=1000.0, description="Ground movement (mm/day)"
    )


class ReadingCreate(ReadingBase):
    """Payload for inserting a new sensor reading."""

    recorded_at: datetime | None = Field(
        default=None,
        description="Optional ISO timestamp; defaults to database CURRENT_TIMESTAMP",
    )


class ReadingResponse(ReadingBase):
    """Sensor reading returned by the API."""

    id: int
    recorded_at: datetime
    station_name: str | None = None
    district: str | None = None


class ReadingListResponse(BaseModel):
    """Paginated list of sensor readings."""

    items: list[ReadingResponse]
    total: int
    limit: int
    offset: int
