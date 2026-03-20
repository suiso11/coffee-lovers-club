param(
  [Parameter(Mandatory=$true)][string]$ProjectId,
  [string]$Region = "asia-northeast1",
  [string]$Repo = "gdgoc-repo",
  [string]$Service = "gdgoc-backend",
  [string]$BackendUrl,
  [Parameter(Mandatory=$true)][string]$FrontendUrl,
  [switch]$UseRealApis
)

$ErrorActionPreference = "Stop"

$image = "$Region-docker.pkg.dev/$ProjectId/$Repo/$($Service):latest"
$useReal = if ($UseRealApis) { "true" } else { "false" }

if (-not $BackendUrl) {
  $BackendUrl = gcloud run services describe $Service --region $Region --format="value(status.url)"
}

if (-not $BackendUrl) {
  throw "BackendUrl could not be resolved."
}

Write-Host "Building backend image: $image"
gcloud builds submit --tag $image ./backend

Write-Host "Deploying backend service: $Service"
gcloud run deploy $Service `
  --image $image `
  --region $Region `
  --platform managed `
  --allow-unauthenticated `
  --set-env-vars "USE_REAL_APIS=$useReal,VERTEX_LOCATION=us-central1,GEMINI_FLASH_MODEL=models/gemini-flash-latest,GEMINI_PRO_MODEL=models/gemini-pro-latest,FRONTEND_BASE_URL=$FrontendUrl,X_OAUTH_REDIRECT_URI=$BackendUrl/api/auth/x/callback" `
  --set-secrets "X_BEARER_TOKEN=x-bearer-token:latest,GOOGLE_API_KEY=google-api-key:latest,X_OAUTH_CLIENT_ID=x-oauth-client-id:latest,X_OAUTH_CLIENT_SECRET=x-oauth-client-secret:latest"

$backendUrl = gcloud run services describe $Service --region $Region --format="value(status.url)"
Write-Host "Backend URL: $backendUrl"
Write-Host "Set X_OAUTH_REDIRECT_URI to: $backendUrl/api/auth/x/callback"
