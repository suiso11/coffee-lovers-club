from pathlib import Path
from urllib.parse import urlparse

from dotenv import load_dotenv
from pydantic import BaseModel


class Settings(BaseModel):
    app_name: str = "Quiet Brew Shield API"
    x_bearer_token: str | None = None
    x_user_id: str | None = None
    x_username: str | None = None
    x_timeline_mode: str = "user"
    x_max_results: int = 20
    vertex_project_id: str | None = None
    vertex_location: str = "us-central1"
    gemini_flash_model: str = "models/gemini-flash-latest"
    gemini_pro_model: str = "models/gemini-pro-latest"
    google_api_key: str | None = None
    use_real_apis: bool = False
    x_oauth_client_id: str | None = None
    x_oauth_client_secret: str | None = None
    x_oauth_redirect_uri: str = "http://127.0.0.1:8000/api/auth/x/callback"
    frontend_base_url: str = "http://127.0.0.1:3000"
    oauth_cookie_name: str = "x_oauth_session"
    allowed_origins: list[str] = ["http://127.0.0.1:3000"]
    oauth_cookie_secure: bool = False
    oauth_cookie_samesite: str = "lax"


def _build_allowed_origins(frontend_base_url: str) -> list[str]:
    parsed = urlparse(frontend_base_url)
    if not parsed.scheme or not parsed.netloc:
        return ["http://127.0.0.1:3000"]

    origins = [f"{parsed.scheme}://{parsed.netloc}"]
    host = parsed.hostname or ""
    port = f":{parsed.port}" if parsed.port else ""

    if host == "localhost":
        origins.append(f"{parsed.scheme}://127.0.0.1{port}")
    elif host == "127.0.0.1":
        origins.append(f"{parsed.scheme}://localhost{port}")

    return list(dict.fromkeys(origins))


def _oauth_cookie_policy(frontend_base_url: str) -> tuple[bool, str]:
    parsed = urlparse(frontend_base_url)
    if parsed.scheme == "https":
        return True, "none"
    return False, "lax"


def load_settings() -> Settings:
    import os

    env_path = Path(__file__).resolve().parents[1] / ".env"
    load_dotenv(env_path)
    frontend_base_url = os.getenv("FRONTEND_BASE_URL", "http://127.0.0.1:3000")
    cookie_secure, cookie_samesite = _oauth_cookie_policy(frontend_base_url)

    return Settings(
        x_bearer_token=os.getenv("X_BEARER_TOKEN"),
        x_user_id=os.getenv("X_USER_ID"),
        x_username=os.getenv("X_USERNAME"),
        x_timeline_mode=os.getenv("X_TIMELINE_MODE", "user"),
        x_max_results=int(os.getenv("X_MAX_RESULTS", "20")),
        vertex_project_id=os.getenv("VERTEX_PROJECT_ID"),
        vertex_location=os.getenv("VERTEX_LOCATION", "us-central1"),
        gemini_flash_model=os.getenv("GEMINI_FLASH_MODEL", "models/gemini-flash-latest"),
        gemini_pro_model=os.getenv("GEMINI_PRO_MODEL", "models/gemini-pro-latest"),
        google_api_key=os.getenv("GOOGLE_API_KEY"),
        use_real_apis=os.getenv("USE_REAL_APIS", "false").lower() == "true",
        x_oauth_client_id=os.getenv("X_OAUTH_CLIENT_ID"),
        x_oauth_client_secret=os.getenv("X_OAUTH_CLIENT_SECRET"),
        x_oauth_redirect_uri=os.getenv(
            "X_OAUTH_REDIRECT_URI",
            "https://gdgoc-backend-tito66tebq-an.a.run.app/api/auth/x/callback",
        ),
        frontend_base_url=frontend_base_url,
        oauth_cookie_name=os.getenv("OAUTH_COOKIE_NAME", "x_oauth_session"),
        allowed_origins=_build_allowed_origins(frontend_base_url),
        oauth_cookie_secure=cookie_secure,
        oauth_cookie_samesite=cookie_samesite,
    )
