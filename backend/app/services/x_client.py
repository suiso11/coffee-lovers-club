from __future__ import annotations

import httpx

from app.fallback_data import FALLBACK_POSTS


class XClient:
    def __init__(self, bearer_token: str | None, use_real_apis: bool) -> None:
        self.bearer_token = bearer_token
        self.use_real_apis = use_real_apis

    async def fetch_home_timeline(self, max_results: int = 20) -> list[dict]:
        if not self.use_real_apis:
            raise RuntimeError("Real API disabled")
        if not self.bearer_token:
            raise RuntimeError("X token is missing")

        url = "https://api.x.com/2/users/me/timelines/reverse_chronological"
        headers = {"Authorization": f"Bearer {self.bearer_token}"}
        params = {"max_results": max_results, "tweet.fields": "lang"}

        async with httpx.AsyncClient(timeout=6.0) as client:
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
                }
            )
        return normalized

    async def fetch_or_fallback(self) -> tuple[list[dict], bool]:
        try:
            posts = await self.fetch_home_timeline()
            return posts, False
        except Exception:
            return FALLBACK_POSTS, True
