"""Database service functions for high-risk early warning alerts."""

from __future__ import annotations

from fastapi import HTTPException, status
import psycopg

from schemas.alert import AlertListResponse, AlertResponse

_ALERT_SELECT = """
SELECT
    a.id,
    a.station_id,
    s.name AS station_name,
    s.district AS district,
    a.prediction_id,
    a.risk_level,
    a.risk_score,
    a.message,
    a.status,
    a.created_at,
    a.acknowledged_at
FROM alerts a
INNER JOIN stations s ON s.id = a.station_id
"""


def list_alerts(
    conn: psycopg.Connection,
    status_filter: str | None = None,
    station_id: int | None = None,
    limit: int = 50,
    offset: int = 0,
) -> AlertListResponse:
    """Fetch alerts with optional status/station filters and unacknowledged count."""
    conditions: list[str] = []
    params: list[object] = []

    if status_filter:
        normalized = status_filter.strip().lower()
        if normalized not in ("unacknowledged", "acknowledged"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="status must be 'unacknowledged' or 'acknowledged'",
            )
        conditions.append("a.status = %s")
        params.append(normalized)

    if station_id is not None:
        conditions.append("a.station_id = %s")
        params.append(station_id)

    where_sql = f"WHERE {' AND '.join(conditions)}" if conditions else ""

    with conn.cursor() as cur:
        cur.execute(
            f"""
            SELECT COUNT(*)::int AS total
            FROM alerts a
            INNER JOIN stations s ON s.id = a.station_id
            {where_sql}
            """,
            params,
        )
        total = cur.fetchone()["total"]

        cur.execute(
            "SELECT COUNT(*)::int AS cnt FROM alerts WHERE status = 'unacknowledged'"
        )
        unacknowledged_count = cur.fetchone()["cnt"]

        cur.execute(
            f"""
            {_ALERT_SELECT}
            {where_sql}
            ORDER BY
                CASE WHEN a.status = 'unacknowledged' THEN 0 ELSE 1 END,
                a.created_at DESC,
                a.id DESC
            LIMIT %s OFFSET %s
            """,
            [*params, limit, offset],
        )
        rows = cur.fetchall()

    return AlertListResponse(
        items=[AlertResponse(**row) for row in rows],
        total=total,
        unacknowledged_count=unacknowledged_count,
        limit=limit,
        offset=offset,
    )


def acknowledge_alert(
    conn: psycopg.Connection, alert_id: int
) -> AlertResponse:
    """Mark an alert as acknowledged with timestamp."""
    with conn.cursor() as cur:
        cur.execute(
            """
            UPDATE alerts
            SET
                status = 'acknowledged',
                acknowledged_at = COALESCE(acknowledged_at, CURRENT_TIMESTAMP)
            WHERE id = %s
            RETURNING id
            """,
            (alert_id,),
        )
        updated = cur.fetchone()

    if not updated:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Alert with id {alert_id} not found",
        )

    with conn.cursor() as cur:
        cur.execute(f"{_ALERT_SELECT} WHERE a.id = %s", (alert_id,))
        row = cur.fetchone()

    return AlertResponse(**row)
