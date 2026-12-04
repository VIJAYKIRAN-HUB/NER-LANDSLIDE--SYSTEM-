"""Pydantic schemas for monitoring stations."""

from __future__ import annotations

from datetime import datetime
from pydantic import BaseModel, Field, field_validator


class StationBase(BaseModel):
    """Core attributes of a monitoring station."""

    name: str = Field(..., min_length=1, max_length=100, examples=["Aizawl-01"])
    district: str = Field(..., min_length=1, max_length=100, examples=["Aizawl"])
    latitude: float = Field(..., ge=-90.0, le=90.0, examples=[23.7271])
    longitude: float = Field(..., ge=-180.0, le=180.0, examples=[92.7176])

    @field_validator("name", "district")
    @classmethod
    def strip_non_empty(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be empty or whitespace")
        return cleaned


class StationCreate(StationBase):
    """Payload for creating a new monitoring station."""


class StationUpdate(BaseModel):
    """Payload for updating an existing monitoring station."""

    name: str | None = Field(default=None, min_length=1, max_length=100)
    district: str | None = Field(default=None, min_length=1, max_length=100)
    latitude: float | None = Field(default=None, ge=-90.0, le=90.0)
    longitude: float | None = Field(default=None, ge=-180.0, le=180.0)

    @field_validator("name", "district")
    @classmethod
    def strip_non_empty(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be empty or whitespace")
        return cleaned


class StationResponse(StationBase):
    """Station record enriched with latest sensor reading and latest risk status."""

    id: int
    total_readings: int = 0
    latest_reading_at: datetime | None = None
    latest_rainfall: float | None = None
    latest_soil_moisture: float | None = None
    latest_temperature: float | None = None
    latest_humidity: float | None = None
    latest_ground_movement: float | None = None
    latest_risk_level: str | None = None
    latest_risk_score: float | None = None
    latest_predicted_at: datetime | None = None


class StationListResponse(BaseModel):
    """Paginated/structured list of stations."""

    items: list[StationResponse]
    total: int
