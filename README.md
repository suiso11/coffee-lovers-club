# Quiet Brew Shield MVP

ハッカソンチーム: コーヒー愛好会

## Scope
- Single source of truth: `docs/requirements_for_cli.md`
- MVP: X-only, variable session, JA/EN analysis, manual start fallback
- Frontend: Next.js (PWA-ready)
- Backend: Python FastAPI (Vertex AI SDK + X API v2 adapter)

## Run backend
```powershell
python -m venv backend/.venv
.\backend\.venv\Scripts\python -m pip install -r backend/requirements.txt
$env:PYTHONPATH='backend'
.\backend\.venv\Scripts\python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

## Run frontend
```powershell
cd frontend
npm install
npm run dev
```

Open: http://127.0.0.1:3000

## Demo mode / fallback
- Default `.env`: `USE_REAL_APIS=false`
- This intentionally forces fallback fixed data, so demo always continues.

## Tests
```powershell
$env:PYTHONPATH='backend'
.\backend\.venv\Scripts\python -m pytest backend/tests -q
```
