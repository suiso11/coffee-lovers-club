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
    fallback_used: bool = False
    language_breakdown: dict[str, int] = {"ja": 0, "en": 0, "other": 0}


class SessionEndRequest(BaseModel):
    session_id: str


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
