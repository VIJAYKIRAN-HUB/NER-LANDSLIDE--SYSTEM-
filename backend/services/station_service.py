"""Database service functions for monitoring stations."""

from __future__ import annotations

from fastapi import HTTPException, status
import psycopg

from schemas.station import StationCreate, StationResponse, StationUpdate

_STATION_BASE_WITH_PREDICTIONS_QUERY = """
SELECT
    s.id,
    s.name,
    s.district,
    s.latitude,
    s.longitude,
    COALESCE(cnt.total_readings, 0) AS total_readings,
    lr.recorded_at AS latest_reading_at,
    lr.rainfall AS latest_rainfall,
    lr.soil_moisture AS latest_soil_moisture,
    lr.temperature AS latest_temperature,
    lr.humidity AS latest_humidity,
    lr.ground_movement AS latest_ground_movement,
    lp.risk_level AS latest_risk_level,
    lp.risk_score AS latest_risk_score,
    lp.predicted_at AS latest_predicted_at
FROM stations s
LEFT JOIN LATERAL (
    SELECT COUNT(*)::int AS total_readings
    FROM sensor_readings sr_cnt
    WHERE sr_cnt.station_id = s.id
) cnt ON TRUE
LEFT JOIN LATERAL (
    SELECT
        sr.recorded_at,
        sr.rainfall,
        sr.soil_moisture,
        sr.temperature,
        sr.humidity,
        sr.ground_movement
    FROM sensor_readings sr
    WHERE sr.station_id = s.id
    ORDER BY sr.recorded_at DESC, sr.id DESC
    LIMIT 1
) lr ON TRUE
LEFT JOIN LATERAL (
    SELECT
        p.risk_level,
        p.risk_score,
        p.predicted_at
    FROM predictions p
    WHERE p.station_id = s.id
    ORDER BY p.predicted_at DESC, p.id DESC
    LIMIT 1
) lp ON TRUE
"""

_STATION_BASE_NO_PREDICTIONS_QUERY = """
SELECT
    s.id,
    s.name,
    s.district,
    s.latitude,
    s.longitude,
    COALESCE(cnt.total_readings, 0) AS total_readings,
    lr.recorded_at AS latest_reading_at,
    lr.rainfall AS latest_rainfall,
    lr.soil_moisture AS latest_soil_moisture,
    lr.temperature AS latest_temperature,
    lr.humidity AS latest_humidity,
    lr.ground_movement AS latest_ground_movement,
    NULL::varchar AS latest_risk_level,
    NULL::double precision AS latest_risk_score,
    NULL::timestamp AS latest_predicted_at
FROM stations s
LEFT JOIN LATERAL (
    SELECT COUNT(*)::int AS total_readings
    FROM sensor_readings sr_cnt
    WHERE sr_cnt.station_id = s.id
) cnt ON TRUE
LEFT JOIN LATERAL (
    SELECT
        sr.recorded_at,
        sr.rainfall,
        sr.soil_moisture,
        sr.temperature,
        sr.humidity,
        sr.ground_movement
    FROM sensor_readings sr
    WHERE sr.station_id = s.id
    ORDER BY sr.recorded_at DESC, sr.id DESC
    LIMIT 1
) lr ON TRUE
"""


def _predictions_table_exists(conn: psycopg.Connection) -> bool:
    with conn.cursor() as cur:
        cur.execute("SELECT to_regclass('public.predictions') AS tbl")
        row = cur.fetchone()
        return bool(row and row["tbl"] is not None)


def list_stations(
    conn: psycopg.Connection,
    district: str | None = None,
    search: str | None = None,
) -> list[StationResponse]:
    """Fetch all monitoring stations with optional district and name filters."""
    conditions: list[str] = []
    params: list[object] = []

    if district:
        conditions.append("LOWER(s.district) = LOWER(%s)")
        params.append(district.strip())

    if search:
        conditions.append("(s.name ILIKE %s OR s.district ILIKE %s)")
        pattern = f"%{search.strip()}%"
        params.extend([pattern, pattern])

    where_sql = f"WHERE {' AND '.join(conditions)}" if conditions else ""
    base_sql = (
        _STATION_BASE_WITH_PREDICTIONS_QUERY
        if _predictions_table_exists(conn)
        else _STATION_BASE_NO_PREDICTIONS_QUERY
    )
    query = f"{base_sql} {where_sql} ORDER BY s.id ASC"

    with conn.cursor() as cur:
        cur.execute(query, params)
        rows = cur.fetchall()

    return [StationResponse(**row) for row in rows]


def get_station_by_id(
    conn: psycopg.Connection, station_id: int
) -> StationResponse:
    """Fetch one monitoring station by ID or raise 404."""
    base_sql = (
        _STATION_BASE_WITH_PREDICTIONS_QUERY
        if _predictions_table_exists(conn)
        else _STATION_BASE_NO_PREDICTIONS_QUERY
    )
    query = f"{base_sql} WHERE s.id = %s"
    with conn.cursor() as cur:
        cur.execute(query, (station_id,))
        row = cur.fetchone()

    if not row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Station with id {station_id} not found",
        )
    return StationResponse(**row)


def create_station(
    conn: psycopg.Connection, payload: StationCreate
) -> StationResponse:
    """Insert a new monitoring station."""
    with conn.cursor() as cur:
        cur.execute(
            """
            INSERT INTO stations (name, district, latitude, longitude)
            VALUES (%s, %s, %s, %s)
            RETURNING id
            """,
            (payload.name, payload.district, payload.latitude, payload.longitude),
        )
        created = cur.fetchone()

    return get_station_by_id(conn, created["id"])


def update_station(
    conn: psycopg.Connection, station_id: int, payload: StationUpdate
) -> StationResponse:
    """Update one or more fields of an existing monitoring station."""
    existing = get_station_by_id(conn, station_id)

    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        return existing

    allowed_fields = ("name", "district", "latitude", "longitude")
    assignments: list[str] = []
    params: list[object] = []

    for field in allowed_fields:
        if field in updates and updates[field] is not None:
            assignments.append(f"{field} = %s")
            params.append(updates[field])

    if not assignments:
        return existing

    params.append(station_id)
    query = f"UPDATE stations SET {', '.join(assignments)} WHERE id = %s"

    with conn.cursor() as cur:
        cur.execute(query, params)

    return get_station_by_id(conn, station_id)


def _has_dependent_rows(
    conn: psycopg.Connection, table_name: str, station_id: int
) -> bool:
    """Safely check whether a table exists and contains rows referencing station_id."""
    with conn.cursor() as cur:
        cur.execute(
            "SELECT to_regclass(%s) AS tbl",
            (f"public.{table_name}",),
        )
        reg = cur.fetchone()
        if not reg or reg["tbl"] is None:
            return False

        cur.execute(
            f"SELECT EXISTS(SELECT 1 FROM {table_name} WHERE station_id = %s) AS has_refs",
            (station_id,),
        )
        row = cur.fetchone()
        return bool(row and row["has_refs"])


def delete_station(conn: psycopg.Connection, station_id: int) -> None:
    """Delete a station only when it exists and has no historical records."""
    get_station_by_id(conn, station_id)

    for table in ("sensor_readings", "predictions", "alerts"):
        if _has_dependent_rows(conn, table, station_id):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=(
                    f"Cannot delete station {station_id} because dependent records "
                    f"exist in '{table}'"
                ),
            )

    with conn.cursor() as cur:
        cur.execute("DELETE FROM stations WHERE id = %s", (station_id,))
