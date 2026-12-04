"""Shared response schemas."""

from __future__ import annotations

from datetime import datetime
from pydantic import BaseModel


class HealthResponse(BaseModel):
    """Health check payload reporting API and PostgreSQL readiness."""

    status: str
    database: str
    environment: str
    timestamp: datetime


class MessageResponse(BaseModel):
    """Generic confirmation response."""

    message: str
