"""ML landslide risk prediction and prediction history API endpoints."""

from __future__ import annotations

from datetime import datetime
import json

from fastapi import APIRouter, Depends, HTTPException, Query, status
import psycopg

from database import get_db
from ml.predict import METADATA_PATH
from schemas.prediction import (
    PredictionListResponse,
    PredictionRecord,
    PredictionRequest,
    PredictionResponse,
)
from services import prediction_service

router = APIRouter(tags=["Predictions"])


@router.post(
    "/predict",
    response_model=PredictionResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Predict landslide risk using the trained ML model and save to PostgreSQL",
)
def predict_landslide_risk(
    payload: PredictionRequest,
    conn: psycopg.Connection = Depends(get_db),
) -> PredictionResponse:
    """Validate sensor inputs, run trained ML model, save prediction, and trigger alert if High Risk."""
    return prediction_service.create_and_save_prediction(conn, payload)


@router.get(
    "/predictions",
    response_model=PredictionListResponse,
    summary="Fetch prediction history",
)
def list_predictions(
    station_id: int | None = Query(default=None, gt=0),
    risk_level: str | None = Query(default=None),
    search: str | None = Query(default=None),
    start_date: datetime | None = Query(default=None),
    end_date: datetime | None = Query(default=None),
    limit: int = Query(default=25, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    conn: psycopg.Connection = Depends(get_db),
) -> PredictionListResponse:
    """Return paginated historical ML predictions from PostgreSQL."""
    return prediction_service.list_predictions(
        conn=conn,
        station_id=station_id,
        risk_level=risk_level,
        search=search,
        start_date=start_date,
        end_date=end_date,
        limit=limit,
        offset=offset,
    )


@router.get(
    "/predictions/{prediction_id}",
    response_model=PredictionRecord,
    summary="Get a single prediction record",
)
def get_prediction(
    prediction_id: int,
    conn: psycopg.Connection = Depends(get_db),
) -> PredictionRecord:
    """Fetch one saved prediction by ID."""
    return prediction_service.get_prediction_by_id(conn, prediction_id)


@router.get(
    "/model-info",
    summary="Get trained ML model metadata and evaluation comparison",
)
def get_model_info() -> dict[str, object]:
    """Return evaluation metrics and data provenance disclaimer for the active model."""
    if not METADATA_PATH.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Model metadata not found. Run 'python -m ml.train' first.",
        )
    return json.loads(METADATA_PATH.read_text(encoding="utf-8"))
