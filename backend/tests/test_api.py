import os
import time
from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient

os.environ["USE_REAL_APIS"] = "false"

from app.main import app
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
    before = client.get("/api/history").json()["rows"]

    start = client.post("/api/session/start", json={"start_method": "manual"}).json()
    _ = client.post(
        "/api/session/end",
        json={"session_id": start["session_id"], "x_username": "coffee_lovers_club"},
    ).json()

    after = client.get("/api/history").json()["rows"]
    assert len(after) == len(before)


def test_expired_rows_deleted_after_30_days_window():
    init_db()
    sid = "test-session-cleanup"
    save_session_rows(
        session_id=sid,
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


def test_session_end_home_requires_oauth_token_id():
    start = client.post("/api/session/start", json={"start_method": "manual"}).json()
    res = client.post(
        "/api/session/end",
        json={
            "session_id": start["session_id"],
            "timeline_mode": "home",
            "x_username": "coffee_lovers_club",
        },
    )
    assert res.status_code == 422


def test_oauth_token_persistence_and_lookup():
    init_db()
    token_id = "oauth-token-test-1"
    save_oauth_token(
        token_id=token_id,
        access_token="access-token",
        refresh_token="refresh-token",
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
        refresh_token="refresh-token",
        x_user_id="12345",
        x_username="coffee_lovers_club",
        expires_in=1,
    )
    deleted = cleanup_expired(datetime.now(timezone.utc) + timedelta(minutes=10))
    assert deleted >= 1
