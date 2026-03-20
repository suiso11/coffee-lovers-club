import os
import time
from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient

os.environ["USE_REAL_APIS"] = "false"

from app.main import app, settings
from app.storage.repository import cleanup_expired, get_oauth_token, init_db, save_oauth_token, save_session_rows


client = TestClient(app)


def test_structured_json_keys_exist():
    start = client.post("/api/session/start", json={"start_method": "manual"}).json()
    data = client.post(
        "/api/session/end",
        json={"session_id": start["session_id"], "x_username": "coffee_lovers_club"},
    ).json()

    result = data["result"]
    assert "count" in result
    assert "score" in result
    assert "summary" in result
    assert "source_ids" in result
    assert "emotions" in result
    assert "news_items" in result
    assert "timeline_mode" in result
    assert isinstance(result["news_items"], list)


def test_variable_duration_session():
    start = client.post("/api/session/start", json={"start_method": "manual"}).json()
    time.sleep(1.1)
    data = client.post(
        "/api/session/end",
        json={"session_id": start["session_id"], "x_username": "coffee_lovers_club"},
    ).json()
    assert data["duration_sec"] >= 1


def test_session_end_accepts_timeline_parameters():
    start = client.post("/api/session/start", json={"start_method": "manual"}).json()
    data = client.post(
        "/api/session/end",
        json={
            "session_id": start["session_id"],
            "timeline_mode": "user",
            "x_username": "coffee_lovers_club",
            "max_results": 10,
        },
    ).json()
    assert data["result"]["timeline_mode"] == "user"


def test_not_saved_without_explicit_save():
    init_db()
    token_id = "oauth-token-test-not-saved"
    save_oauth_token(
        token_id=token_id,
        access_token="access-token",
        x_user_id="history-owner",
        x_username="history_owner",
        expires_in=3600,
    )
    client.cookies.set(settings.oauth_cookie_name, token_id)
    before = client.get("/api/history").json()["rows"]

    start = client.post("/api/session/start", json={"start_method": "manual"}).json()
    _ = client.post(
        "/api/session/end",
        json={"session_id": start["session_id"], "x_username": "coffee_lovers_club"},
    ).json()

    after = client.get("/api/history").json()["rows"]
    client.cookies.clear()
    assert len(after) == len(before)


def test_expired_rows_deleted_after_30_days_window():
    init_db()
    sid = "test-session-cleanup"
    save_session_rows(
        session_id=sid,
        owner_x_user_id="owner-1",
        owner_x_username="owner_one",
        score=0.6,
        summary="neutral",
        source_ids=["1"],
        detected_at=datetime.now(timezone.utc) - timedelta(days=31),
    )
    deleted = cleanup_expired(datetime.now(timezone.utc))
    assert deleted >= 1


def test_session_end_rejects_missing_x_identifier():
    start = client.post("/api/session/start", json={"start_method": "manual"}).json()
    res = client.post("/api/session/end", json={"session_id": start["session_id"]})
    assert res.status_code == 422


def test_session_end_home_requires_login_cookie():
    start = client.post("/api/session/start", json={"start_method": "manual"}).json()
    res = client.post(
        "/api/session/end",
        json={
            "session_id": start["session_id"],
            "timeline_mode": "home",
        },
    )
    assert res.status_code == 401


def test_session_end_home_accepts_login_cookie():
    init_db()
    token_id = "oauth-token-test-home"
    save_oauth_token(
        token_id=token_id,
        access_token="access-token",
        x_user_id="12345",
        x_username="coffee_lovers_club",
        expires_in=3600,
    )
    client.cookies.set(settings.oauth_cookie_name, token_id)
    start = client.post("/api/session/start", json={"start_method": "manual"}).json()
    res = client.post(
        "/api/session/end",
        json={
            "session_id": start["session_id"],
            "timeline_mode": "home",
        },
    )
    client.cookies.clear()
    assert res.status_code == 200
    assert res.json()["result"]["timeline_mode"] == "home"


def test_oauth_token_persistence_and_lookup():
    init_db()
    token_id = "oauth-token-test-1"
    save_oauth_token(
        token_id=token_id,
        access_token="access-token",
        x_user_id="12345",
        x_username="coffee_lovers_club",
        expires_in=3600,
    )
    row = get_oauth_token(token_id)
    assert row is not None
    assert row["x_user_id"] == "12345"
    assert row["x_username"] == "coffee_lovers_club"


def test_oauth_token_expired_cleanup_deleted():
    init_db()
    token_id = "oauth-token-test-expired"
    save_oauth_token(
        token_id=token_id,
        access_token="access-token",
        x_user_id="12345",
        x_username="coffee_lovers_club",
        expires_in=1,
    )
    deleted = cleanup_expired(datetime.now(timezone.utc) + timedelta(minutes=10))
    assert deleted >= 1


def test_auth_session_endpoint_does_not_expose_token_values():
    init_db()
    token_id = "oauth-token-test-session"
    save_oauth_token(
        token_id=token_id,
        access_token="access-token",
        x_user_id="12345",
        x_username="coffee_lovers_club",
        expires_in=3600,
    )
    client.cookies.set(settings.oauth_cookie_name, token_id)
    res = client.get("/api/auth/x/session")
    client.cookies.clear()
    assert res.status_code == 200
    payload = res.json()
    assert payload["logged_in"] is True
    assert "oauth_token_id" not in payload
    assert "access_token" not in payload


def test_history_requires_login_cookie():
    res = client.get("/api/history")
    assert res.status_code == 401


def test_history_returns_only_current_user_rows():
    init_db()
    save_session_rows(
        session_id="session-owner-1",
        owner_x_user_id="owner-1",
        owner_x_username="owner_one",
        score=0.7,
        summary="owner one",
        source_ids=["11"],
    )
    save_session_rows(
        session_id="session-owner-2",
        owner_x_user_id="owner-2",
        owner_x_username="owner_two",
        score=0.4,
        summary="owner two",
        source_ids=["22"],
    )
    token_id = "oauth-token-test-history"
    save_oauth_token(
        token_id=token_id,
        access_token="access-token",
        x_user_id="owner-1",
        x_username="owner_one",
        expires_in=3600,
    )
    client.cookies.set(settings.oauth_cookie_name, token_id)
    res = client.get("/api/history")
    client.cookies.clear()
    assert res.status_code == 200
    rows = res.json()["rows"]
    assert rows
    assert all(row["session_id"] == "session-owner-1" for row in rows)


def test_logout_clears_cookie_and_deletes_token():
    init_db()
    token_id = "oauth-token-test-logout"
    save_oauth_token(
        token_id=token_id,
        access_token="access-token",
        x_user_id="12345",
        x_username="coffee_lovers_club",
        expires_in=3600,
    )
    client.cookies.set(settings.oauth_cookie_name, token_id)
    res = client.post("/api/auth/x/logout")
    client.cookies.clear()
    assert res.status_code == 200
    assert get_oauth_token(token_id) is None
