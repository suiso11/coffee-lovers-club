from __future__ import annotations

import json
from typing import Any

from app.fallback_data import FALLBACK_RESULT

_DEFAULT_FLASH_MODEL = "models/gemini-flash-latest"
_DEFAULT_PRO_MODEL = "models/gemini-pro-latest"
_TARGET_NEWS_COUNT = 10
_LEGACY_MODEL_ALIASES = {
    "gemini-1.5-flash": _DEFAULT_FLASH_MODEL,
    "gemini-1.5-pro": _DEFAULT_PRO_MODEL,
}


class GeminiClient:
    def __init__(
        self,
        api_key: str | None,
        flash_model: str,
        pro_model: str,
        use_real_apis: bool,
    ) -> None:
        self.api_key = api_key
        self.flash_model = self._normalize_model_name(flash_model, default=_DEFAULT_FLASH_MODEL)
        self.pro_model = self._normalize_model_name(pro_model, default=_DEFAULT_PRO_MODEL)
        self.use_real_apis = use_real_apis

    async def evaluate_posts(self, posts: list[dict]) -> dict[str, Any]:
        if not self.use_real_apis:
            raise RuntimeError("Real API disabled")
        if not self.api_key:
            raise RuntimeError("Google API Key is missing")

        import google.generativeai as genai

        genai.configure(api_key=self.api_key)
        model = genai.GenerativeModel(self.flash_model)
        
        prompt = self._build_prompt(posts)
        
        # Google AI Studio SDK (GenerativeAI) の呼び出し
        response = model.generate_content(
            prompt,
            generation_config=genai.types.GenerationConfig(
                temperature=0.2,
                response_mime_type="application/json",
            ),
        )
        
        if not response.text:
            raise RuntimeError("Gemini returned empty content")
            
        parsed = self._parse_json_response(response.text.strip())

        source_ids = [str(x) for x in parsed.get("source_ids", [])]
        news_items = self._normalize_news_items(parsed, source_ids)
        fictitious_news = [item["headline"] for item in news_items]
        return {
            "count": int(parsed.get("count", 0)),
            "score": float(parsed.get("score", 0.0)),
            "summary": str(parsed.get("summary", "")),
            "source_ids": source_ids,
            "emotions": [str(x) for x in parsed.get("emotions", [])][:5],
            "fictitious_news": fictitious_news[:_TARGET_NEWS_COUNT],
            "news_items": news_items[:_TARGET_NEWS_COUNT],
        }

    def _build_prompt(self, posts: list[dict]) -> str:
        payload = {
            "task": "タイムラインの殺伐とした空気を、平和でシュールな『虚構ニュース』に変換せよ。",
            "guidelines": [
                "1. 虚構新聞（Kyoko Shimbun）のような、一見もっともらしいが完全に嘘で、かつ平和なニュースタイトルを10個生成すること。",
                "2. 各タイトルは、入力されたポストのネガティブな要素（締切、遅延、怒り、疲れ）を直接のテーマにすること。",
                "3. 解決策がシュールで優しいこと（例：遅延の原因がリスの誕生会、締切の単位が光年になる等）。",
                "4. 文体はニュース見出しとして適切で、簡潔かつキャッチーにすること。",
                "5. 現実の個人や団体を攻撃せず、読んだ人が『そんなわけないだろ（笑）』と脱力する内容にすること。",
                "6. JSON形式のみを返し、余計な説明は一切不要。"
            ],
            "output_schema": {
                "count": "int (分析した投稿数)",
                "score": "float (0.0〜1.0、高いほど殺伐としている)",
                "summary": "string (現実のタイムラインの簡潔な要約)",
                "source_ids": ["string (元になったポストのID)"],
                "news_items": [
                    {
                        "headline": "string (生成した虚構ニュースのタイトル)",
                        "source_id": "string (このニュースの元ネタにしたポストID)"
                    }
                ]
            },
            "posts": posts,
        }
        return json.dumps(payload, ensure_ascii=False)

    def _normalize_model_name(self, value: str | None, default: str) -> str:
        candidate = (value or "").strip()
        if not candidate:
            return default

        candidate = _LEGACY_MODEL_ALIASES.get(candidate, candidate)
        if candidate.startswith("models/"):
            return candidate
        return f"models/{candidate}"

    def _parse_json_response(self, text: str) -> dict[str, Any]:
        try:
            return json.loads(text)
        except json.JSONDecodeError:
            if "```" not in text:
                raise
            stripped = text.strip()
            stripped = stripped.removeprefix("```json").removeprefix("```").removesuffix("```").strip()
            return json.loads(stripped)

    def _normalize_news_items(self, parsed: dict[str, Any], source_ids: list[str]) -> list[dict[str, str]]:
        raw_items = parsed.get("news_items") or []
        normalized_items: list[dict[str, str]] = []
        valid_source_ids = {str(source_id) for source_id in source_ids}

        for raw_item in raw_items:
            if not isinstance(raw_item, dict):
                continue
            headline = str(raw_item.get("headline", "")).strip()
            source_id = str(raw_item.get("source_id", "")).strip()
            if not headline or not source_id:
                continue
            if valid_source_ids and source_id not in valid_source_ids:
                continue
            normalized_items.append(
                {
                    "headline": headline,
                    "source_id": source_id,
                    "source_url": f"https://x.com/i/web/status/{source_id}",
                }
            )

        if normalized_items:
            return normalized_items

        fallback_headlines = [str(item) for item in (parsed.get("fictitious_news") or []) if str(item).strip()]
        paired_items: list[dict[str, str]] = []
        for index, headline in enumerate(fallback_headlines[:_TARGET_NEWS_COUNT]):
            if not source_ids:
                break
            source_id = source_ids[min(index, len(source_ids) - 1)]
            paired_items.append(
                {
                    "headline": headline,
                    "source_id": source_id,
                    "source_url": f"https://x.com/i/web/status/{source_id}",
                }
            )
        return paired_items

    async def evaluate_or_fallback(self, posts: list[dict]) -> tuple[dict[str, Any], bool]:
        if not self.use_real_apis:
            print("Gemini: USE_REAL_APIS is false, using fallback.")
            return FALLBACK_RESULT.copy(), True
        try:
            print(f"Gemini: Calling real API with {len(posts)} posts...")
            result = await self.evaluate_posts(posts)
            print("Gemini: Successfully generated fictitious news.")
            return result, False
        except Exception as e:
            print(f"Gemini API Error: {type(e).__name__}: {e}")
            return FALLBACK_RESULT.copy(), True
