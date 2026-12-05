
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(
    title="Water Quality Prediction API",
    description="Machine Learning based Water Quality Analysis",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)

@app.get("/api/health")
def health():
    return {
        "status": "success",
        "message": "Water Quality API is running"
    }

@app.get("/")
def home():
    return {
        "message": "Welcome to Water Quality Prediction API"
    }