"""FastAPI application entrypoint for the NER Landslide Risk Monitoring System."""

from __future__ import annotations

from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import psycopg

from config import get_settings
from database import ensure_extended_tables
from routes import alerts, health, predictions, readings, stations

settings = get_settings()

logging.basicConfig(
    level=getattr(logging, settings.log_level, logging.INFO),
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Ensure predictions/alerts tables exist safely on startup."""
    ensure_extended_tables()
    yield


app = FastAPI(
    title=settings.app_name,
    description=(
        "REST API for environmental monitoring, sensor telemetry, and AI-based "
        "landslide risk decision-support in North-East India (Research Prototype)."
    ),
    version="2.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(psycopg.Error)
async def database_exception_handler(
    request: Request, exc: psycopg.Error
) -> JSONResponse:
    """Return a safe 503 JSON response when PostgreSQL errors occur."""
    logger.exception(
        "PostgreSQL error on %s %s: %s", request.method, request.url.path, exc
    )
    return JSONResponse(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        content={
            "detail": "Database service error. Please verify PostgreSQL is running and configured."
        },
    )


@app.get("/", tags=["Root"])
def home() -> dict[str, str]:
    """API root metadata."""
    return {
        "message": "NER Landslide Risk Monitoring API is running",
        "docs": "/docs",
        "health": "/health",
    }


app.include_router(health.router)
app.include_router(stations.router)
app.include_router(readings.router)
app.include_router(predictions.router)
app.include_router(alerts.router)
