from pathlib import Path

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


def load_settings() -> Settings:
    import os

    env_path = Path(__file__).resolve().parents[1] / ".env"
    load_dotenv(env_path)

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
        frontend_base_url=os.getenv("FRONTEND_BASE_URL", "http://127.0.0.1:3000"),
    )
