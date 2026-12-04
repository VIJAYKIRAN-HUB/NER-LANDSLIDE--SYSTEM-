# AI-Based Early Warning and Landslide Risk Monitoring System (NER)

A full-stack decision-support and research prototype for monitoring environmental and geological parameters, analyzing sensor trends, predicting landslide risk using machine learning, and managing early warning alerts across North-East India (NER).

> **Research Prototype Disclaimer:** The ML model bundled for development is trained on a clearly labelled **synthetic demonstration dataset** (`datasets/synthetic_ner_landslide_dev.csv`). Predictions and recommendations are for academic evaluation and decision-support only—they do **not** constitute validated real-world emergency warnings.

---

## Architecture

```text
React + Vite Frontend (React Router, Recharts, Leaflet)
          │
          │ REST API (JSON)
          ▼
FastAPI Backend (Pydantic, Modular Routers & Services)
          │
          ├──────────────────────────┐
          ▼                          ▼
PostgreSQL (ner_landslide)     ML Service (Scikit-learn + Joblib)
- stations                     - Logistic Regression / Decision Tree / Random Forest
- sensor_readings              - Leakage-free preprocessing pipelines
- predictions                  - High-Risk Recall prioritized model selection
- alerts
```

The React frontend communicates exclusively with FastAPI and never connects directly to PostgreSQL.

---

## Key Features

- **Overview Dashboard (`/`)**: Live KPI summary from PostgreSQL (station count, Low/Medium/High-risk stations, latest rainfall & soil moisture, reading count, recent predictions, recent alerts, NER map, and recent readings table).
- **Monitoring Stations (`/stations`)**: Searchable, district-filterable, sortable stations table with station registration (`POST /stations`) and detail inspection drawer.
- **Sensor Analytics (`/analytics`)**: Five interactive Recharts trend charts (Rainfall, Soil Moisture, Temperature, Humidity, Ground Movement) with station, district, date range, and parameter filters, plus new reading submission (`POST /readings`).
- **Landslide Risk Prediction (`/predict`)**: Validated 5-feature ML inference (`POST /predict`) returning risk category, class probabilities, explanation, and decision-support guidance while persisting to PostgreSQL.
- **Risk Map (`/map`)**: Interactive North-East India Leaflet map plotting exact PostgreSQL station coordinates with risk-coded markers (Green / Yellow / Red / Grey).
- **Prediction History (`/history`)**: Searchable, filterable, paginated history of saved ML predictions (`GET /predictions`).
- **Alerts and Notifications (`/alerts`)**: Internal High-Risk alert tracking and acknowledgement workflow (`GET /alerts`, `PUT /alerts/{id}/acknowledge`).
- **About the Project (`/about`)**: Architecture summary, data provenance notice, and live ML evaluation comparison (`GET /model-info`).

---

## Setup & Running Locally (Windows PowerShell)

### 1. Database Setup (PostgreSQL)

Ensure PostgreSQL is running and database `ner_landslide` exists, then apply the idempotent schema (preserves existing `stations` and `sensor_readings` rows):

```powershell
& "C:\Program Files\PostgreSQL\18\bin\psql.exe" -U postgres -d ner_landslide -f V:\ner-landslide-system\ner-landslide-system\database\schema.sql
```

### 2. Backend Setup (FastAPI + ML)

```powershell
cd V:\ner-landslide-system\ner-landslide-system\backend
Copy-Item .env.example .env
# Edit .env and set DB_PASSWORD and ADMIN_API_KEY
.\.venv\Scripts\python.exe -m pip install -r requirements.txt

# Train & evaluate ML models (saves backend/models/landslide_risk_model.joblib)
.\.venv\Scripts\python.exe -m ml.train

# Start FastAPI server
.\.venv\Scripts\python.exe -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

Swagger API documentation is available at `http://127.0.0.1:8000/docs`.

### 3. Frontend Setup (React + Vite)

```powershell
cd V:\ner-landslide-system\ner-landslide-system
npm install
npm run dev
```

Open `http://localhost:5173`.

---

## Automated Tests & Verification

**Backend Tests (`pytest`):**

```powershell
cd V:\ner-landslide-system\ner-landslide-system\backend
.\.venv\Scripts\python.exe -m pytest -v
```

**Frontend Lint & Build:**

```powershell
cd V:\ner-landslide-system\ner-landslide-system
npm run lint
npm run build
```
