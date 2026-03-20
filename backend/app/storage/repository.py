from __future__ import annotations

import sqlite3
from datetime import datetime, timedelta, timezone
from pathlib import Path

DB_PATH = Path(__file__).resolve().parents[2] / "data" / "app.db"


def _connect() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    with _connect() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS saved_sessions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                session_id TEXT NOT NULL,
                tweet_id TEXT NOT NULL,
                tikuchiku_score REAL NOT NULL,
                neutral_summary TEXT NOT NULL,
                detected_at TEXT NOT NULL,
                expires_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS oauth_tokens (
                token_id TEXT PRIMARY KEY,
                access_token TEXT NOT NULL,
                refresh_token TEXT,
                x_user_id TEXT NOT NULL,
                x_username TEXT NOT NULL,
                created_at TEXT NOT NULL,
                expires_at TEXT NOT NULL
            )
            """
        )
        conn.commit()


def cleanup_expired(now: datetime | None = None) -> int:
    now = now or datetime.now(timezone.utc)
    with _connect() as conn:
        cur = conn.execute("DELETE FROM saved_sessions WHERE expires_at <= ?", (now.isoformat(),))
        deleted_sessions = cur.rowcount
        cur = conn.execute("DELETE FROM oauth_tokens WHERE expires_at <= ?", (now.isoformat(),))
        deleted_tokens = cur.rowcount
        conn.commit()
        return deleted_sessions + deleted_tokens


def save_session_rows(
    session_id: str,
    score: float,
    summary: str,
    source_ids: list[str],
    detected_at: datetime | None = None,
) -> int:
    detected_at = detected_at or datetime.now(timezone.utc)
    expires_at = detected_at + timedelta(days=30)
    rows = [
        (session_id, tweet_id, score, summary, detected_at.isoformat(), expires_at.isoformat())
        for tweet_id in source_ids
    ]
    if not rows:
        return 0

    with _connect() as conn:
        conn.executemany(
            """
            INSERT INTO saved_sessions (session_id, tweet_id, tikuchiku_score, neutral_summary, detected_at, expires_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            rows,
        )
        conn.commit()
    return len(rows)


def list_saved(limit: int = 50) -> list[dict]:
    with _connect() as conn:
        cur = conn.execute(
            """
            SELECT id, session_id, tweet_id, tikuchiku_score, neutral_summary, detected_at
            FROM saved_sessions
            ORDER BY id DESC
            LIMIT ?
            """,
            (limit,),
        )
        return [dict(x) for x in cur.fetchall()]


def save_oauth_token(
    token_id: str,
    access_token: str,
    refresh_token: str,
    x_user_id: str,
    x_username: str,
    expires_in: int,
    created_at: datetime | None = None,
) -> None:
    created_at = created_at or datetime.now(timezone.utc)
    safe_expires_in = max(int(expires_in or 0), 60)
    expires_at = created_at + timedelta(seconds=safe_expires_in)

    with _connect() as conn:
        conn.execute(
            """
            INSERT OR REPLACE INTO oauth_tokens (
                token_id, access_token, refresh_token, x_user_id, x_username, created_at, expires_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                token_id,
                access_token,
                refresh_token,
                x_user_id,
                x_username,
                created_at.isoformat(),
                expires_at.isoformat(),
            ),
        )
        conn.commit()


def get_oauth_token(token_id: str) -> dict | None:
    with _connect() as conn:
        cur = conn.execute(
            """
            SELECT token_id, access_token, refresh_token, x_user_id, x_username, created_at, expires_at
            FROM oauth_tokens
            WHERE token_id = ?
            """,
            (token_id,),
        )
        row = cur.fetchone()
        return dict(row) if row else None
