"""Monitoring station API endpoints."""

from __future__ import annotations

from datetime import datetime
import hmac

from fastapi import APIRouter, Depends, Header, HTTPException, Query, status
import psycopg

from config import get_settings
from database import get_db
from schemas.common import MessageResponse
from schemas.reading import ReadingListResponse
from schemas.station import (
    StationCreate,
    StationListResponse,
    StationResponse,
    StationUpdate,
)
from services import reading_service, station_service

router = APIRouter(prefix="/stations", tags=["Stations"])


@router.get(
    "",
    response_model=StationListResponse,
    summary="List all monitoring stations",
)
def list_stations(
    district: str | None = Query(default=None, description="Filter by district"),
    search: str | None = Query(
        default=None, description="Search by station name or district"
    ),
    conn: psycopg.Connection = Depends(get_db),
) -> StationListResponse:
    """Return all monitoring stations enriched with their latest reading."""
    items = station_service.list_stations(conn, district=district, search=search)
    return StationListResponse(items=items, total=len(items))


@router.get(
    "/{station_id}",
    response_model=StationResponse,
    summary="Get monitoring station details",
)
def get_station(
    station_id: int,
    conn: psycopg.Connection = Depends(get_db),
) -> StationResponse:
    """Fetch a single monitoring station by ID."""
    return station_service.get_station_by_id(conn, station_id)


@router.post(
    "",
    response_model=StationResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a monitoring station",
)
def create_station(
    payload: StationCreate,
    conn: psycopg.Connection = Depends(get_db),
) -> StationResponse:
    """Register a new monitoring station in PostgreSQL."""
    return station_service.create_station(conn, payload)


@router.put(
    "/{station_id}",
    response_model=StationResponse,
    summary="Update a monitoring station",
)
def update_station(
    station_id: int,
    payload: StationUpdate,
    conn: psycopg.Connection = Depends(get_db),
) -> StationResponse:
    """Update station metadata or coordinates."""
    return station_service.update_station(conn, station_id, payload)


@router.delete(
    "/{station_id}",
    response_model=MessageResponse,
    summary="Delete a monitoring station (admin-authorized and safe)",
)
def delete_station(
    station_id: int,
    x_admin_key: str | None = Header(default=None, alias="X-Admin-Key"),
    conn: psycopg.Connection = Depends(get_db),
) -> MessageResponse:
    """Delete a station only when authorized with X-Admin-Key and unreferenced."""
    expected_key = get_settings().admin_api_key
    if not expected_key:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Station deletion is disabled until ADMIN_API_KEY is configured",
        )
    if not x_admin_key or not hmac.compare_digest(x_admin_key, expected_key):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Valid X-Admin-Key header is required to delete a station",
        )

    station_service.delete_station(conn, station_id)
    return MessageResponse(message=f"Station {station_id} deleted successfully")


@router.get(
    "/{station_id}/readings",
    response_model=ReadingListResponse,
    summary="List sensor readings for a specific station",
)
def get_station_readings(
    station_id: int,
    start_date: datetime | None = Query(default=None),
    end_date: datetime | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    conn: psycopg.Connection = Depends(get_db),
) -> ReadingListResponse:
    """Fetch paginated sensor readings for one station."""
    return reading_service.get_station_readings(
        conn=conn,
        station_id=station_id,
        start_date=start_date,
        end_date=end_date,
        limit=limit,
        offset=offset,
    )
