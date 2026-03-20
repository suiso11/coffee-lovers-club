FALLBACK_POSTS = [
    {
        "id": "1900000000000000001",
        "text": "もう人間関係とか全部めんどくさい。どっか遠くに行きたいな。",
        "lang": "ja",
    },
    {
        "id": "1900000000000000002",
        "text": "月曜日から仕事なの、本当に人類のバグだと思う。一生布団の中にいたい。",
        "lang": "ja",
    },
    {
        "id": "1900000000000000003",
        "text": "Everyone is shouting at each other on my timeline. Can we just be quiet?",
        "lang": "en",
    },
    {
        "id": "1900000000000000004",
        "text": "締切が間に合わない...。もうだめだ、全てを投げ出したい気分。",
        "lang": "ja",
    },
    {
        "id": "1900000000000000005",
        "text": "The train is delayed again. Why does this always happen when I am in a hurry?",
        "lang": "en",
    },
]

FALLBACK_RESULT = {
    "count": 3,
    "score": 0.73,
    "summary": "Several posts include hostile tone and anxiety-amplifying framing.",
    "source_ids": ["1900000000000000001", "1900000000000000002", "1900000000000000004"],
    "emotions": ["anxiety", "anger", "fatigue"],
    "fictitious_news": [
        "締切の定義が「来世でも可」に変更。世界的な安堵広がる。",
        "電車の遅延理由は「沿線でのリスの誕生会」。乗客も拍手で祝福。",
        "月曜日の廃止が決定。日曜日の次が直接火曜日になる新暦を導入。"
    ],
    "news_items": [
        {
            "headline": "締切の定義が「来世でも可」に変更。世界的な安堵広がる。",
            "source_id": "1900000000000000004",
            "source_url": "https://x.com/i/web/status/1900000000000000004",
        },
        {
            "headline": "電車の遅延理由は「沿線でのリスの誕生会」。乗客も拍手で祝福。",
            "source_id": "1900000000000000005",
            "source_url": "https://x.com/i/web/status/1900000000000000005",
        },
        {
            "headline": "月曜日の廃止が決定。日曜日の次が直接火曜日になる新暦を導入。",
            "source_id": "1900000000000000002",
            "source_url": "https://x.com/i/web/status/1900000000000000002",
        },
    ],
    "timeline_mode": "user",
}
