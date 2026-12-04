"""Tests for ML pipeline, predictor service, predictions routes, and alerts routes."""

from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from ml.predict import LandslidePredictor, ModelNotReadyError  # noqa: E402
from ml.preprocess import RISK_CLASSES  # noqa: E402
from routes import alerts as alerts_route  # noqa: E402
from routes import predictions as predictions_route  # noqa: E402
from schemas.prediction import PredictionRequest  # noqa: E402
from schemas.station import StationResponse  # noqa: E402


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


class MlAndPredictionIntegrationTests(unittest.TestCase):
    def test_trained_model_loads_and_predicts_valid_classes(self) -> None:
        predictor = LandslidePredictor()
        low_out = predictor.predict(
            {
                "rainfall": 5.0,
                "soil_moisture": 22.0,
                "temperature": 26.0,
                "humidity": 60.0,
                "ground_movement": 0.1,
            }
        )
        high_out = predictor.predict(
            {
                "rainfall": 220.0,
                "soil_moisture": 90.0,
                "temperature": 19.0,
                "humidity": 96.0,
                "ground_movement": 8.5,
            }
        )

        self.assertIn(low_out["risk_level"], RISK_CLASSES)
        self.assertEqual(high_out["risk_level"], "High Risk")
        self.assertIsNotNone(high_out["risk_score"])
        self.assertAlmostEqual(
            sum(high_out["class_probabilities"].values()), 1.0, places=2
        )

    def test_missing_model_file_raises_clear_error(self) -> None:
        with self.assertRaises(ModelNotReadyError):
            LandslidePredictor(model_path=Path("non_existent_model.joblib"))

    def test_predict_endpoint_persists_and_triggers_alert_on_high_risk(self) -> None:
        now = datetime.now(timezone.utc)
        fake_station = StationResponse(
            id=1,
            name="Aizawl-01",
            district="Aizawl",
            latitude=23.7271,
            longitude=92.7176,
            total_readings=2,
        )
        fake_cursor = _FakeCursor(fetchone_values=[{"id": 42, "predicted_at": now}])
        fake_conn = _FakeConnection(fake_cursor)
        payload = PredictionRequest(
            station_id=1,
            rainfall=210.0,
            soil_moisture=88.0,
            temperature=18.0,
            humidity=95.0,
            ground_movement=7.4,
        )

        with patch(
            "services.prediction_service.get_station_by_id",
            return_value=fake_station,
        ):
            result = predictions_route.predict_landslide_risk(payload, conn=fake_conn)

        self.assertEqual(result.id, 42)
        self.assertEqual(result.risk_level, "High Risk")
        self.assertTrue(result.alert_created)
        self.assertEqual(len(fake_cursor.executed), 2)

    def test_acknowledge_alert_endpoint_updates_status(self) -> None:
        now = datetime.now(timezone.utc)
        fake_cursor = _FakeCursor(
            fetchone_values=[
                {"id": 7},
                {
                    "id": 7,
                    "station_id": 1,
                    "station_name": "Aizawl-01",
                    "district": "Aizawl",
                    "prediction_id": 42,
                    "risk_level": "High Risk",
                    "risk_score": 0.94,
                    "message": "High Risk predicted for Aizawl-01",
                    "status": "acknowledged",
                    "created_at": now,
                    "acknowledged_at": now,
                },
            ]
        )
        fake_conn = _FakeConnection(fake_cursor)

        result = alerts_route.acknowledge_alert(7, conn=fake_conn)
        self.assertEqual(result.status, "acknowledged")
        self.assertEqual(result.id, 7)

    def test_model_info_endpoint_returns_evaluation_metrics(self) -> None:
        payload = predictions_route.get_model_info()
        self.assertTrue(payload["is_synthetic_dev_dataset"])
        self.assertIn("random_forest", payload["evaluation"])
        self.assertIn("logistic_regression", payload["evaluation"])
        self.assertIn("decision_tree", payload["evaluation"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
