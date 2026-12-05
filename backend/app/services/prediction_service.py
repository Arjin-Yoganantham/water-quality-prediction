import json
import logging
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd

from app.config import FEATURES, MODEL_METADATA_PATH, MODEL_PATH
from app.schemas.prediction_schema import PredictionRequest, PredictionResponse

logger = logging.getLogger(__name__)

DISCLAIMER = (
    "This educational prediction is a preliminary screening result, not a "
    "laboratory water-quality certification. Laboratory testing and applicable "
    "water-quality standards are necessary to determine whether water is safe."
)


class ModelUnavailableError(Exception):
    """Raised when no trained model artifact is available for inference."""


class PredictionService:
    def __init__(
        self,
        model_path: Path = MODEL_PATH,
        metadata_path: Path = MODEL_METADATA_PATH,
    ) -> None:
        self._model_path = model_path
        self._metadata_path = metadata_path
        self._model: Any | None = None
        self._metadata: dict[str, object] = {}
        self._model_name: str | None = None

        if not self._model_path.is_file():
            logger.warning("Trained model artifact is missing: %s", self._model_path)
            return

        self._model = joblib.load(self._model_path)
        if self._metadata_path.is_file():
            with self._metadata_path.open(encoding="utf-8") as metadata_file:
                metadata = json.load(metadata_file)
            if not isinstance(metadata, dict):
                raise ValueError("Model metadata must contain a JSON object.")
            self._metadata = metadata

        self._model_name = self._metadata_model_name() or self._estimator_name()

    @property
    def available(self) -> bool:
        return self._model is not None

    def available_models(self) -> list[str]:
        if not self.available or self._model_name is None:
            raise ModelUnavailableError("The trained model artifact is unavailable.")
        return [self._model_name]

    def metadata(self) -> dict[str, object]:
        if not self.available:
            raise ModelUnavailableError("The trained model artifact is unavailable.")
        return self._metadata

    def predict(self, request: PredictionRequest) -> PredictionResponse:
        if self._model is None or self._model_name is None:
            raise ModelUnavailableError("The trained model artifact is unavailable.")

        values = request.ordered_values()
        features = pd.DataFrame([values], columns=FEATURES)
        try:
            prediction = int(self._model.predict(features)[0])
        except (
            AttributeError,
            IndexError,
            KeyError,
            OverflowError,
            TypeError,
            ValueError,
            RuntimeError,
        ) as error:
            logger.exception("The trained model failed to predict.")
            raise RuntimeError("The trained model could not process this input.") from error

        if prediction not in (0, 1):
            raise RuntimeError(f"The model returned an unsupported class: {prediction}.")

        probability = self._positive_probability(features)
        predicted_class = 1 if prediction == 1 else 0
        label = "Potable" if predicted_class == 1 else "Non-potable"
        return PredictionResponse(
            predicted_class=predicted_class,
            potability=label,
            model_name=self._model_name,
            probability=probability,
            message=f"The model classified this sample as {label.lower()}.",
            disclaimer=DISCLAIMER,
        )

    def _positive_probability(self, features: pd.DataFrame) -> float | None:
        if self._model is None or not callable(getattr(self._model, "predict_proba", None)):
            return None

        try:
            probabilities = self._model.predict_proba(features)[0]
            classes = getattr(self._model, "classes_", None)
            if classes is None:
                classes = getattr(
                    getattr(self._model, "_final_estimator", None),
                    "classes_",
                    None,
                )
            if classes is None:
                return None

            class_values = list(classes)
            if 1 not in class_values:
                return None
            probability = float(probabilities[class_values.index(1)])
        except (
            AttributeError,
            IndexError,
            KeyError,
            OverflowError,
            TypeError,
            ValueError,
            RuntimeError,
        ) as error:
            logger.exception("The trained model failed to calculate probabilities.")
            raise RuntimeError("The trained model could not calculate probabilities.") from error

        if not np.isfinite(probability) or not 0 <= probability <= 1:
            raise RuntimeError("The model returned an invalid potable-class probability.")
        return probability

    def _metadata_model_name(self) -> str | None:
        for key in ("model_name", "best_model_name", "best_model", "name"):
            value = self._metadata.get(key)
            if isinstance(value, str) and value.strip():
                return value.strip()
        return None

    def _estimator_name(self) -> str:
        estimator = getattr(self._model, "_final_estimator", self._model)
        return type(estimator).__name__
