from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.config import FEATURES


class PredictionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    ph: float = Field(allow_inf_nan=False)
    Hardness: float = Field(allow_inf_nan=False)
    Solids: float = Field(allow_inf_nan=False)
    Chloramines: float = Field(allow_inf_nan=False)
    Sulfate: float = Field(allow_inf_nan=False)
    Conductivity: float = Field(allow_inf_nan=False)
    Organic_carbon: float = Field(allow_inf_nan=False)
    Trihalomethanes: float = Field(allow_inf_nan=False)
    Turbidity: float = Field(allow_inf_nan=False)

    @field_validator("*", mode="before")
    @classmethod
    def require_numeric_values(cls, value: object) -> object:
        if isinstance(value, bool) or not isinstance(value, (int, float)):
            raise ValueError("Feature values must be JSON numbers.")
        return value

    def ordered_values(self) -> list[float]:
        return [getattr(self, feature) for feature in FEATURES]


class PredictionResponse(BaseModel):
    predicted_class: Literal[0, 1]
    potability: Literal["Non-potable", "Potable"]
    model_name: str
    probability: float | None = Field(default=None, ge=0, le=1)
    message: str
    disclaimer: str


class HealthResponse(BaseModel):
    status: Literal["success"]
    message: str


class AnalyticsResponse(BaseModel):
    total_records: int
    total_features: int
    missing_values: dict[str, int]
    non_potable_count: int
    potable_count: int
    potability_distribution: dict[str, int]
    feature_statistics: dict[str, dict[str, float | None]]


class AvailableModelsResponse(BaseModel):
    selected_model: str
    available_models: list[str]
    metadata: dict[str, object]


class ModelComparisonItem(BaseModel):
    model_name: str
    accuracy: float | None
    precision: float | None
    recall: float | None
    f1_score: float | None
    roc_auc: float | None = None
