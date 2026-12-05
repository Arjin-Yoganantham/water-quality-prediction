from pathlib import Path


PROJECT_ROOT = Path(__file__).resolve().parents[2]
ML_ROOT = PROJECT_ROOT / "ml"
MODEL_PATH = ML_ROOT / "models" / "best_model.joblib"
MODEL_METADATA_PATH = ML_ROOT / "models" / "model_metadata.json"
DATASET_PATH = ML_ROOT / "data" / "raw" / "water_potability.csv"
MODEL_COMPARISON_PATH = ML_ROOT / "reports" / "metrics" / "model_comparison.csv"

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
