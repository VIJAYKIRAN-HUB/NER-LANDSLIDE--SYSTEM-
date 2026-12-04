"""ML prediction service loading the serialized Scikit-learn pipeline."""

from __future__ import annotations

from functools import lru_cache
import json
import logging
from pathlib import Path
from typing import Any

import joblib
import pandas as pd

from ml.preprocess import FEATURE_COLUMNS

logger = logging.getLogger(__name__)

MODELS_DIR = Path(__file__).resolve().parents[1] / "models"
MODEL_PATH = MODELS_DIR / "landslide_risk_model.joblib"
METADATA_PATH = MODELS_DIR / "model_metadata.json"

RISK_GUIDANCE: dict[str, dict[str, str]] = {
    "Low Risk": {
        "interpretation": (
            "Environmental and ground displacement inputs align with low-risk "
            "patterns in the trained model."
        ),
        "recommendation": (
            "Normal monitoring. Continue routine observation. (Decision-support "
            "guidance for research prototype only.)"
        ),
    },
    "Medium Risk": {
        "interpretation": (
            "Elevated moisture, rainfall, or ground displacement patterns "
            "indicate moderate susceptibility."
        ),
        "recommendation": (
            "Increased monitoring recommended. Review changing environmental "
            "conditions. (Decision-support guidance for research prototype only.)"
        ),
    },
    "High Risk": {
        "interpretation": (
            "Combined hydrological and ground movement parameters match "
            "high-risk conditions in the trained model."
        ),
        "recommendation": (
            "Urgent expert review and field assessment recommended. "
            "(Decision-support guidance only; not a validated emergency warning.)"
        ),
    },
}


class ModelNotReadyError(RuntimeError):
    """Raised when the trained ML artifact is missing or cannot be loaded."""


class LandslidePredictor:
    """Loads the trained joblib model once and serves risk predictions."""

    def __init__(
        self,
        model_path: Path = MODEL_PATH,
        metadata_path: Path = METADATA_PATH,
    ) -> None:
        if not model_path.is_file():
            raise ModelNotReadyError(
                f"Trained ML model file not found at '{model_path}'. "
                "Run 'python -m ml.train' inside backend/ first."
            )

        self.model = joblib.load(model_path)
        self.metadata: dict[str, Any] = {}
        if metadata_path.is_file():
            self.metadata = json.loads(metadata_path.read_text(encoding="utf-8"))

        self.model_version = str(
            self.metadata.get("model_version", "random_forest-v1.0.0")
        )
        self.is_synthetic = bool(
            self.metadata.get("is_synthetic_dev_dataset", True)
        )

    def predict(self, features: dict[str, float]) -> dict[str, Any]:
        """Run inference for one observation and return class + probabilities."""
        row = {col: float(features[col]) for col in FEATURE_COLUMNS}
        input_df = pd.DataFrame([row], columns=FEATURE_COLUMNS)

        predicted_label = str(self.model.predict(input_df)[0])

        class_probabilities: dict[str, float] | None = None
        predicted_probability: float | None = None
        if hasattr(self.model, "predict_proba"):
            probs = self.model.predict_proba(input_df)[0]
            classes = [str(c) for c in self.model.classes_]
            class_probabilities = {
                cls_name: round(float(prob), 4)
                for cls_name, prob in zip(classes, probs)
            }
            predicted_probability = class_probabilities.get(predicted_label)

        guidance = RISK_GUIDANCE.get(
            predicted_label,
            {
                "interpretation": "Predicted risk category returned by the ML model.",
                "recommendation": "Review sensor readings and consult domain experts.",
            },
        )

        return {
            "risk_level": predicted_label,
            "risk_score": predicted_probability,
            "class_probabilities": class_probabilities,
            "model_version": self.model_version,
            "is_synthetic_model": self.is_synthetic,
            "explanation": guidance["interpretation"],
            "recommendation": guidance["recommendation"],
        }


@lru_cache(maxsize=1)
def get_predictor() -> LandslidePredictor:
    """Cached singleton predictor loaded on demand."""
    return LandslidePredictor()
