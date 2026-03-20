param(
  [Parameter(Mandatory=$true)][string]$ProjectId,
  [Parameter(Mandatory=$true)][string]$ApiBaseUrl,
  [string]$Region = "asia-northeast1",
  [string]$Repo = "gdgoc-repo",
  [string]$Service = "gdgoc-frontend"
)

$ErrorActionPreference = "Stop"

$image = "$Region-docker.pkg.dev/$ProjectId/$Repo/$($Service):latest"

Write-Host "Building frontend image: $image"
gcloud builds submit --tag $image ./frontend

Write-Host "Deploying frontend service: $Service"
gcloud run deploy $Service `
  --image $image `
  --region $Region `
  --platform managed `
  --allow-unauthenticated `
  --set-env-vars "NEXT_PUBLIC_API_BASE_URL=$ApiBaseUrl"

$frontendUrl = gcloud run services describe $Service --region $Region --format="value(status.url)"
Write-Host "Frontend URL: $frontendUrl"
