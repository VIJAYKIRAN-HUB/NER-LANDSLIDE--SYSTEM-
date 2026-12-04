"""Dataset preparation, synthetic dev data generation, and preprocessing."""

from __future__ import annotations

import logging
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.model_selection import GroupShuffleSplit, train_test_split

logger = logging.getLogger(__name__)

FEATURE_COLUMNS: list[str] = [
    "rainfall",
    "soil_moisture",
    "temperature",
    "humidity",
    "ground_movement",
]
TARGET_COLUMN = "risk_level"
RISK_CLASSES: list[str] = ["Low Risk", "Medium Risk", "High Risk"]

DEFAULT_SYNTHETIC_DATASET_PATH = (
    Path(__file__).resolve().parents[2] / "datasets" / "synthetic_ner_landslide_dev.csv"
)


def generate_synthetic_dev_dataset(
    output_path: Path = DEFAULT_SYNTHETIC_DATASET_PATH,
    num_samples: int = 1500,
    seed: int = 42,
) -> Path:
    """Create a clearly labelled synthetic demonstration dataset for development only.

    Note: This synthetic generator approximates plausible NER monsoon ranges so the
    end-to-end ML pipeline can be developed and tested without fabricating real events.
    """
    rng = np.random.default_rng(seed)

    # Simulate 12 synthetic station groups and sequential timestamps to support
    # grouped/temporal validation in the pipeline.
    station_groups = rng.integers(1, 13, size=num_samples)

    rainfall = np.clip(rng.gamma(shape=2.1, scale=32.0, size=num_samples), 0.0, 280.0)
    soil_moisture = np.clip(
        28.0 + 0.30 * rainfall + rng.normal(0.0, 10.5, size=num_samples), 8.0, 99.0
    )
    temperature = np.clip(rng.normal(23.0, 4.5, size=num_samples), 6.0, 38.0)
    humidity = np.clip(
        56.0 + 0.14 * rainfall + 0.18 * soil_moisture + rng.normal(0.0, 7.0, size=num_samples),
        25.0,
        100.0,
    )
    ground_movement = np.clip(
        0.15
        + 0.015 * np.maximum(rainfall - 25.0, 0.0)
        + 0.045 * np.maximum(soil_moisture - 50.0, 0.0)
        + rng.normal(0.0, 0.65, size=num_samples),
        0.0,
        25.0,
    )

    # Latent physical susceptibility score with realistic observation noise
    latent_score = (
        0.022 * rainfall
        + 0.042 * soil_moisture
        + 0.42 * ground_movement
        + 0.010 * humidity
        - 0.015 * temperature
        + rng.normal(0.0, 0.45, size=num_samples)
    )

    q_low, q_high = np.quantile(latent_score, [0.45, 0.80])
    labels = np.where(
        latent_score >= q_high,
        "High Risk",
        np.where(latent_score >= q_low, "Medium Risk", "Low Risk"),
    )

    df = pd.DataFrame(
        {
            "station_group": [f"SYNTH-ST-{idx:02d}" for idx in station_groups],
            "rainfall": np.round(rainfall, 2),
            "soil_moisture": np.round(soil_moisture, 2),
            "temperature": np.round(temperature, 2),
            "humidity": np.round(humidity, 2),
            "ground_movement": np.round(ground_movement, 3),
            TARGET_COLUMN: labels,
        }
    )

    output_path.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(output_path, index=False)
    logger.info(
        "Generated synthetic development dataset at %s (%d rows)",
        output_path,
        len(df),
    )
    return output_path


def load_and_clean_dataset(csv_path: Path) -> pd.DataFrame:
    """Load CSV dataset, validate required columns, and drop exact duplicates."""
    if not csv_path.is_file():
        raise FileNotFoundError(f"Dataset file not found: {csv_path}")

    df = pd.read_csv(csv_path)
    required = set(FEATURE_COLUMNS + [TARGET_COLUMN])
    missing_cols = required - set(df.columns)
    if missing_cols:
        raise ValueError(
            f"Dataset is missing required columns: {sorted(missing_cols)}"
        )

    before_rows = len(df)
    df = df.dropna(subset=[TARGET_COLUMN]).copy()
    df[TARGET_COLUMN] = df[TARGET_COLUMN].astype(str).str.strip()
    df = df[df[TARGET_COLUMN].isin(RISK_CLASSES)]

    for col in FEATURE_COLUMNS:
        df[col] = pd.to_numeric(df[col], errors="coerce")

    df = df.drop_duplicates()
    logger.info(
        "Dataset loaded: %d -> %d rows after cleaning/deduplication",
        before_rows,
        len(df),
    )
    return df.reset_index(drop=True)


def split_dataset(
    df: pd.DataFrame, test_size: float = 0.2, random_state: int = 42
) -> tuple[pd.DataFrame, pd.DataFrame, pd.Series, pd.Series, str]:
    """Split features and target without data leakage.

    Uses GroupShuffleSplit when 'station_group' has >= 5 unique groups so samples
    from the same station do not leak across train and test; otherwise uses a
    stratified split.
    """
    X = df[FEATURE_COLUMNS]
    y = df[TARGET_COLUMN]

    if "station_group" in df.columns and df["station_group"].nunique() >= 5:
        splitter = GroupShuffleSplit(
            n_splits=1, test_size=test_size, random_state=random_state
        )
        train_idx, test_idx = next(splitter.split(X, y, groups=df["station_group"]))
        return (
            X.iloc[train_idx],
            X.iloc[test_idx],
            y.iloc[train_idx],
            y.iloc[test_idx],
            "group_shuffle_by_station",
        )

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=test_size, stratify=y, random_state=random_state
    )
    return X_train, X_test, y_train, y_test, "stratified_train_test_split"
