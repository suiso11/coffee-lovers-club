from datetime import datetime
from pydantic import BaseModel, Field


class SessionStartRequest(BaseModel):
    start_method: str = Field(pattern="^(flip|manual)$")


class SessionStartResponse(BaseModel):
    session_id: str
    started_at: datetime
    start_method: str


class AnalysisResult(BaseModel):
    count: int
    score: float
    summary: str
    source_ids: list[str]
    emotions: list[str] = []
    fictitious_news: list[str] = []  # Added for "Kyoko Shimbun" style news
    timeline_mode: str = "user"
    fallback_used: bool = False
    language_breakdown: dict[str, int] = {"ja": 0, "en": 0, "other": 0}


class SessionEndRequest(BaseModel):
    session_id: str
    timeline_mode: str = Field(default="user", pattern="^(home|user)$")
    x_user_id: str | None = None
    x_username: str | None = None
    max_results: int = Field(default=20, ge=5, le=100)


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
