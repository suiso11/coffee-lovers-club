from datetime import datetime
from pydantic import BaseModel, Field, field_validator, model_validator


class SessionStartRequest(BaseModel):
    start_method: str = Field(pattern="^(flip|manual)$")


class SessionStartResponse(BaseModel):
    session_id: str
    started_at: datetime
    start_method: str


class FictitiousNewsItem(BaseModel):
    headline: str
    source_id: str
    source_url: str


class AnalysisResult(BaseModel):
    count: int
    score: float
    summary: str
    source_ids: list[str]
    emotions: list[str] = []
    fictitious_news: list[str] = []  # Added for "Kyoko Shimbun" style news
    news_items: list[FictitiousNewsItem] = []
    timeline_mode: str = "user"
    fallback_used: bool = False
    language_breakdown: dict[str, int] = {"ja": 0, "en": 0, "other": 0}


class SessionEndRequest(BaseModel):
    session_id: str
    timeline_mode: str = Field(default="user", pattern="^(home|user)$")
    x_user_id: str | None = None
    x_username: str | None = None
    oauth_token_id: str | None = None
    max_results: int = Field(default=20, ge=5, le=100)

    @field_validator("x_username")
    @classmethod
    def normalize_username(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip().lstrip("@")
        return normalized or None

    @field_validator("x_user_id")
    @classmethod
    def validate_user_id(cls, value: str | None) -> str | None:
        if value is None:
            return None
        candidate = value.strip()
        if not candidate.isdigit():
            raise ValueError("x_user_id must be a numeric X user ID")
        return candidate

    @model_validator(mode="after")
    def require_user_identifier(self) -> "SessionEndRequest":
        if self.timeline_mode == "home" and not self.oauth_token_id:
            raise ValueError("oauth_token_id is required when timeline_mode is home")
        if not self.x_user_id and not self.x_username and not self.oauth_token_id:
            raise ValueError("x_username or x_user_id is required")
        return self


class XOAuthStartResponse(BaseModel):
    authorization_url: str
    state: str


class XOAuthCallbackRequest(BaseModel):
    code: str
    state: str


class XOAuthCallbackResponse(BaseModel):
    oauth_token_id: str
    x_user_id: str
    x_username: str
    expires_in: int


class SessionEndResponse(BaseModel):
    session_id: str
    finished_at: datetime
    duration_sec: int
    result: AnalysisResult


class SaveSessionRequest(BaseModel):
    session_id: str
    result: AnalysisResult


class SaveSessionResponse(BaseModel):
    saved_rows: int


class SavedSessionRow(BaseModel):
    id: int
    session_id: str
    tweet_id: str
    tikuchiku_score: float
    neutral_summary: str
    detected_at: datetime


class HistoryResponse(BaseModel):
    rows: list[SavedSessionRow]
