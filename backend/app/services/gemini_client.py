from __future__ import annotations

import json
from typing import Any

from app.fallback_data import FALLBACK_RESULT


class GeminiClient:
    def __init__(
        self,
        project_id: str | None,
        location: str,
        flash_model: str,
        pro_model: str,
        use_real_apis: bool,
    ) -> None:
        self.project_id = project_id
        self.location = location
        self.flash_model = flash_model
        self.pro_model = pro_model
        self.use_real_apis = use_real_apis

    async def evaluate_posts(self, posts: list[dict]) -> dict[str, Any]:
        if not self.use_real_apis:
            raise RuntimeError("Real API disabled")
        if not self.project_id:
            raise RuntimeError("Vertex project is missing")

        from vertexai import init
        from vertexai.generative_models import GenerationConfig, GenerativeModel

        init(project=self.project_id, location=self.location)
        model = GenerativeModel(self.flash_model)
        prompt = self._build_prompt(posts)
        response = model.generate_content(
            prompt,
            generation_config=GenerationConfig(
                temperature=0.2,
                response_mime_type="application/json",
            ),
        )
        parsed = self._parse_json_response((response.text or "").strip())

        emotions = parsed.get("emotions") or []
        fictitious_news = parsed.get("fictitious_news") or []
        return {
            "count": int(parsed["count"]),
            "score": float(parsed["score"]),
            "summary": str(parsed["summary"]),
            "source_ids": [str(x) for x in parsed["source_ids"]],
            "emotions": [str(x) for x in emotions][:5],
            "fictitious_news": [str(x) for x in fictitious_news][:3],
        }

    def _build_prompt(self, posts: list[dict]) -> str:
        payload = {
            "task": "Analyze X posts and generate surreal, peaceful 'Fake News' (Kyoko Shimbun style) to neutralize negative energy.",
            "instructions": [
                "Return JSON only.",
                "1. Score (0.0 to 1.0): 1.0 means highly stressful/hostile.",
                "2. fictitious_news (array of strings): Based on the negative posts, generate 3 surreal news headlines that are benign, peaceful, and plausible but clearly fictional.",
                "3. Each news should explain a stressful situation with a bizarrely kind or funny reason.",
                "4. Summary and source_ids stay as standard analysis.",
            ],
            "output_schema": {
                "count": "int",
                "score": "float",
                "summary": "string",
                "source_ids": ["string"],
                "emotions": ["string"],
                "fictitious_news": ["string"],
            },
            "posts": posts,
        }
        return json.dumps(payload, ensure_ascii=False)

    def _parse_json_response(self, text: str) -> dict[str, Any]:
        if not text:
            raise RuntimeError("Vertex returned empty content")
        try:
            return json.loads(text)
        except json.JSONDecodeError:
            if "```" not in text:
                raise
            stripped = text.strip()
            stripped = stripped.removeprefix("```json").removeprefix("```").removesuffix("```").strip()
            return json.loads(stripped)

    async def evaluate_or_fallback(self, posts: list[dict]) -> tuple[dict[str, Any], bool]:
        try:
            result = await self.evaluate_posts(posts)
            return result, False
        except Exception:
            return FALLBACK_RESULT.copy(), True
