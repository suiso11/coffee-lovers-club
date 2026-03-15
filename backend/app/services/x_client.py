from __future__ import annotations

from urllib.parse import quote

import httpx

from app.fallback_data import FALLBACK_POSTS


class XClient:
    def __init__(
        self,
        bearer_token: str | None,
        use_real_apis: bool,
        default_user_id: str | None = None,
        default_username: str | None = None,
    ) -> None:
        self.bearer_token = bearer_token
        self.use_real_apis = use_real_apis
        self.default_user_id = default_user_id
        self.default_username = default_username

    async def fetch_timeline(
        self,
        timeline_mode: str = "user",
        x_user_id: str | None = None,
        x_username: str | None = None,
        max_results: int = 20,
    ) -> list[dict]:
        if not self.use_real_apis:
            raise RuntimeError("Real API disabled")
        if not self.bearer_token:
            raise RuntimeError("X token is missing")

        resolved_user_id = await self._resolve_user_id(x_user_id=x_user_id, x_username=x_username)
        params = {
            "max_results": max(5, min(max_results, 100)),
            "tweet.fields": "created_at,lang,public_metrics",
            "exclude": "retweets,replies",
        }
        headers = {"Authorization": f"Bearer {self.bearer_token}"}

        if timeline_mode == "home":
            url = f"https://api.x.com/2/users/{resolved_user_id}/timelines/reverse_chronological"
        else:
            url = f"https://api.x.com/2/users/{resolved_user_id}/tweets"

        async with httpx.AsyncClient(timeout=10.0) as client:
            res = await client.get(url, headers=headers, params=params)
            res.raise_for_status()
            payload = res.json()

        rows = payload.get("data", [])
        if not rows:
            raise RuntimeError("No timeline items")

        normalized = []
        for row in rows:
            normalized.append(
                {
                    "id": str(row.get("id")),
                    "text": row.get("text", ""),
                    "lang": row.get("lang", "other"),
                    "created_at": row.get("created_at"),
                    "public_metrics": row.get("public_metrics", {}),
                }
            )
        return normalized

    async def _resolve_user_id(self, x_user_id: str | None, x_username: str | None) -> str:
        if x_user_id:
            return x_user_id
        if self.default_user_id:
            return self.default_user_id

        username = x_username or self.default_username
        if not username:
            raise RuntimeError("X user id or username is required")

        headers = {"Authorization": f"Bearer {self.bearer_token}"}
        url = f"https://api.x.com/2/users/by/username/{quote(username, safe='')}"
        params = {"user.fields": "id"}

        async with httpx.AsyncClient(timeout=10.0) as client:
            res = await client.get(url, headers=headers, params=params)
            res.raise_for_status()
            payload = res.json()

        data = payload.get("data") or {}
        resolved_user_id = data.get("id")
        if not resolved_user_id:
            raise RuntimeError("Unable to resolve X username to user id")
        return str(resolved_user_id)

    async def fetch_or_fallback(
        self,
        timeline_mode: str = "user",
        x_user_id: str | None = None,
        x_username: str | None = None,
        max_results: int = 20,
    ) -> tuple[list[dict], bool]:
        try:
            posts = await self.fetch_timeline(
                timeline_mode=timeline_mode,
                x_user_id=x_user_id,
                x_username=x_username,
                max_results=max_results,
            )
            return posts, False
        except Exception:
            return FALLBACK_POSTS, True
