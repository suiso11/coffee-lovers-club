from __future__ import annotations

import re
from collections import Counter

from app.schemas import AnalysisResult, FictitiousNewsItem
from app.services.gemini_client import GeminiClient
from app.services.x_client import XClient


_JA_PATTERN = re.compile(r"[\u3040-\u30ff\u4e00-\u9faf]")


def detect_language(text: str, hint: str | None = None) -> str:
    if hint in {"ja", "en"}:
        return hint
    if _JA_PATTERN.search(text):
        return "ja"
    if re.search(r"[A-Za-z]", text):
        return "en"
    return "other"


class Analyzer:
    def __init__(self, x_client: XClient, gemini_client: GeminiClient) -> None:
        self.x_client = x_client
        self.gemini_client = gemini_client

    async def analyze(
        self,
        timeline_mode: str = "user",
        x_user_id: str | None = None,
        x_username: str | None = None,
        user_access_token: str | None = None,
        max_results: int = 20,
    ) -> AnalysisResult:
        posts, x_fallback = await self.x_client.fetch_or_fallback(
            timeline_mode=timeline_mode,
            x_user_id=x_user_id,
            x_username=x_username,
            user_access_token=user_access_token,
            max_results=max_results,
        )

        normalized = []
        counter = Counter()
        for post in posts:
            lang = detect_language(post.get("text", ""), post.get("lang"))
            counter[lang] += 1
            normalized.append({"id": str(post.get("id")), "text": post.get("text", ""), "lang": lang})

        llm_result, llm_fallback = await self.gemini_client.evaluate_or_fallback(normalized)

        return AnalysisResult(
            count=int(llm_result["count"]),
            score=float(llm_result["score"]),
            summary=str(llm_result["summary"]),
            source_ids=[str(x) for x in llm_result["source_ids"]],
            emotions=[str(x) for x in llm_result.get("emotions", [])],
            fictitious_news=[str(x) for x in llm_result.get("fictitious_news", [])],
            news_items=[
                FictitiousNewsItem(
                    headline=str(item["headline"]),
                    source_id=str(item["source_id"]),
                    source_url=str(item["source_url"]),
                )
                for item in llm_result.get("news_items", [])
            ],
            timeline_mode=timeline_mode,
            fallback_used=bool(x_fallback or llm_fallback),
            language_breakdown={
                "ja": counter.get("ja", 0),
                "en": counter.get("en", 0),
                "other": counter.get("other", 0),
            },
        )
