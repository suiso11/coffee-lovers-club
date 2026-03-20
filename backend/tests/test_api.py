import time
from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient

from app.main import app
from app.storage.repository import cleanup_expired, init_db, save_session_rows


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
    assert "timeline_mode" in result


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
