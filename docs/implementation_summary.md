# 実装まとめ（MVP）

## 1. 参照仕様
- 単一の真実源: `docs/requirements_for_cli.md`
- 対応範囲: MVP（Xのみ / 可変セッション / 日英解析 / 手動開始フォールバック）

## 2. 実装方針（実施）
1. MVP優先でコア体験を先に実装
2. Frontend: Next.js（PWA最小構成）
3. Backend: Python FastAPI（Vertex AI SDK + X API v2アダプタ）
4. APIレスポンスを構造化JSONで統一
5. 障害時フォールバック（固定データ）を必須化
6. 最小保存 + 30日保持 + 自動削除を実装

## 3. ディレクトリ構成（実装後）
- `backend/` FastAPIアプリ
- `backend/app/services/` X/Gemini/分析ロジック
- `backend/app/storage/` SQLite保存/削除
- `backend/tests/` 受け入れ基準向け最低テスト
- `frontend/` Next.jsアプリ（PWA）
- `docs/` 要件・検証レポート

## 4. バックエンド実装
### API
- `POST /api/session/start`
  - `start_method: flip|manual`
  - `session_id`, `started_at` を返却
- `POST /api/session/end`
  - 可変セッション時間を計算して返却
  - 解析結果を返却
- `POST /api/session/save`
  - 明示保存時のみDBへ保存
- `GET /api/history`
  - 保存済み履歴を返却（期限切れは自動削除後）

### 構造化JSON
- 解析結果は最低限以下を返却
  - `count`
  - `score`
  - `summary`
  - `source_ids`

### 分析
- X API v2 でホームタイムライン取得（アダプタ）
- Gemini（Vertex AI SDK）で総合評価
- 日英判定を実施し言語内訳を返却

### フォールバック
- X API失敗時: 固定投稿へ切替
- LLM失敗時: 固定解析結果へ切替
- `fallback_used=true` を返却して可観測化

### データ保存
- 保存項目（最小）
  - `tweet_id`
  - `tikuchiku_score`
  - `neutral_summary`
  - `detected_at`
  - `session_id`
- 保存条件
  - ユーザーが保存操作したセッションのみ
- 保持/削除
  - 30日保持
  - 起動時・履歴取得時・保存時に自動削除

## 5. フロントエンド実装
- 裏返し検知で開始（`deviceorientation`）
- 手動開始ボタンを実装（誤検知フォールバック）
- 表返しで終了（デスクトップ向け手動終了も用意）
- 結果表示: `count / score / summary`
- 透明性要件: ソースリンクは初期非表示、操作時のみ表示
- PWA最小構成
  - `manifest.webmanifest`
  - `sw.js`（最小）

## 6. 受け入れ基準（AC-01〜AC-08）
- AC-01: 裏返し開始 + 手動開始フォールバック 対応
- AC-02: 表返し終了 + 結果遷移 対応
- AC-03: 件数/指数/要約の表示 対応
- AC-04: リンク初期非表示 + 任意表示 対応
- AC-05: 日英双方の判定処理 対応
- AC-06: 非保存デフォルト（明示保存のみ永続化）対応
- AC-07: 30日経過データ削除 対応
- AC-08: X/LLM障害時の固定データ継続 対応

## 7. 検証結果
- バックエンドテスト: `4 passed`
- APIスモーク:
  - `health_ok=True`
  - `duration_sec=1, count=3, score=0.73, fallback=True`
- フロントビルド: `npm run build` 成功

## 8. 暫定値（合理的な仮置き）
- 裏返し判定閾値: `abs(beta) > 140 && abs(gamma) < 45`
- セッション開始時刻保持: プロセス内メモリ
- デフォルト運用: `USE_REAL_APIS=false`（デモ継続性優先）
- Gemini Flash + Pro 併用方針は、MVPでは単一クライアント抽象で簡略実装

## 10. 虚構ニュース & 3D ビジュアライゼーション (最新アップデート)
今回、従来の「ちくちく分析」をさらに一歩進め、ユーザーの心の平穏を最大化するためのUXアップデートを実施。

### 虚構ニュースUX (Plausible Fictitious News)
- **コンセプト**: SNSのネガティブな毒素をAIが抽出し、平和でシュールな「嘘のニュース（虚構新聞スタイル）」に変換。
- **実例**: 「締切が来世になった」「電車の遅延理由はリスの誕生会」など。
- **目的**: 殺伐とした現実をユーモアで包み込み、Xを開く意欲を削ぐことで精神的な平穏を守る。

### 3D ビジュアライゼーション
- **NoiseObject**: 画面奥で蠢く赤いトゲトゲした球体。SNSのノイズを物理演算オブジェクトとして可視化。
- **浄化体験**: スマホを振る（Shake）ことで、手前のニュースカードと奥のノイズ球体が同時に画面外へ吹き飛ぶ爽快なアニメーションを実装。

### デザイン & センサー
- **ライトモード統一**: 珈琲の清潔感に合わせた「白基調（#f8f6f6）」のクリーンなデザイン。
- **カウントアップタイマー**: スマホを裏返している間の抽出時間を計測。
- **実機対策**: センサーがない環境や不安定なブラウザでも、タップやクリックで全フロー（スキャン〜浄化）を確認できるデバッグ機能を統合。

## 11. 主要ファイル (追加)
- `frontend/components/Scene3D.js` (3Dシーン管理)
- `frontend/components/NoiseObject.js` (ノイズオブジェクト物理演算)
- `frontend/app/page.js` (虚構ニュースロジック & 状態遷移)
