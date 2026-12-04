"""Unit and schema tests for Phase 2 backend (stations, readings, health, config)."""

from __future__ import annotations

from datetime import datetime, timezone
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

from fastapi import HTTPException, Response
from pydantic import ValidationError

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import config  # noqa: E402
import main  # noqa: E402
from routes import health as health_route  # noqa: E402
from routes import stations as stations_route  # noqa: E402
from schemas.reading import ReadingCreate  # noqa: E402
from schemas.station import StationCreate  # noqa: E402
from services import reading_service, station_service  # noqa: E402


class _FakeCursor:
    def __init__(self, fetchone_values=None, fetchall_values=None):
        self._fetchone = list(fetchone_values or [])
        self._fetchall = list(fetchall_values or [])
        self.executed: list[tuple[str, object]] = []

    def execute(self, query, params=None):
        self.executed.append((query, params))

    def fetchone(self):
        return self._fetchone.pop(0) if self._fetchone else None

    def fetchall(self):
        return self._fetchall.pop(0) if self._fetchall else []

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, tb):
        return False


class _FakeConnection:
    def __init__(self, cursor: _FakeCursor):
        self._cursor = cursor

    def cursor(self):
        return self._cursor


class Phase2BackendTests(unittest.TestCase):
    def test_required_routes_registered(self) -> None:
        paths = set(main.app.openapi()["paths"].keys())
        expected = {
            "/",
            "/health",
            "/stations",
            "/stations/{station_id}",
            "/stations/{station_id}/readings",
            "/readings",
            "/readings/{reading_id}",
            "/predict",
            "/predictions",
            "/predictions/{prediction_id}",
            "/model-info",
            "/alerts",
            "/alerts/{alert_id}/acknowledge",
        }
        self.assertTrue(expected.issubset(paths))

    def test_dotenv_loader_handles_special_characters(self) -> None:
        with tempfile.TemporaryDirectory() as tmp_dir:
            env_file = Path(tmp_dir) / ".env"
            env_file.write_text(
                'DB_HOST=localhost\nDB_PASSWORD="pass@word#123"\n',
                encoding="utf-8",
            )
            with patch.dict(os.environ, {}, clear=True):
                config._load_dotenv_file(env_file)
                self.assertEqual(os.environ["DB_HOST"], "localhost")
                self.assertEqual(os.environ["DB_PASSWORD"], "pass@word#123")

    def test_station_validation(self) -> None:
        valid = StationCreate(
            name="  Aizawl-01 ",
            district=" Aizawl ",
            latitude=23.7271,
            longitude=92.7176,
        )
        self.assertEqual(valid.name, "Aizawl-01")
        self.assertEqual(valid.district, "Aizawl")

        with self.assertRaises(ValidationError):
            StationCreate(
                name="   ",
                district="Aizawl",
                latitude=23.7271,
                longitude=92.7176,
            )

        with self.assertRaises(ValidationError):
            StationCreate(
                name="BadCoord",
                district="Aizawl",
                latitude=95.0,
                longitude=92.7176,
            )

    def test_reading_validation(self) -> None:
        valid = ReadingCreate(
            station_id=1,
            rainfall=45.2,
            soil_moisture=65.0,
            temperature=24.5,
            humidity=82.0,
            ground_movement=1.4,
        )
        self.assertEqual(valid.station_id, 1)

        with self.assertRaises(ValidationError):
            ReadingCreate(
                station_id=1,
                rainfall=-5.0,
                soil_moisture=65.0,
                temperature=24.5,
                humidity=82.0,
                ground_movement=1.4,
            )

        with self.assertRaises(ValidationError):
            ReadingCreate(
                station_id=1,
                rainfall=10.0,
                soil_moisture=120.0,
                temperature=24.5,
                humidity=82.0,
                ground_movement=1.4,
            )

    def test_get_station_404_when_missing(self) -> None:
        conn = _FakeConnection(_FakeCursor(fetchone_values=[{"tbl": None}, None]))
        with self.assertRaises(HTTPException) as ctx:
            station_service.get_station_by_id(conn, 999)
        self.assertEqual(ctx.exception.status_code, 404)

    def test_delete_station_blocks_when_readings_exist(self) -> None:
        station_row = {
            "id": 1,
            "name": "Aizawl-01",
            "district": "Aizawl",
            "latitude": 23.7271,
            "longitude": 92.7176,
            "total_readings": 2,
            "latest_reading_at": datetime.now(timezone.utc),
            "latest_rainfall": 12.0,
            "latest_soil_moisture": 50.0,
            "latest_temperature": 22.0,
            "latest_humidity": 80.0,
            "latest_ground_movement": 0.5,
        }
        cur = _FakeCursor(
            fetchone_values=[
                {"tbl": None},
                station_row,
                {"tbl": "sensor_readings"},
                {"has_refs": True},
            ]
        )
        conn = _FakeConnection(cur)
        with self.assertRaises(HTTPException) as ctx:
            station_service.delete_station(conn, 1)
        self.assertEqual(ctx.exception.status_code, 409)

    def test_delete_station_requires_admin_key(self) -> None:
        fake_settings = config.Settings(
            app_name="Test",
            app_env="test",
            log_level="INFO",
            db_host="localhost",
            db_port=5432,
            db_name="ner_landslide",
            db_user="postgres",
            db_password="secret",
            database_url=None,
            cors_origins=["http://localhost:5173"],
            admin_api_key="super-secret",
        )
        conn = _FakeConnection(_FakeCursor())
        with patch.object(stations_route, "get_settings", return_value=fake_settings):
            with self.assertRaises(HTTPException) as ctx:
                stations_route.delete_station(1, x_admin_key="wrong", conn=conn)
        self.assertEqual(ctx.exception.status_code, 401)

    def test_list_readings_rejects_inverted_date_range(self) -> None:
        conn = _FakeConnection(_FakeCursor())
        with self.assertRaises(HTTPException) as ctx:
            reading_service.list_readings(
                conn,
                start_date=datetime(2026, 2, 1),
                end_date=datetime(2026, 1, 1),
            )
        self.assertEqual(ctx.exception.status_code, 400)

    def test_health_endpoint_reflects_db_status(self) -> None:
        resp_ok = Response()
        with patch.object(health_route, "check_database_health", return_value=(True, "connected")):
            result = health_route.health_check(resp_ok)
        self.assertEqual(result.status, "healthy")
        self.assertEqual(result.database, "connected")

        resp_fail = Response()
        with patch.object(
            health_route,
            "check_database_health",
            return_value=(False, "database connection failed"),
        ):
            result_fail = health_route.health_check(resp_fail)
        self.assertEqual(result_fail.status, "degraded")
        self.assertEqual(resp_fail.status_code, 503)


if __name__ == "__main__":
    unittest.main(verbosity=2)
