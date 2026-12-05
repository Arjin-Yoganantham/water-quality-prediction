import json

import joblib
import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

import app.routes.models as models_module
import app.main as main_module
from app.schemas.prediction_schema import PredictionRequest
from app.services.analytics_service import get_model_comparison
from app.services.prediction_service import PredictionService


FEATURE_VALUES = {
    "ph": 7.2,
    "Hardness": 180.5,
    "Solids": 15000.0,
    "Chloramines": 7.1,
    "Sulfate": 330.0,
    "Conductivity": 420.0,
    "Organic_carbon": 12.5,
    "Trihalomethanes": 65.0,
    "Turbidity": 3.8,
}


class FixedClassifier:
    classes_ = [1, 0]

    def predict(self, rows) -> list[int]:
        assert rows.columns.tolist() == [
            "ph",
            "Hardness",
            "Solids",
            "Chloramines",
            "Sulfate",
            "Conductivity",
            "Organic_carbon",
            "Trihalomethanes",
            "Turbidity",
        ]
        assert rows.iloc[0].tolist() == [
            7.2,
            180.5,
            15000.0,
            7.1,
            330.0,
            420.0,
            12.5,
            65.0,
            3.8,
        ]
        return [1]

    def predict_proba(self, rows) -> list[list[float]]:
        return [[0.82, 0.18]]


def _client(
    monkeypatch,
    model_path,
    metadata_path,
) -> TestClient:
    monkeypatch.setattr(
        main_module,
        "PredictionService",
        lambda: PredictionService(model_path=model_path, metadata_path=metadata_path),
    )
    return TestClient(main_module.app)


def test_health_endpoint(monkeypatch, tmp_path) -> None:
    with _client(monkeypatch, tmp_path / "missing.joblib", tmp_path / "missing.json") as client:
        response = client.get("/api/health")

    assert response.status_code == 200
    assert response.json()["status"] == "success"


def test_analytics_endpoint_uses_dataset(monkeypatch, tmp_path) -> None:
    with _client(monkeypatch, tmp_path / "missing.joblib", tmp_path / "missing.json") as client:
        response = client.get("/api/analytics")

    assert response.status_code == 200
    analytics = response.json()
    assert analytics["total_records"] == 3276
    assert analytics["total_features"] == 9
    assert analytics["missing_values"] == {
        "ph": 491,
        "Hardness": 0,
        "Solids": 0,
        "Chloramines": 0,
        "Sulfate": 781,
        "Conductivity": 0,
        "Organic_carbon": 0,
        "Trihalomethanes": 162,
        "Turbidity": 0,
    }
    assert analytics["non_potable_count"] == 1998
    assert analytics["potable_count"] == 1278


def test_prediction_uses_saved_model_and_feature_order(monkeypatch, tmp_path) -> None:
    model_path = tmp_path / "best_model.joblib"
    metadata_path = tmp_path / "model_metadata.json"
    joblib.dump(FixedClassifier(), model_path)
    metadata_path.write_text(json.dumps({"model_name": "FixedClassifier"}), encoding="utf-8")

    with _client(monkeypatch, model_path, metadata_path) as client:
        response = client.post("/api/predict", json=FEATURE_VALUES)
        model_response = client.get("/api/models")

    assert response.status_code == 200
    assert response.json()["predicted_class"] == 1
    assert response.json()["potability"] == "Potable"
    assert response.json()["model_name"] == "FixedClassifier"
    assert response.json()["probability"] == 0.82
    assert "not a laboratory" in response.json()["disclaimer"]

    assert model_response.status_code == 200
    assert model_response.json()["selected_model"] == "FixedClassifier"
    assert model_response.json()["available_models"] == ["FixedClassifier"]


def test_missing_model_returns_service_unavailable(monkeypatch, tmp_path) -> None:
    with _client(monkeypatch, tmp_path / "missing.joblib", tmp_path / "missing.json") as client:
        response = client.post("/api/predict", json=FEATURE_VALUES)
        models_response = client.get("/api/models")

    assert response.status_code == 503
    assert models_response.status_code == 503


def test_invalid_prediction_values_are_rejected(monkeypatch, tmp_path) -> None:
    missing_value = FEATURE_VALUES.copy()
    missing_value.pop("ph")
    invalid_payloads = [
        missing_value,
        FEATURE_VALUES | {"ph": "7.2"},
        FEATURE_VALUES | {"ph": True},
    ]

    with _client(monkeypatch, tmp_path / "missing.joblib", tmp_path / "missing.json") as client:
        for payload in invalid_payloads:
            response = client.post("/api/predict", json=payload)
            assert response.status_code == 422

        for non_finite in (float("inf"), float("-inf"), float("nan")):
            response = client.post(
                "/api/predict",
                content=json.dumps(FEATURE_VALUES | {"ph": non_finite}),
                headers={"content-type": "application/json"},
            )
            assert response.status_code == 422

    for non_finite in (float("inf"), float("-inf"), float("nan")):
        with pytest.raises(ValidationError):
            PredictionRequest(**(FEATURE_VALUES | {"ph": non_finite}))


def test_missing_model_comparison_returns_service_unavailable(
    monkeypatch,
    tmp_path,
) -> None:
    monkeypatch.setattr(
        models_module,
        "get_model_comparison",
        lambda: get_model_comparison(tmp_path / "missing.csv"),
    )
    with _client(monkeypatch, tmp_path / "missing.joblib", tmp_path / "missing.json") as client:
        response = client.get("/api/model-comparison")

    assert response.status_code == 503
    assert response.json()["detail"] == "Saved model comparison results are unavailable."
