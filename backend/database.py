"""PostgreSQL connection and transaction management using psycopg."""

from __future__ import annotations

import logging
from collections.abc import Generator
from contextlib import contextmanager

import psycopg
from psycopg.rows import dict_row

from config import get_settings

logger = logging.getLogger(__name__)


@contextmanager
def get_connection() -> Generator[psycopg.Connection, None, None]:
    """Open a PostgreSQL connection with dict_row and automatic transaction handling."""
    settings = get_settings()
    kwargs = settings.db_connect_kwargs()
    conn = psycopg.connect(**kwargs, row_factory=dict_row, connect_timeout=5)
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def get_db() -> Generator[psycopg.Connection, None, None]:
    """FastAPI dependency that yields a managed PostgreSQL connection."""
    with get_connection() as conn:
        yield conn


def check_database_health() -> tuple[bool, str]:
    """Verify PostgreSQL connectivity using a lightweight SELECT 1 query."""
    try:
        with get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT 1 AS ok")
                row = cur.fetchone()
                if row and row.get("ok") == 1:
                    return True, "connected"
        return False, "unexpected database response"
    except psycopg.Error as exc:
        logger.warning("Database health check failed: %s", exc)
        return False, "database connection failed"


def ensure_extended_tables() -> None:
    """Idempotently create predictions and alerts tables if they do not exist yet.

    Preserves all existing stations and sensor_readings rows without alteration.
    """
    ddl_statements = [
        """
        CREATE TABLE IF NOT EXISTS predictions (
            id SERIAL PRIMARY KEY,
            station_id INTEGER NOT NULL REFERENCES stations(id) ON DELETE RESTRICT,
            rainfall DOUBLE PRECISION NOT NULL,
            soil_moisture DOUBLE PRECISION NOT NULL,
            temperature DOUBLE PRECISION NOT NULL,
            humidity DOUBLE PRECISION NOT NULL,
            ground_movement DOUBLE PRECISION NOT NULL,
            risk_level VARCHAR(20) NOT NULL CHECK (risk_level IN ('Low Risk', 'Medium Risk', 'High Risk')),
            risk_score DOUBLE PRECISION,
            model_version VARCHAR(50) NOT NULL,
            predicted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS alerts (
            id SERIAL PRIMARY KEY,
            station_id INTEGER NOT NULL REFERENCES stations(id) ON DELETE RESTRICT,
            prediction_id INTEGER NOT NULL REFERENCES predictions(id) ON DELETE CASCADE,
            risk_level VARCHAR(20) NOT NULL CHECK (risk_level IN ('Low Risk', 'Medium Risk', 'High Risk')),
            risk_score DOUBLE PRECISION,
            message TEXT NOT NULL,
            status VARCHAR(20) NOT NULL DEFAULT 'unacknowledged' CHECK (status IN ('unacknowledged', 'acknowledged')),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            acknowledged_at TIMESTAMP
        )
        """,
        "CREATE INDEX IF NOT EXISTS idx_predictions_station_predicted_at ON predictions (station_id, predicted_at DESC)",
        "CREATE INDEX IF NOT EXISTS idx_predictions_risk_level ON predictions (risk_level)",
        "CREATE INDEX IF NOT EXISTS idx_alerts_status_created_at ON alerts (status, created_at DESC)",
        "CREATE INDEX IF NOT EXISTS idx_alerts_station_id ON alerts (station_id)",
    ]
    try:
        with get_connection() as conn:
            with conn.cursor() as cur:
                for stmt in ddl_statements:
                    cur.execute(stmt)
        logger.info("Verified predictions and alerts tables in PostgreSQL.")
    except psycopg.Error as exc:
        logger.warning(
            "Skipping startup schema verification (PostgreSQL unreachable): %s",
            exc,
        )


if __name__ == "__main__":
    ok, status = check_database_health()
    if ok:
        print("Database connected successfully!")
    else:
        print(f"Database check failed: {status}")
