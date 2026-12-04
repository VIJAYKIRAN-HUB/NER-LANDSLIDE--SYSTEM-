"""Train, compare, evaluate, and serialize landslide risk ML models."""

from __future__ import annotations

import argparse
from datetime import datetime, timezone
import json
import logging
from pathlib import Path
import sys
from typing import Any

import joblib
from sklearn.ensemble import RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.tree import DecisionTreeClassifier

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from ml.evaluation import evaluate_classifier  # noqa: E402
from ml.preprocess import (  # noqa: E402
    DEFAULT_SYNTHETIC_DATASET_PATH,
    FEATURE_COLUMNS,
    RISK_CLASSES,
    generate_synthetic_dev_dataset,
    load_and_clean_dataset,
    split_dataset,
)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger(__name__)

DEFAULT_MODEL_PATH = BACKEND_DIR / "models" / "landslide_risk_model.joblib"
DEFAULT_METADATA_PATH = BACKEND_DIR / "models" / "model_metadata.json"


def build_candidate_models() -> dict[str, Pipeline]:
    """Create candidate Scikit-learn pipelines with leak-free preprocessing."""
    return {
        "logistic_regression": Pipeline(
            steps=[
                ("imputer", SimpleImputer(strategy="median")),
                ("scaler", StandardScaler()),
                (
                    "classifier",
                    LogisticRegression(
                        max_iter=1000,
                        class_weight="balanced",
                        random_state=42,
                    ),
                ),
            ]
        ),
        "decision_tree": Pipeline(
            steps=[
                ("imputer", SimpleImputer(strategy="median")),
                (
                    "classifier",
                    DecisionTreeClassifier(
                        max_depth=8,
                        min_samples_leaf=4,
                        class_weight="balanced",
                        random_state=42,
                    ),
                ),
            ]
        ),
        "random_forest": Pipeline(
            steps=[
                ("imputer", SimpleImputer(strategy="median")),
                (
                    "classifier",
                    RandomForestClassifier(
                        n_estimators=200,
                        max_depth=12,
                        min_samples_leaf=2,
                        class_weight="balanced_subsample",
                        random_state=42,
                        n_jobs=-1,
                    ),
                ),
            ]
        ),
    }


def train_and_select_model(
    dataset_path: Path = DEFAULT_SYNTHETIC_DATASET_PATH,
    model_output_path: Path = DEFAULT_MODEL_PATH,
    metadata_output_path: Path = DEFAULT_METADATA_PATH,
    is_synthetic: bool = True,
) -> dict[str, Any]:
    """Train baseline + Random Forest models, compare metrics, and save winner."""
    if is_synthetic and not dataset_path.exists():
        generate_synthetic_dev_dataset(dataset_path)

    df = load_and_clean_dataset(dataset_path)
    X_train, X_test, y_train, y_test, split_strategy = split_dataset(df)

    logger.info(
        "Split strategy=%s | train=%d rows | test=%d rows",
        split_strategy,
        len(X_train),
        len(X_test),
    )

    candidates = build_candidate_models()
    results: dict[str, dict[str, Any]] = {}
    trained_pipelines: dict[str, Pipeline] = {}

    for name, pipeline in candidates.items():
        pipeline.fit(X_train, y_train)
        y_pred = pipeline.predict(X_test)
        metrics = evaluate_classifier(y_test, y_pred)
        results[name] = metrics
        trained_pipelines[name] = pipeline
        logger.info(
            "Model=%s | acc=%.4f | macro_f1=%.4f | high_risk_recall=%.4f | selection_score=%.4f",
            name,
            metrics["accuracy"],
            metrics["f1_macro"],
            metrics["high_risk_recall"],
            metrics["selection_score"],
        )

    best_name = max(
        results.keys(),
        key=lambda model_key: (
            results[model_key]["selection_score"],
            results[model_key]["high_risk_recall"],
            results[model_key]["f1_macro"],
        ),
    )
    best_pipeline = trained_pipelines[best_name]
    model_version = f"{best_name}-v1.0.0"

    model_output_path.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(best_pipeline, model_output_path)

    metadata = {
        "model_version": model_version,
        "selected_model": best_name,
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "dataset_path": str(dataset_path),
        "is_synthetic_dev_dataset": is_synthetic,
        "disclaimer": (
            "Trained on a synthetic demonstration dataset for development and "
            "academic prototype evaluation only. Not validated for real-world "
            "emergency warning."
            if is_synthetic
            else "Trained on user-supplied dataset; verify field validation before operational use."
        ),
        "split_strategy": split_strategy,
        "train_rows": int(len(X_train)),
        "test_rows": int(len(X_test)),
        "feature_columns": FEATURE_COLUMNS,
        "risk_classes": RISK_CLASSES,
        "evaluation": results,
    }

    metadata_output_path.write_text(
        json.dumps(metadata, indent=2), encoding="utf-8"
    )
    logger.info(
        "Saved selected model '%s' (%s) to %s",
        best_name,
        model_version,
        model_output_path,
    )
    return metadata


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Train and evaluate NER landslide risk ML models."
    )
    parser.add_argument(
        "--dataset",
        type=Path,
        default=DEFAULT_SYNTHETIC_DATASET_PATH,
        help="Path to training CSV dataset.",
    )
    parser.add_argument(
        "--real-data",
        action="store_true",
        help="Set if --dataset points to a real-world dataset rather than synthetic dev data.",
    )
    args = parser.parse_args()

    metadata = train_and_select_model(
        dataset_path=args.dataset,
        is_synthetic=not args.real_data,
    )
    print("\n=== Model Comparison Summary ===")
    for model_name, metrics in metadata["evaluation"].items():
        marker = " <-- SELECTED" if model_name == metadata["selected_model"] else ""
        print(
            f"{model_name:22s} | Acc: {metrics['accuracy']:.4f} | "
            f"Macro-F1: {metrics['f1_macro']:.4f} | "
            f"High-Risk Recall: {metrics['high_risk_recall']:.4f} | "
            f"Score: {metrics['selection_score']:.4f}{marker}"
        )


if __name__ == "__main__":
    main()
