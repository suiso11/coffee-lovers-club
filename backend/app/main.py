from __future__ import annotations

from datetime import datetime, timezone
from uuid import uuid4

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import load_settings
from app.schemas import (
    HistoryResponse,
    SaveSessionRequest,
    SaveSessionResponse,
    SessionEndRequest,
    SessionEndResponse,
    SessionStartRequest,
    SessionStartResponse,
)
from app.services.analyzer import Analyzer
from app.services.gemini_client import GeminiClient
from app.services.x_client import XClient
from app.storage.cleanup import run_cleanup
from app.storage.repository import init_db, list_saved, save_session_rows

settings = load_settings()
app = FastAPI(title=settings.app_name)
SESSION_STARTS: dict[str, datetime] = {}

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup() -> None:
    init_db()
    run_cleanup()


def build_analyzer() -> Analyzer:
    x_client = XClient(
        settings.x_bearer_token,
        settings.use_real_apis,
        default_user_id=settings.x_user_id,
        default_username=settings.x_username,
    )
    gemini_client = GeminiClient(
        api_key=settings.google_api_key,
        flash_model=settings.gemini_flash_model,
        pro_model=settings.gemini_pro_model,
        use_real_apis=settings.use_real_apis,
    )
    return Analyzer(x_client=x_client, gemini_client=gemini_client)


@app.get("/")
def root() -> dict:
    return {
        "service": settings.app_name,
        "frontend": "http://127.0.0.1:3000",
        "health": "/api/health",
        "note": "Frontend runs on port 3000. This backend serves API routes under /api.",
    }


@app.get("/api/health")
def health() -> dict:
    return {"ok": True}


@app.post("/api/session/start", response_model=SessionStartResponse)
def session_start(req: SessionStartRequest) -> SessionStartResponse:
    started_at = datetime.now(timezone.utc)
    session_id = str(uuid4())
    SESSION_STARTS[session_id] = started_at
    return SessionStartResponse(
        session_id=session_id,
        started_at=started_at,
        start_method=req.start_method,
    )


@app.post("/api/session/end", response_model=SessionEndResponse)
async def session_end(req: SessionEndRequest) -> SessionEndResponse:
    analyzer = build_analyzer()
    result = await analyzer.analyze(
        timeline_mode=req.timeline_mode or settings.x_timeline_mode,
        x_user_id=req.x_user_id or settings.x_user_id,
        x_username=req.x_username or settings.x_username,
        max_results=req.max_results or settings.x_max_results,
    )
    finished = datetime.now(timezone.utc)
    started = SESSION_STARTS.pop(req.session_id, None)
    duration_sec = int((finished - started).total_seconds()) if started else 0
    return SessionEndResponse(
        session_id=req.session_id,
        finished_at=finished,
        duration_sec=max(duration_sec, 0),
        result=result,
    )


@app.post("/api/session/save", response_model=SaveSessionResponse)
def session_save(req: SaveSessionRequest) -> SaveSessionResponse:
    run_cleanup()
    saved = save_session_rows(
        session_id=req.session_id,
        score=req.result.score,
        summary=req.result.summary,
        source_ids=req.result.source_ids,
    )
    return SaveSessionResponse(saved_rows=saved)


@app.get("/api/history", response_model=HistoryResponse)
def history() -> HistoryResponse:
    run_cleanup()
    rows = list_saved()
    return HistoryResponse(rows=rows)
