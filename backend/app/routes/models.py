from fastapi import APIRouter, HTTPException, Request, status

from app.schemas.prediction_schema import AvailableModelsResponse, ModelComparisonItem
from app.services.analytics_service import (
    DataArtifactUnavailableError,
    InvalidDataArtifactError,
    get_model_comparison,
)
from app.services.prediction_service import ModelUnavailableError, PredictionService

router = APIRouter(prefix="/api", tags=["models"])


@router.get("/models", response_model=AvailableModelsResponse)
def models(request: Request) -> AvailableModelsResponse:
    service: PredictionService = request.app.state.prediction_service
    try:
        available_models = service.available_models()
        return AvailableModelsResponse(
            selected_model=available_models[0],
            available_models=available_models,
            metadata=service.metadata(),
        )
    except ModelUnavailableError as error:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(error),
        ) from error


@router.get("/model-comparison", response_model=list[ModelComparisonItem])
def model_comparison() -> list[ModelComparisonItem]:
    try:
        return [ModelComparisonItem(**item) for item in get_model_comparison()]
    except DataArtifactUnavailableError as error:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(error),
        ) from error
    except InvalidDataArtifactError as error:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(error),
        ) from error
