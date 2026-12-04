"""Sensor readings API endpoints."""

from __future__ import annotations

from datetime import datetime

from fastapi import APIRouter, Depends, Query, status
import psycopg

from database import get_db
from schemas.reading import ReadingCreate, ReadingListResponse, ReadingResponse
from services import reading_service

router = APIRouter(prefix="/readings", tags=["Sensor Readings"])


@router.get(
    "",
    response_model=ReadingListResponse,
    summary="List sensor readings",
)
def list_readings(
    station_id: int | None = Query(default=None, gt=0),
    district: str | None = Query(default=None),
    start_date: datetime | None = Query(default=None),
    end_date: datetime | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    conn: psycopg.Connection = Depends(get_db),
) -> ReadingListResponse:
    """Fetch environmental sensor readings with filtering and pagination."""
    return reading_service.list_readings(
        conn=conn,
        station_id=station_id,
        district=district,
        start_date=start_date,
        end_date=end_date,
        limit=limit,
        offset=offset,
    )


@router.get(
    "/{reading_id}",
    response_model=ReadingResponse,
    summary="Get a single sensor reading",
)
def get_reading(
    reading_id: int,
    conn: psycopg.Connection = Depends(get_db),
) -> ReadingResponse:
    """Fetch one sensor reading by ID."""
    return reading_service.get_reading_by_id(conn, reading_id)


@router.post(
    "",
    response_model=ReadingResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new sensor reading",
)
def create_reading(
    payload: ReadingCreate,
    conn: psycopg.Connection = Depends(get_db),
) -> ReadingResponse:
    """Insert a validated sensor reading into PostgreSQL."""
    return reading_service.create_reading(conn, payload)
