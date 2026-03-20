from __future__ import annotations

from urllib.parse import quote

import httpx

from app.fallback_data import FALLBACK_POSTS


class XApiError(RuntimeError):
    def __init__(self, status_code: int, user_message_ja: str, code: str) -> None:
        super().__init__(user_message_ja)
        self.status_code = status_code
        self.user_message_ja = user_message_ja
        self.code = code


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
        user_access_token: str | None = None,
        max_results: int = 20,
    ) -> list[dict]:
        if not self.use_real_apis:
            raise RuntimeError("Real API disabled")
        if timeline_mode == "home" and not user_access_token:
            raise XApiError(400, "ホームタイムラインにはXログインが必要です。", "oauth_required")
        if timeline_mode != "home" and not self.bearer_token:
            raise RuntimeError("X token is missing")

        resolved_user_id = await self._resolve_user_id(
            x_user_id=x_user_id,
            x_username=x_username,
            user_access_token=user_access_token,
        )
        params = {
            "max_results": max(5, min(max_results, 100)),
            "tweet.fields": "created_at,lang,public_metrics",
            "exclude": "retweets,replies",
        }
        auth_token = user_access_token if timeline_mode == "home" else self.bearer_token
        headers = {"Authorization": f"Bearer {auth_token}"}

        if timeline_mode == "home":
            url = f"https://api.x.com/2/users/{resolved_user_id}/timelines/reverse_chronological"
        else:
            url = f"https://api.x.com/2/users/{resolved_user_id}/tweets"

        async with httpx.AsyncClient(timeout=10.0) as client:
            res = await client.get(url, headers=headers, params=params)
            self._raise_for_x_error(res, context="timeline")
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

    async def _resolve_user_id(
        self,
        x_user_id: str | None,
        x_username: str | None,
        user_access_token: str | None = None,
    ) -> str:
        if x_user_id:
            return x_user_id
        if self.default_user_id:
            return self.default_user_id

        username = x_username or self.default_username
        if not username and user_access_token:
            return await self._resolve_me_user_id(user_access_token)
        if not username:
            raise XApiError(400, "@username か user_id を指定してください。", "missing_user_identifier")

        headers = {"Authorization": f"Bearer {self.bearer_token}"}
        url = f"https://api.x.com/2/users/by/username/{quote(username, safe='')}"
        params = {"user.fields": "id"}

        async with httpx.AsyncClient(timeout=10.0) as client:
            res = await client.get(url, headers=headers, params=params)
            self._raise_for_x_error(res, context="username_lookup")
            payload = res.json()

        data = payload.get("data") or {}
        resolved_user_id = data.get("id")
        if not resolved_user_id:
            raise RuntimeError("Unable to resolve X username to user id")
        return str(resolved_user_id)

    async def _resolve_me_user_id(self, user_access_token: str) -> str:
        headers = {"Authorization": f"Bearer {user_access_token}"}
        params = {"user.fields": "id,username"}
        async with httpx.AsyncClient(timeout=10.0) as client:
            res = await client.get("https://api.x.com/2/users/me", headers=headers, params=params)
            self._raise_for_x_error(res, context="users_me")
            payload = res.json()
        data = payload.get("data") or {}
        resolved_user_id = data.get("id")
        if not resolved_user_id:
            raise XApiError(502, "Xユーザー情報の取得に失敗しました。", "users_me_failed")
        return str(resolved_user_id)

    def _raise_for_x_error(self, res: httpx.Response, context: str) -> None:
        if res.status_code < 400:
            return

        if res.status_code == 404 and context == "username_lookup":
            raise XApiError(404, "指定されたユーザー名は見つかりませんでした。", "username_not_found")
        if res.status_code == 429:
            raise XApiError(
                429,
                "X API の利用上限に達しました。少し時間をおいて再試行してください。",
                "x_rate_limited",
            )
        if res.status_code in {401, 403}:
            raise XApiError(
                res.status_code,
                "X API の認証に失敗しました。トークン設定を確認してください。",
                "x_auth_failed",
            )

        try:
            payload = res.json()
            detail = payload.get("detail") or payload.get("title") or "不明なエラー"
        except Exception:
            detail = res.text[:200] or "不明なエラー"
        raise XApiError(502, f"X API エラー: {detail}", "x_api_error")

    async def fetch_or_fallback(
        self,
        timeline_mode: str = "user",
        x_user_id: str | None = None,
        x_username: str | None = None,
        user_access_token: str | None = None,
        max_results: int = 20,
    ) -> tuple[list[dict], bool]:
        try:
            posts = await self.fetch_timeline(
                timeline_mode=timeline_mode,
                x_user_id=x_user_id,
                x_username=x_username,
                user_access_token=user_access_token,
                max_results=max_results,
            )
            return posts, False
        except XApiError:
            raise
        except Exception:
            return FALLBACK_POSTS, True
