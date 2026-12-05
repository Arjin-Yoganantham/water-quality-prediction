from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    make_scorer,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import StratifiedKFold, cross_validate, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.tree import DecisionTreeClassifier


PROJECT_ROOT = Path(__file__).resolve().parents[3]
DATASET_PATH = PROJECT_ROOT / "ml" / "data" / "raw" / "water_potability.csv"
MODEL_DIR = PROJECT_ROOT / "ml" / "models"
METRICS_DIR = PROJECT_ROOT / "ml" / "reports" / "metrics"
FEATURES = (
    "ph",
    "Hardness",
    "Solids",
    "Chloramines",
    "Sulfate",
    "Conductivity",
    "Organic_carbon",
    "Trihalomethanes",
    "Turbidity",
)
TARGET = "Potability"
RANDOM_STATE = 42
TEST_SIZE = 0.2
CV_FOLDS = 5


def _read_dataset(path: Path) -> pd.DataFrame:
    dataset = pd.read_csv(path)
    required_columns = set(FEATURES) | {TARGET}
    missing_columns = required_columns.difference(dataset.columns)
    if missing_columns:
        raise ValueError(f"Dataset is missing columns: {', '.join(sorted(missing_columns))}")

    dataset = dataset.loc[:, [*FEATURES, TARGET]].copy()
    for column in (*FEATURES, TARGET):
        dataset[column] = pd.to_numeric(dataset[column], errors="raise")

    if dataset[TARGET].isna().any():
        raise ValueError("Potability labels cannot be missing.")
    if not set(dataset[TARGET].unique()).issubset({0, 1}):
        raise ValueError("Potability labels must contain only 0 and 1.")

    feature_values = dataset.loc[:, FEATURES].to_numpy(dtype=float)
    if np.isinf(feature_values).any():
        raise ValueError("Feature values cannot contain infinity.")
    return dataset


def _build_models() -> dict[str, Pipeline]:
    return {
        "Logistic Regression": Pipeline(
            [
                ("imputer", SimpleImputer(strategy="median")),
                ("scaler", StandardScaler()),
                (
                    "classifier",
                    LogisticRegression(max_iter=2000, random_state=RANDOM_STATE),
                ),
            ]
        ),
        "Decision Tree": Pipeline(
            [
                ("imputer", SimpleImputer(strategy="median")),
                ("classifier", DecisionTreeClassifier(random_state=RANDOM_STATE)),
            ]
        ),
        "Random Forest": Pipeline(
            [
                ("imputer", SimpleImputer(strategy="median")),
                (
                    "classifier",
                    RandomForestClassifier(
                        n_estimators=300,
                        random_state=RANDOM_STATE,
                        n_jobs=1,
                    ),
                ),
            ]
        ),
    }


def _dataset_profile(dataset: pd.DataFrame) -> dict[str, Any]:
    feature_data = dataset.loc[:, FEATURES]
    statistics = feature_data.describe().T
    correlation = feature_data.corr()
    return {
        "total_records": int(len(dataset)),
        "total_features": len(FEATURES),
        "target": TARGET,
        "target_distribution": {
            str(label): int(count)
            for label, count in dataset[TARGET].value_counts().sort_index().items()
        },
        "missing_values": {
            feature: int(dataset[feature].isna().sum()) for feature in FEATURES
        },
        "feature_statistics": {
            feature: {
                metric: float(value) if pd.notna(value) else None
                for metric, value in statistics.loc[feature].items()
            }
            for feature in FEATURES
        },
        "feature_correlations": {
            row: {
                column: float(value) if pd.notna(value) else None
                for column, value in values.items()
            }
            for row, values in correlation.iterrows()
        },
    }


