from __future__ import annotations

import base64
import hashlib
import secrets
from datetime import datetime, timezone
from urllib.parse import urlencode
from uuid import uuid4

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse

from app.config import load_settings
from app.schemas import (
    HistoryResponse,
    SaveSessionRequest,
    SaveSessionResponse,
    XOAuthCallbackRequest,
    XOAuthCallbackResponse,
    XOAuthStartResponse,
    SessionEndRequest,
    SessionEndResponse,
    SessionStartRequest,
    SessionStartResponse,
)
from app.services.analyzer import Analyzer
from app.services.gemini_client import GeminiClient
from app.services.x_client import XApiError, XClient
from app.storage.cleanup import run_cleanup
from app.storage.repository import get_oauth_token, init_db, list_saved, save_oauth_token, save_session_rows

settings = load_settings()
app = FastAPI(title=settings.app_name)
SESSION_STARTS: dict[str, datetime] = {}
OAUTH_PKCE_STATES: dict[str, dict[str, str | datetime]] = {}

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
    user_access_token = None
    if req.oauth_token_id:
        token_data = get_oauth_token(req.oauth_token_id)
        if not token_data:
            raise HTTPException(status_code=401, detail="ログイン情報の有効期限が切れています。再ログインしてください。")
        user_access_token = str(token_data.get("access_token") or "")
        if not user_access_token:
            raise HTTPException(status_code=401, detail="Xログイン情報が不正です。再ログインしてください。")

    try:
        result = await analyzer.analyze(
            timeline_mode=req.timeline_mode or settings.x_timeline_mode,
            x_user_id=req.x_user_id,
            x_username=req.x_username,
            user_access_token=user_access_token,
            max_results=req.max_results or settings.x_max_results,
        )
    except XApiError as e:
        raise HTTPException(status_code=e.status_code, detail=e.user_message_ja) from e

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


def _generate_code_challenge(code_verifier: str) -> str:
    digest = hashlib.sha256(code_verifier.encode("utf-8")).digest()
    return base64.urlsafe_b64encode(digest).decode("utf-8").rstrip("=")


@app.get("/api/auth/x/login", response_model=XOAuthStartResponse)
def x_oauth_login(redirect: bool = Query(default=False)) -> XOAuthStartResponse | RedirectResponse:
    if not settings.x_oauth_client_id:
        raise HTTPException(status_code=500, detail="X OAuth設定が不足しています。")

    state = secrets.token_urlsafe(24)
    code_verifier = secrets.token_urlsafe(64)
    OAUTH_PKCE_STATES[state] = {
        "code_verifier": code_verifier,
        "created_at": datetime.now(timezone.utc),
    }

    params = {
        "response_type": "code",
        "client_id": settings.x_oauth_client_id,
        "redirect_uri": settings.x_oauth_redirect_uri,
        "scope": "tweet.read users.read offline.access",
        "state": state,
        "code_challenge": _generate_code_challenge(code_verifier),
        "code_challenge_method": "S256",
    }
    auth_url = f"https://twitter.com/i/oauth2/authorize?{urlencode(params)}"
    if redirect:
        return RedirectResponse(url=auth_url, status_code=302)
    return XOAuthStartResponse(authorization_url=auth_url, state=state)


@app.post("/api/auth/x/callback", response_model=XOAuthCallbackResponse)
async def x_oauth_callback(req: XOAuthCallbackRequest) -> XOAuthCallbackResponse:
    return await _exchange_oauth_code(req.code, req.state)


@app.get("/api/auth/x/callback")
async def x_oauth_callback_redirect(code: str, state: str):
    try:
        result = await _exchange_oauth_code(code, state)
        query = urlencode(
            {
                "oauth": "success",
                "oauth_token_id": result.oauth_token_id,
                "x_user_id": result.x_user_id,
                "x_username": result.x_username,
            }
        )
        redirect_url = f"{settings.frontend_base_url}/oauth/x/callback?{query}"
    except HTTPException as e:
        query = urlencode({"oauth": "error", "message": str(e.detail)})
        redirect_url = f"{settings.frontend_base_url}/oauth/x/callback?{query}"
    return RedirectResponse(url=redirect_url, status_code=302)


async def _exchange_oauth_code(code: str, state: str) -> XOAuthCallbackResponse:
    if not settings.x_oauth_client_id:
        raise HTTPException(status_code=500, detail="X OAuth設定が不足しています。")

    state_payload = OAUTH_PKCE_STATES.pop(state, None)
    if not state_payload:
        raise HTTPException(status_code=400, detail="state が不正です。")

    code_verifier = str(state_payload.get("code_verifier") or "")
    data = {
        "grant_type": "authorization_code",
        "code": code,
        "client_id": settings.x_oauth_client_id,
        "redirect_uri": settings.x_oauth_redirect_uri,
        "code_verifier": code_verifier,
    }

    headers = {"Content-Type": "application/x-www-form-urlencoded"}
    auth = None
    if settings.x_oauth_client_secret:
        auth = (settings.x_oauth_client_id, settings.x_oauth_client_secret)

    import httpx

    async with httpx.AsyncClient(timeout=15.0) as client:
        token_res = await client.post("https://api.x.com/2/oauth2/token", data=data, headers=headers, auth=auth)
        if token_res.status_code >= 400:
            raise HTTPException(status_code=401, detail="Xログインに失敗しました。再試行してください。")
        token_payload = token_res.json()
        access_token = token_payload.get("access_token")
        if not access_token:
            raise HTTPException(status_code=401, detail="Xアクセストークンを取得できませんでした。")

        scope_raw = str(token_payload.get("scope") or "")
        scopes = set(scope_raw.split())
        if "users.read" not in scopes:
            raise HTTPException(
                status_code=401,
                detail="X OAuth の users.read スコープが不足しています。Developer Portal の OAuth 設定を確認してください。",
            )

        me_res = await client.get(
            "https://api.x.com/2/users/me",
            headers={"Authorization": f"Bearer {access_token}"},
            params={"user.fields": "id,username"},
        )
        if me_res.status_code >= 400:
            try:
                payload = me_res.json()
                detail = payload.get("detail") or payload.get("title") or str(payload)
            except Exception:
                detail = me_res.text[:300] or "unknown_error"
            raise HTTPException(
                status_code=401,
                detail=f"ログイン後のユーザー確認に失敗しました。X API: {detail}",
            )
        me_payload = me_res.json().get("data") or {}

    token_id = str(uuid4())
    expires_in = int(token_payload.get("expires_in") or 0)
    save_oauth_token(
        token_id=token_id,
        access_token=str(access_token),
        refresh_token=str(token_payload.get("refresh_token") or ""),
        x_user_id=str(me_payload.get("id") or ""),
        x_username=str(me_payload.get("username") or ""),
        expires_in=expires_in,
    )

    return XOAuthCallbackResponse(
        oauth_token_id=token_id,
        x_user_id=str(me_payload.get("id") or ""),
        x_username=str(me_payload.get("username") or ""),
        expires_in=expires_in,
    )
