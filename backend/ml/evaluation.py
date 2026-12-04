"""Model evaluation metrics prioritizing high-risk recall and balanced F1."""

from __future__ import annotations

from typing import Any

import numpy as np
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    precision_recall_fscore_support,
)

from ml.preprocess import RISK_CLASSES


def evaluate_classifier(
    y_true: Any, y_pred: Any, labels: list[str] = RISK_CLASSES
) -> dict[str, Any]:
    """Compute accuracy, precision, recall, F1, high-risk recall, and confusion matrix."""
    acc = float(accuracy_score(y_true, y_pred))
    precision_macro, recall_macro, f1_macro, _ = precision_recall_fscore_support(
        y_true, y_pred, labels=labels, average="macro", zero_division=0
    )
    precision_weighted, recall_weighted, f1_weighted, _ = (
        precision_recall_fscore_support(
            y_true, y_pred, labels=labels, average="weighted", zero_division=0
        )
    )
    per_p, per_r, per_f1, per_support = precision_recall_fscore_support(
        y_true, y_pred, labels=labels, average=None, zero_division=0
    )

    per_class: dict[str, dict[str, float | int]] = {}
    for idx, label in enumerate(labels):
        per_class[label] = {
            "precision": round(float(per_p[idx]), 4),
            "recall": round(float(per_r[idx]), 4),
            "f1_score": round(float(per_f1[idx]), 4),
            "support": int(per_support[idx]),
        }

    high_risk_recall = per_class["High Risk"]["recall"]
    high_risk_f1 = per_class["High Risk"]["f1_score"]

    # Safety-oriented selection score: emphasizes High Risk Recall and Macro F1
    # rather than raw accuracy alone.
    selection_score = round(
        0.50 * float(high_risk_recall) + 0.35 * float(f1_macro) + 0.15 * acc,
        4,
    )

    cm = confusion_matrix(y_true, y_pred, labels=labels)
    report_text = classification_report(
        y_true, y_pred, labels=labels, zero_division=0
    )

    return {
        "accuracy": round(acc, 4),
        "precision_macro": round(float(precision_macro), 4),
        "recall_macro": round(float(recall_macro), 4),
        "f1_macro": round(float(f1_macro), 4),
        "precision_weighted": round(float(precision_weighted), 4),
        "recall_weighted": round(float(recall_weighted), 4),
        "f1_weighted": round(float(f1_weighted), 4),
        "high_risk_recall": high_risk_recall,
        "high_risk_f1": high_risk_f1,
        "selection_score": selection_score,
        "per_class": per_class,
        "confusion_matrix_labels": labels,
        "confusion_matrix": np.asarray(cm, dtype=int).tolist(),
        "classification_report": report_text,
    }