def train_models(dataset_path: Path = DATASET_PATH) -> dict[str, Any]:
    dataset = _read_dataset(dataset_path)
    X = dataset.loc[:, FEATURES]
    y = dataset[TARGET].astype(int)
    X_train, X_test, y_train, y_test = train_test_split(
        X,
        y,
        test_size=TEST_SIZE,
        random_state=RANDOM_STATE,
        stratify=y,
    )

    scoring = {
        "accuracy": "accuracy",
        "precision": make_scorer(precision_score, zero_division=0),
        "recall": make_scorer(recall_score, zero_division=0),
        "f1": make_scorer(f1_score, zero_division=0),
        "roc_auc": "roc_auc",
    }
    cross_validation = StratifiedKFold(
        n_splits=CV_FOLDS,
        shuffle=True,
        random_state=RANDOM_STATE,
    )
    models = _build_models()
    cv_results: dict[str, dict[str, float]] = {}
    for model_name, model in models.items():
        result = cross_validate(
            model,
            X_train,
            y_train,
            cv=cross_validation,
            scoring=scoring,
            n_jobs=1,
            error_score="raise",
        )
        cv_results[model_name] = {
            metric: float(np.mean(result[f"test_{metric}"]))
            for metric in scoring
        }
        cv_results[model_name].update(
            {
                f"{metric}_std": float(np.std(result[f"test_{metric}"], ddof=1))
                for metric in scoring
            }
        )

    selected_model_name = max(
        cv_results,
        key=lambda name: (
            cv_results[name]["f1"],
            cv_results[name]["roc_auc"],
            cv_results[name]["accuracy"],
        ),
    )

    holdout_results: dict[str, Any] = {}
    for model_name, model in models.items():
        model.fit(X_train, y_train)
        predictions = model.predict(X_test)
        probabilities = model.predict_proba(X_test)[:, 1]
        holdout_results[model_name] = {
            "accuracy": float(accuracy_score(y_test, predictions)),
            "precision": float(precision_score(y_test, predictions, zero_division=0)),
            "recall": float(recall_score(y_test, predictions, zero_division=0)),
            "f1_score": float(f1_score(y_test, predictions, zero_division=0)),
            "roc_auc": float(roc_auc_score(y_test, probabilities)),
            "confusion_matrix": confusion_matrix(
                y_test,
                predictions,
                labels=[0, 1],
            ).tolist(),
            "confusion_matrix_labels": ["Non-potable (0)", "Potable (1)"],
        }

    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    METRICS_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump(models[selected_model_name].fit(X, y), MODEL_DIR / "best_model.joblib")

    model_metadata = {
        "model_name": selected_model_name,
        "target_name": TARGET,
        "target_labels": {"0": "Non-potable", "1": "Potable"},
        "feature_names": list(FEATURES),
        "training_records": int(len(dataset)),
        "selected_by": "highest mean 5-fold stratified cross-validation F1-score",
        "selection_tiebreakers": ["ROC-AUC", "accuracy"],
        "selection_metrics": cv_results[selected_model_name],
        "cross_validation_folds": CV_FOLDS,
        "random_state": RANDOM_STATE,
        "preprocessing": {
            "missing_feature_values": "median imputation inside each model pipeline",
            "logistic_regression_scaling": "standard scaling inside the pipeline",
        },
    }
    (MODEL_DIR / "model_metadata.json").write_text(
        json.dumps(model_metadata, indent=2, allow_nan=False) + "\n",
        encoding="utf-8",
    )
    (METRICS_DIR / "model_comparison.csv").write_text(
        pd.DataFrame(
            [
                {
                    "model_name": name,
                    "accuracy": metrics["accuracy"],
                    "precision": metrics["precision"],
                    "recall": metrics["recall"],
                    "f1_score": metrics["f1"],
                    "roc_auc": metrics["roc_auc"],
                    "evaluation_method": (
                        f"{CV_FOLDS}-fold stratified cross-validation on training split"
                    ),
                    **{
                        f"{metric}_std": metrics[f"{metric}_std"]
                        for metric in scoring
                    },
                }
                for name, metrics in cv_results.items()
            ]
        ).to_csv(index=False),
        encoding="utf-8",
    )

    holdout_report = {
        "evaluation_method": "stratified holdout test set; not used for model selection",
        "dataset_records": int(len(dataset)),
        "training_records": int(len(X_train)),
        "test_records": int(len(X_test)),
        "test_size": TEST_SIZE,
        "random_state": RANDOM_STATE,
        "selected_model": selected_model_name,
        "selection_method": (
            f"highest mean {CV_FOLDS}-fold stratified cross-validation F1-score "
            "on the training split"
        ),
        "models": holdout_results,
    }
    (METRICS_DIR / "holdout_metrics.json").write_text(
        json.dumps(holdout_report, indent=2, allow_nan=False) + "\n",
        encoding="utf-8",
    )

    profile_path = PROJECT_ROOT / "ml" / "reports" / "dataset_profile.json"
    profile_path.parent.mkdir(parents=True, exist_ok=True)
    profile_path.write_text(
        json.dumps(_dataset_profile(dataset), indent=2, allow_nan=False) + "\n",
        encoding="utf-8",
    )

    return {
        "selected_model": selected_model_name,
        "cross_validation": cv_results,
        "holdout": holdout_report,
        "model_path": MODEL_DIR / "best_model.joblib",
        "comparison_path": METRICS_DIR / "model_comparison.csv",
        "holdout_path": METRICS_DIR / "holdout_metrics.json",
        "profile_path": profile_path,
    }


if __name__ == "__main__":
    results = train_models()
    print(json.dumps(results, indent=2, allow_nan=False, default=str))
