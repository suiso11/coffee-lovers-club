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

## Real X + Vertex AI
Set `backend/.env` from `backend/.env.example` and enable real APIs.

```powershell
USE_REAL_APIS=true
X_BEARER_TOKEN=...
# Provide one of these per request from frontend/user input:
# x_username=@yourname  (recommended)
# x_user_id=1234567890
X_TIMELINE_MODE=user
X_MAX_RESULTS=20
VERTEX_PROJECT_ID=your-gcp-project
VERTEX_LOCATION=us-central1
GOOGLE_API_KEY=your-google-api-key
```

Vertex AI uses Application Default Credentials. On local development, run:

```powershell
gcloud auth application-default login
```

Example analysis request:

```powershell
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:8000/api/session/end `
  -ContentType "application/json" `
  -Body '{"session_id":"YOUR_SESSION_ID","timeline_mode":"user","x_username":"googledevjp","max_results":10}'
```

`/api/session/end` now requires `x_username` or `x_user_id` in the request body.

## Demo mode / fallback
- Default `.env`: `USE_REAL_APIS=false`
- This intentionally forces fallback fixed data, so demo always continues.

## Tests
```powershell
$env:PYTHONPATH='backend'
.\backend\.venv\Scripts\python -m pytest backend/tests -q
```
