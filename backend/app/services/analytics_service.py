from pathlib import Path
import re
import math

import pandas as pd

from app.config import DATASET_PATH, FEATURES, MODEL_COMPARISON_PATH


class DataArtifactUnavailableError(Exception):
    """Raised when a required Phase 2 data artifact is missing."""


class InvalidDataArtifactError(Exception):
    """Raised when a data artifact does not have the expected structure."""


def _read_dataset(path: Path = DATASET_PATH) -> pd.DataFrame:
    if not path.is_file():
        raise DataArtifactUnavailableError("The source dataset file is unavailable.")

    try:
        dataset = pd.read_csv(path)
    except (OSError, UnicodeDecodeError, pd.errors.ParserError) as error:
        raise InvalidDataArtifactError(f"Could not read dataset file: {path}") from error

    required_columns = set(FEATURES) | {"Potability"}
    missing_columns = required_columns.difference(dataset.columns)
    if missing_columns:
        raise InvalidDataArtifactError(
            f"Dataset is missing required columns: {', '.join(sorted(missing_columns))}"
        )
    return dataset


def get_dataset_analytics(path: Path = DATASET_PATH) -> dict[str, object]:
    dataset = _read_dataset(path)
    targets = dataset["Potability"]
    unexpected_targets = set(targets.dropna().unique()).difference({0, 1})
    if targets.isna().any() or unexpected_targets:
        raise InvalidDataArtifactError(
            "Dataset Potability values must be non-missing binary values (0 or 1)."
        )

    statistics: dict[str, dict[str, float | None]] = {}
    for feature in FEATURES:
        description = dataset[feature].describe()
        statistics[feature] = {
            metric: (float(value) if pd.notna(value) else None)
            for metric, value in description.items()
        }

    non_potable_count = int((targets == 0).sum())
    potable_count = int((targets == 1).sum())
    return {
        "total_records": int(len(dataset)),
        "total_features": len(FEATURES),
        "missing_values": {
            feature: int(dataset[feature].isna().sum()) for feature in FEATURES
        },
        "non_potable_count": non_potable_count,
        "potable_count": potable_count,
        "potability_distribution": {
            "0": non_potable_count,
            "1": potable_count,
        },
        "feature_statistics": statistics,
    }


def get_model_comparison(path: Path = MODEL_COMPARISON_PATH) -> list[dict[str, object]]:
    if not path.is_file():
        raise DataArtifactUnavailableError("Saved model comparison results are unavailable.")

    try:
        comparison = pd.read_csv(path)
    except (OSError, UnicodeDecodeError, pd.errors.ParserError) as error:
        raise InvalidDataArtifactError(
            f"Could not read model comparison file: {path}"
        ) from error

    column_lookup = {
        re.sub(r"[^a-z0-9]", "", str(column).lower()): column
        for column in comparison.columns
    }
    aliases = {
        "model_name": ("modelname", "model", "classifier"),
        "accuracy": ("accuracy",),
        "precision": ("precision",),
        "recall": ("recall",),
        "f1_score": ("f1score", "f1"),
        "roc_auc": ("rocauc", "rocaucscore", "auc"),
    }
    resolved = {
        field: next(
            (column_lookup[alias] for alias in candidates if alias in column_lookup),
            None,
        )
        for field, candidates in aliases.items()
    }
    required_fields = ("model_name", "accuracy", "precision", "recall", "f1_score")
    missing_fields = [field for field in required_fields if resolved[field] is None]
    if missing_fields:
        raise InvalidDataArtifactError(
            "Model comparison file is missing required columns: "
            + ", ".join(missing_fields)
        )

    result: list[dict[str, object]] = []
    for _, row in comparison.iterrows():
        model_name = row[resolved["model_name"]]
        if pd.isna(model_name):
            raise InvalidDataArtifactError("Model comparison contains an empty model name.")

        item: dict[str, object] = {"model_name": str(model_name)}
        for metric in ("accuracy", "precision", "recall", "f1_score", "roc_auc"):
            column = resolved[metric]
            value = row[column] if column is not None else None
            if value is None or pd.isna(value):
                item[metric] = None
            else:
                try:
                    numeric_value = float(value)
                except (TypeError, ValueError) as error:
                    raise InvalidDataArtifactError(
                        f"Model comparison metric {metric!r} must be numeric."
                    ) from error
                if not math.isfinite(numeric_value):
                    raise InvalidDataArtifactError(
                        f"Model comparison metric {metric!r} must be finite."
                    )
                item[metric] = numeric_value
        result.append(item)

    return result
