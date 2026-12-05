
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
import math

from fastapi import FastAPI, Request
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.routes.analytics import router as analytics_router
from app.routes.models import router as models_router
from app.routes.prediction import router as prediction_router
from app.schemas.prediction_schema import HealthResponse
from app.services.prediction_service import PredictionService


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    app.state.prediction_service = PredictionService()
    yield


app = FastAPI(
    title="Water Quality Prediction API",
    description=(
        "Educational preliminary water-potability screening. Predictions are "
        "not a substitute for laboratory testing or applicable water-quality standards."
    ),
    version="1.0.0",
    lifespan=lifespan,
)


@app.exception_handler(RequestValidationError)
async def handle_request_validation_error(
    request: Request,
    error: RequestValidationError,
) -> JSONResponse:
    safe_errors = []
    for item in error.errors():
        safe_item = item.copy()
        invalid_value = safe_item.get("input")
        if isinstance(invalid_value, float) and not math.isfinite(invalid_value):
            safe_item["input"] = str(invalid_value)
        safe_errors.append(safe_item)
    return JSONResponse(
        status_code=422,
        content=jsonable_encoder({"detail": safe_errors}),
    )


app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


app.include_router(prediction_router)
app.include_router(analytics_router)
app.include_router(models_router)


@app.get("/health")
@app.get("/api/health")
def health() -> HealthResponse:
    return HealthResponse(
        status="success",
        message="Water Quality API is running",
    )


@app.get("/")
def home():
    return {
        "message": "Welcome to Water Quality Prediction API"
    }