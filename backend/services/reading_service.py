"""Database service functions for environmental sensor readings."""

from __future__ import annotations

from datetime import datetime

from fastapi import HTTPException, status
import psycopg

from schemas.reading import ReadingCreate, ReadingListResponse, ReadingResponse
from services.station_service import get_station_by_id

_READING_SELECT = """
SELECT
    sr.id,
    sr.station_id,
    sr.rainfall,
    sr.soil_moisture,
    sr.temperature,
    sr.humidity,
    sr.ground_movement,
    sr.recorded_at,
    s.name AS station_name,
    s.district AS district
FROM sensor_readings sr
INNER JOIN stations s ON s.id = sr.station_id
"""


def list_readings(
    conn: psycopg.Connection,
    station_id: int | None = None,
    district: str | None = None,
    start_date: datetime | None = None,
    end_date: datetime | None = None,
    limit: int = 50,
    offset: int = 0,
) -> ReadingListResponse:
    """Fetch sensor readings with optional filters and pagination."""
    if start_date and end_date and start_date > end_date:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="start_date must be earlier than or equal to end_date",
        )

    conditions: list[str] = []
    params: list[object] = []

    if station_id is not None:
        conditions.append("sr.station_id = %s")
        params.append(station_id)

    if district:
        conditions.append("LOWER(s.district) = LOWER(%s)")
        params.append(district.strip())

    if start_date is not None:
        conditions.append("sr.recorded_at >= %s")
        params.append(start_date)

    if end_date is not None:
        conditions.append("sr.recorded_at <= %s")
        params.append(end_date)

    where_sql = f"WHERE {' AND '.join(conditions)}" if conditions else ""

    count_query = f"""
    SELECT COUNT(*)::int AS total
    FROM sensor_readings sr
    INNER JOIN stations s ON s.id = sr.station_id
    {where_sql}
    """
    data_query = f"""
    {_READING_SELECT}
    {where_sql}
    ORDER BY sr.recorded_at DESC, sr.id DESC
    LIMIT %s OFFSET %s
    """

    with conn.cursor() as cur:
        cur.execute(count_query, params)
        total = cur.fetchone()["total"]

        cur.execute(data_query, [*params, limit, offset])
        rows = cur.fetchall()

    return ReadingListResponse(
        items=[ReadingResponse(**row) for row in rows],
        total=total,
        limit=limit,
        offset=offset,
    )


def get_reading_by_id(
    conn: psycopg.Connection, reading_id: int
) -> ReadingResponse:
    """Fetch a single sensor reading by ID or raise 404."""
    query = f"{_READING_SELECT} WHERE sr.id = %s"
    with conn.cursor() as cur:
        cur.execute(query, (reading_id,))
        row = cur.fetchone()

    if not row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Sensor reading with id {reading_id} not found",
        )
    return ReadingResponse(**row)


def create_reading(
    conn: psycopg.Connection, payload: ReadingCreate
) -> ReadingResponse:
    """Insert a new sensor reading after verifying the target station exists."""
    get_station_by_id(conn, payload.station_id)

    with conn.cursor() as cur:
        if payload.recorded_at is not None:
            cur.execute(
                """
                INSERT INTO sensor_readings (
                    station_id, rainfall, soil_moisture, temperature,
                    humidity, ground_movement, recorded_at
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s)
                RETURNING id
                """,
                (
                    payload.station_id,
                    payload.rainfall,
                    payload.soil_moisture,
                    payload.temperature,
                    payload.humidity,
                    payload.ground_movement,
                    payload.recorded_at,
                ),
            )
        else:
            cur.execute(
                """
                INSERT INTO sensor_readings (
                    station_id, rainfall, soil_moisture, temperature,
                    humidity, ground_movement
                )
                VALUES (%s, %s, %s, %s, %s, %s)
                RETURNING id
                """,
                (
                    payload.station_id,
                    payload.rainfall,
                    payload.soil_moisture,
                    payload.temperature,
                    payload.humidity,
                    payload.ground_movement,
                ),
            )
        created = cur.fetchone()

    return get_reading_by_id(conn, created["id"])


def get_station_readings(
    conn: psycopg.Connection,
    station_id: int,
    start_date: datetime | None = None,
    end_date: datetime | None = None,
    limit: int = 50,
    offset: int = 0,
) -> ReadingListResponse:
    """Fetch readings for a verified monitoring station."""
    get_station_by_id(conn, station_id)
    return list_readings(
        conn=conn,
        station_id=station_id,
        start_date=start_date,
        end_date=end_date,
        limit=limit,
        offset=offset,
    )
