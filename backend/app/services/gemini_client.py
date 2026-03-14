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
        from vertexai.generative_models import GenerativeModel

        init(project=self.project_id, location=self.location)

        model = GenerativeModel(self.flash_model)

        prompt = {
            "task": "Evaluate social posts for mentally stressful tone and summarize neutrally.",
            "output_format": {
                "count": "int",
                "score": "float 0..1",
                "summary": "string",
                "source_ids": ["string"],
            },
            "notes": "Support Japanese and English posts.",
            "posts": posts,
        }

        response = model.generate_content(json.dumps(prompt, ensure_ascii=False))
        text = (response.text or "").strip()
        parsed = json.loads(text)

        return {
            "count": int(parsed["count"]),
            "score": float(parsed["score"]),
            "summary": str(parsed["summary"]),
            "source_ids": [str(x) for x in parsed["source_ids"]],
        }

    async def evaluate_or_fallback(self, posts: list[dict]) -> tuple[dict[str, Any], bool]:
        try:
            result = await self.evaluate_posts(posts)
            return result, False
        except Exception:
            return FALLBACK_RESULT.copy(), True
