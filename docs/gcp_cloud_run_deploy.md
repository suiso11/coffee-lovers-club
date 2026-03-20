# GCP Cloud Run Deployment Guide

This project can be deployed as two Cloud Run services:
- Backend (FastAPI)
- Frontend (Next.js)

## 1) Prerequisites

- gcloud CLI installed and logged in
- Billing enabled on your GCP project
- Enabled APIs:
  - Cloud Run Admin API
  - Cloud Build API
  - Artifact Registry API
  - Secret Manager API

```powershell
gcloud auth login
gcloud config set project YOUR_PROJECT_ID
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com secretmanager.googleapis.com
```

## 2) Create Artifact Registry

```powershell
gcloud artifacts repositories create gdgoc-repo --repository-format=docker --location=asia-northeast1 --description="GDGoC app images"
```

## 3) Build and Push Images

Run from repository root.

```powershell
gcloud builds submit --tag asia-northeast1-docker.pkg.dev/YOUR_PROJECT_ID/gdgoc-repo/gdgoc-backend:latest ./backend
gcloud builds submit --tag asia-northeast1-docker.pkg.dev/YOUR_PROJECT_ID/gdgoc-repo/gdgoc-frontend:latest ./frontend
```

## 4) Create Secrets

Use Secret Manager for credentials instead of plain environment variables.

```powershell
echo -n "YOUR_X_BEARER_TOKEN" | gcloud secrets create x-bearer-token --data-file=-
echo -n "YOUR_GOOGLE_API_KEY" | gcloud secrets create google-api-key --data-file=-
echo -n "YOUR_X_OAUTH_CLIENT_ID" | gcloud secrets create x-oauth-client-id --data-file=-
echo -n "YOUR_X_OAUTH_CLIENT_SECRET" | gcloud secrets create x-oauth-client-secret --data-file=-
```

If the secret already exists, add a new version:

```powershell
echo -n "NEW_VALUE" | gcloud secrets versions add x-bearer-token --data-file=-
```

## 5) Deploy Backend

```powershell
gcloud run deploy gdgoc-backend `
  --image asia-northeast1-docker.pkg.dev/YOUR_PROJECT_ID/gdgoc-repo/gdgoc-backend:latest `
  --region asia-northeast1 `
  --platform managed `
  --allow-unauthenticated `
  --set-env-vars USE_REAL_APIS=true,VERTEX_LOCATION=us-central1,GEMINI_FLASH_MODEL=models/gemini-flash-latest,GEMINI_PRO_MODEL=models/gemini-pro-latest,X_OAUTH_REDIRECT_URI=https://BACKEND_URL/api/auth/x/callback,FRONTEND_BASE_URL=https://FRONTEND_URL `
  --set-secrets X_BEARER_TOKEN=x-bearer-token:latest,GOOGLE_API_KEY=google-api-key:latest,X_OAUTH_CLIENT_ID=x-oauth-client-id:latest,X_OAUTH_CLIENT_SECRET=x-oauth-client-secret:latest
```

After deploy, get backend URL:

```powershell
gcloud run services describe gdgoc-backend --region asia-northeast1 --format="value(status.url)"
```

## 6) Deploy Frontend

Set frontend API base URL to backend URL from previous step.

```powershell
gcloud run deploy gdgoc-frontend `
  --image asia-northeast1-docker.pkg.dev/YOUR_PROJECT_ID/gdgoc-repo/gdgoc-frontend:latest `
  --region asia-northeast1 `
  --platform managed `
  --allow-unauthenticated `
  --set-env-vars NEXT_PUBLIC_API_BASE_URL=https://BACKEND_URL
```

Get frontend URL:

```powershell
gcloud run services describe gdgoc-frontend --region asia-northeast1 --format="value(status.url)"
```

## 7) Update OAuth Settings in X Developer Portal

Set callback URL to:

- `https://BACKEND_URL/api/auth/x/callback`

Set website/app URL to your frontend URL.

## 8) Verify

- Open frontend URL
- Confirm backend health endpoint:
  - `https://BACKEND_URL/api/health`
- Test X login flow and session endpoints

## Important Note About Persistence

Current backend storage uses SQLite file under `backend/data/app.db`.
Cloud Run filesystem is ephemeral, so data can be lost between revisions or instance restarts.
For production, migrate to Cloud SQL (PostgreSQL or MySQL).
