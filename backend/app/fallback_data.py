FALLBACK_POSTS = [
    {
        "id": "1900000000000000001",
        "text": "This deadline panic thread is exhausting everyone.",
        "lang": "en",
    },
    {
        "id": "1900000000000000002",
        "text": "その言い方はきつすぎる、見ていてしんどい。",
        "lang": "ja",
    },
    {
        "id": "1900000000000000003",
        "text": "People are posting fear without evidence again.",
        "lang": "en",
    },
    {
        "id": "1900000000000000004",
        "text": "攻撃的な引用が続いていて気分が落ちる。",
        "lang": "ja",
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
    "timeline_mode": "user",
}
