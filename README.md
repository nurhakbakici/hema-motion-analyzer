# HEMA Motion Analyzer

Track and score Historical European Martial Arts techniques using AI pose estimation.

## How it works

1. **Create a Technique** — define a technique (e.g. *Zornhau*, *Zwerchhau*, *Vom Tag guard*).
2. **Train** — upload expert practitioner videos; the app extracts MediaPipe pose landmarks and stores them as reference sequences.
3. **Analyze** — record yourself with a webcam **or** upload a video; the app scores your technique against the expert references and returns a percentile score with detailed feedback.

### Scoring breakdown

| Sub-score | Weight | Measures |
|-----------|--------|---------|
| Spatial   | 50 %   | How well joint positions and angles match the reference (DTW distance) |
| Timing    | 30 %   | Velocity profile correlation — speed of transitions |
| Smoothness| 20 %   | Jerk-based movement quality |

---

## Quick start

### Prerequisites

- Python 3.11+
- Node.js 20+

### Backend

```bash
cd backend
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS/Linux:
source .venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --reload
```

Backend runs at **http://localhost:8000**  
Interactive API docs: **http://localhost:8000/docs**

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend runs at **http://localhost:5173**

---

## Project structure

```
hema-motion-analyzer/
├── backend/
│   ├── app/
│   │   ├── api/           # FastAPI route handlers
│   │   │   ├── techniques.py   # CRUD + expert upload
│   │   │   └── analysis.py     # Video / frame scoring
│   │   ├── core/
│   │   │   └── config.py       # Settings / paths
│   │   ├── models/
│   │   │   └── schemas.py      # Pydantic models
│   │   ├── services/
│   │   │   ├── pose_extractor.py  # MediaPipe wrapper
│   │   │   ├── technique_store.py # File-based persistence
│   │   │   └── scorer.py          # DTW + percentile scoring
│   │   └── main.py
│   ├── data/
│   │   ├── experts/   # Per-technique reference .npy files
│   │   └── sessions/  # (reserved for session history)
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── components/    # Layout, ScoreGauge, CameraRecorder, TechniqueCard
    │   ├── hooks/         # usePoseCapture (MediaPipe WASM in browser)
    │   ├── pages/         # TechniquesPage, TrainPage, AnalyzePage
    │   └── utils/api.ts   # Typed API client
    └── package.json
```

---

## Configuration

Copy `backend/.env.example` (or set env vars directly):

| Variable | Default | Description |
|----------|---------|-------------|
| `SMOOTHING_WINDOW` | `5` | Moving-average smoothing frames |
| `DTW_WINDOW_FRACTION` | `0.15` | Sakoe-Chiba band width |
| `MAX_REFERENCE_SEQUENCES` | `50` | Cap on refs used per comparison |
| `MIN_DETECTION_CONFIDENCE` | `0.6` | MediaPipe confidence threshold |
