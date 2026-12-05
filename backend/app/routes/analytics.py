from fastapi import APIRouter, HTTPException, status

from app.schemas.prediction_schema import AnalyticsResponse
from app.services.analytics_service import (
    DataArtifactUnavailableError,
    InvalidDataArtifactError,
    get_dataset_analytics,
)

router = APIRouter(prefix="/api", tags=["analytics"])


@router.get("/analytics", response_model=AnalyticsResponse)
def analytics() -> AnalyticsResponse:
    try:
        return AnalyticsResponse(**get_dataset_analytics())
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
