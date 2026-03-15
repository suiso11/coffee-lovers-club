from pydantic import BaseModel


class Settings(BaseModel):
    app_name: str = "Quiet Brew Shield API"
    x_bearer_token: str | None = None
    vertex_project_id: str | None = None
    vertex_location: str = "us-central1"
    gemini_flash_model: str = "gemini-1.5-flash"
    gemini_pro_model: str = "gemini-1.5-pro"
    use_real_apis: bool = False


def load_settings() -> Settings:
    import os

    return Settings(
        x_bearer_token=os.getenv("X_BEARER_TOKEN"),
        vertex_project_id=os.getenv("VERTEX_PROJECT_ID"),
        vertex_location=os.getenv("VERTEX_LOCATION", "us-central1"),
        gemini_flash_model=os.getenv("GEMINI_FLASH_MODEL", "gemini-1.5-flash"),
        gemini_pro_model=os.getenv("GEMINI_PRO_MODEL", "gemini-1.5-pro"),
        use_real_apis=os.getenv("USE_REAL_APIS", "false").lower() == "true",
    )
