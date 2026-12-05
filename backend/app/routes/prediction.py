import logging

from fastapi import APIRouter, HTTPException, Request, status

from app.schemas.prediction_schema import PredictionRequest, PredictionResponse
from app.services.prediction_service import ModelUnavailableError, PredictionService

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api", tags=["prediction"])


def _prediction_service(request: Request) -> PredictionService:
    return request.app.state.prediction_service


@router.post("/predict", response_model=PredictionResponse)
def predict(
    payload: PredictionRequest,
    request: Request,
) -> PredictionResponse:
    try:
        return _prediction_service(request).predict(payload)
    except ModelUnavailableError as error:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(error),
        ) from error
    except RuntimeError as error:
        logger.exception("Prediction request failed.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(error),
        ) from error
