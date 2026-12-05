# Water Quality Prediction

Project workspace for water-quality prediction, including a Python API, frontend, machine-learning workflows, and database resources.

## Project layout

- `backend/` — API application and tests
- `frontend/` — frontend source directories
- `ml/` — data, modeling, evaluation, and visualization workflows
- `database/` — database resources
- `docs/` — project documentation

## Backend

The API uses FastAPI. From `backend/`, install dependencies and start the development server:

```powershell
python -m pip install -r requirements.txt
uvicorn app.main:app --reload
```

The health endpoint is available at `/health`.
