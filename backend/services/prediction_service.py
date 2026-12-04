"""Database and ML integration service for landslide risk predictions."""

from __future__ import annotations

from datetime import datetime

from fastapi import HTTPException, status
import psycopg

from ml.predict import ModelNotReadyError, get_predictor
from schemas.prediction import (
    PredictionListResponse,
    PredictionRecord,
    PredictionRequest,
    PredictionResponse,
)
from services.station_service import get_station_by_id

_PREDICTION_SELECT = """
SELECT
    p.id,
    p.station_id,
    s.name AS station_name,
    s.district AS district,
    p.rainfall,
    p.soil_moisture,
    p.temperature,
    p.humidity,
    p.ground_movement,
    p.risk_level,
    p.risk_score,
    p.model_version,
    p.predicted_at
FROM predictions p
INNER JOIN stations s ON s.id = p.station_id
"""


def create_and_save_prediction(
    conn: psycopg.Connection, payload: PredictionRequest
) -> PredictionResponse:
    """Run trained ML model inference, store prediction, and create alert if High Risk."""
    station = get_station_by_id(conn, payload.station_id)

    try:
        predictor = get_predictor()
    except ModelNotReadyError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc

    ml_result = predictor.predict(
        {
            "rainfall": payload.rainfall,
            "soil_moisture": payload.soil_moisture,
            "temperature": payload.temperature,
            "humidity": payload.humidity,
            "ground_movement": payload.ground_movement,
        }
    )

    with conn.cursor() as cur:
        cur.execute(
            """
            INSERT INTO predictions (
                station_id, rainfall, soil_moisture, temperature,
                humidity, ground_movement, risk_level, risk_score, model_version
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
            RETURNING id, predicted_at
            """,
            (
                payload.station_id,
                payload.rainfall,
                payload.soil_moisture,
                payload.temperature,
                payload.humidity,
                payload.ground_movement,
                ml_result["risk_level"],
                ml_result["risk_score"],
                ml_result["model_version"],
            ),
        )
        saved = cur.fetchone()

        alert_created = False
        if ml_result["risk_level"] == "High Risk":
            alert_message = (
                f"High Risk predicted for {station.name} ({station.district}): "
                f"rainfall={payload.rainfall} mm, soil_moisture={payload.soil_moisture}%, "
                f"ground_movement={payload.ground_movement} mm/day. "
                "Urgent expert review and field assessment recommended."
            )
            cur.execute(
                """
                INSERT INTO alerts (
                    station_id, prediction_id, risk_level, risk_score, message, status
                )
                VALUES (%s, %s, %s, %s, %s, 'unacknowledged')
                """,
                (
                    payload.station_id,
                    saved["id"],
                    ml_result["risk_level"],
                    ml_result["risk_score"],
                    alert_message,
                ),
            )
            alert_created = True

    return PredictionResponse(
        id=saved["id"],
        station_id=payload.station_id,
        station_name=station.name,
        district=station.district,
        rainfall=payload.rainfall,
        soil_moisture=payload.soil_moisture,
        temperature=payload.temperature,
        humidity=payload.humidity,
        ground_movement=payload.ground_movement,
        risk_level=ml_result["risk_level"],
        risk_score=ml_result["risk_score"],
        class_probabilities=ml_result["class_probabilities"],
        model_version=ml_result["model_version"],
        is_synthetic_model=ml_result["is_synthetic_model"],
        explanation=ml_result["explanation"],
        recommendation=ml_result["recommendation"],
        alert_created=alert_created,
        predicted_at=saved["predicted_at"],
    )


def list_predictions(
    conn: psycopg.Connection,
    station_id: int | None = None,
    risk_level: str | None = None,
    search: str | None = None,
    start_date: datetime | None = None,
    end_date: datetime | None = None,
    limit: int = 25,
    offset: int = 0,
) -> PredictionListResponse:
    """Fetch paginated prediction history with filters."""
    if start_date and end_date and start_date > end_date:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="start_date must be earlier than or equal to end_date",
        )

    conditions: list[str] = []
    params: list[object] = []

    if station_id is not None:
        conditions.append("p.station_id = %s")
        params.append(station_id)

    if risk_level:
        conditions.append("LOWER(p.risk_level) = LOWER(%s)")
        params.append(risk_level.strip())

    if search:
        conditions.append("(s.name ILIKE %s OR s.district ILIKE %s OR p.model_version ILIKE %s)")
        pattern = f"%{search.strip()}%"
        params.extend([pattern, pattern, pattern])

    if start_date is not None:
        conditions.append("p.predicted_at >= %s")
        params.append(start_date)

    if end_date is not None:
        conditions.append("p.predicted_at <= %s")
        params.append(end_date)

    where_sql = f"WHERE {' AND '.join(conditions)}" if conditions else ""

    count_sql = f"""
    SELECT COUNT(*)::int AS total
    FROM predictions p
    INNER JOIN stations s ON s.id = p.station_id
    {where_sql}
    """
    data_sql = f"""
    {_PREDICTION_SELECT}
    {where_sql}
    ORDER BY p.predicted_at DESC, p.id DESC
    LIMIT %s OFFSET %s
    """

    with conn.cursor() as cur:
        cur.execute(count_sql, params)
        total = cur.fetchone()["total"]
        cur.execute(data_sql, [*params, limit, offset])
        rows = cur.fetchall()

    return PredictionListResponse(
        items=[PredictionRecord(**row) for row in rows],
        total=total,
        limit=limit,
        offset=offset,
    )


def get_prediction_by_id(
    conn: psycopg.Connection, prediction_id: int
) -> PredictionRecord:
    """Fetch one historical prediction by ID or raise 404."""
    query = f"{_PREDICTION_SELECT} WHERE p.id = %s"
    with conn.cursor() as cur:
        cur.execute(query, (prediction_id,))
        row = cur.fetchone()

    if not row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Prediction with id {prediction_id} not found",
        )
    return PredictionRecord(**row)
