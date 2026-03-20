"use client";

import { useEffect, useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import dynamic from "next/dynamic";

const Scene3D = dynamic(() => import("../components/Scene3D"), { ssr: false });

const STAGES = {
  IDLE: "idle",
  READY: "ready",
  SCANNING: "scanning",
  RESULT: "result",
  SCATTERED: "scattered",
};

const VERSION = "v1.4.2-sdk-mode";
const resolveApiBaseUrl = () => {
  if (process.env.NEXT_PUBLIC_API_BASE_URL) {
    return process.env.NEXT_PUBLIC_API_BASE_URL;
  }

  if (typeof window === "undefined") {
    return "http://127.0.0.1:8000";
  }

  const { protocol, hostname } = window.location;
  if (hostname === "localhost" || hostname === "127.0.0.1") {
    return `${protocol}//${hostname}:8000`;
  }

  if (hostname.startsWith("gdgoc-frontend-")) {
    return `${protocol}//${hostname.replace("gdgoc-frontend-", "gdgoc-backend-")}`;
  }

  return `${protocol}//${hostname}:8000`;
};

const API_BASE_URL = resolveApiBaseUrl();
const X_LOGIN_URL = `${API_BASE_URL}/api/auth/x/login?redirect=true`;

const fallbackResult = {
  news_items: [
    { headline: "（AIからの回答を待っています...）", source_url: "", source_id: "" },
    { headline: "（静寂を醸造中...）", source_url: "", source_id: "" },
    { headline: "（もう少しお待ちください...）", source_url: "", source_id: "" },
  ],
};
const MAX_NEWS_ITEMS = 10;

const initialAnalysisMeta = {
  fallbackUsed: false,
  summary: "",
  sourceCount: 0,
};

const normalizeNewsItems = (apiResult, fallbackItems = []) => {
  const rawItems = Array.isArray(apiResult?.news_items) ? apiResult.news_items : [];
  const normalizedItems = rawItems
    .map((item) => ({
      headline: typeof item?.headline === "string" ? item.headline.trim() : "",
      sourceId: typeof item?.source_id === "string" ? item.source_id.trim() : "",
      sourceUrl: typeof item?.source_url === "string" ? item.source_url.trim() : "",
    }))
    .filter((item) => item.headline);

  if (normalizedItems.length > 0) {
    return normalizedItems;
  }

  const fallbackHeadlines = Array.isArray(apiResult?.fictitious_news) ? apiResult.fictitious_news : [];
  const sourceIds = Array.isArray(apiResult?.source_ids) ? apiResult.source_ids : [];
  const derivedItems = fallbackHeadlines
    .map((headline, index) => {
      const sourceId = typeof sourceIds[index] === "string" ? sourceIds[index] : "";
      return {
        headline,
        sourceId,
        sourceUrl: sourceId ? `https://x.com/i/web/status/${sourceId}` : "",
      };
    })
    .filter((item) => typeof item.headline === "string" && item.headline.trim());

  return derivedItems.length > 0 ? derivedItems : fallbackItems;
};

export default function Page() {
  const [stage, setStage] = useState(STAGES.IDLE);
  const [result, setResult] = useState(fallbackResult);
  const [analysisMeta, setAnalysisMeta] = useState(initialAnalysisMeta);
  const [visibleNewsCount, setVisibleNewsCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [username, setUsername] = useState("");
  const [timelineMode, setTimelineMode] = useState("user");
  const [oauthLoggedIn, setOauthLoggedIn] = useState(false);
  const [oauthUsername, setOauthUsername] = useState("");
  const [sessionId, setSessionId] = useState("");
  const [userError, setUserError] = useState("");
  const [debugData, setDebugData] = useState({ beta: 0, acc: 0, error: "" });
  const [resultShownAt, setResultShownAt] = useState(0);
  const [scanStartedAt, setScanStartedAt] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const shakeTimeout = useRef(null);

  const normalizeUsername = (value) => value.trim().replace(/^@+/, "");
  const displayedNewsItems = result.news_items.slice(0, visibleNewsCount);

  const syncOauthSession = async ({ successMessage = "", errorMessage = "" } = {}) => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/x/session`, {
        method: "GET",
        credentials: "include",
      });
      if (!res.ok) {
        throw new Error(`OAuth session fetch failed: ${res.status}`);
      }

      const payload = await res.json();
      const loggedIn = Boolean(payload?.logged_in);
      const xUsername = typeof payload?.x_username === "string" ? payload.x_username : "";

      setOauthLoggedIn(loggedIn);
      setOauthUsername(loggedIn ? xUsername : "");

      if (loggedIn) {
        setTimelineMode("home");
        setUserError("");
        setDebugData((prev) => ({ ...prev, error: successMessage || "Xログイン済み" }));
        return;
      }

      if (errorMessage) {
        setUserError(errorMessage);
        setDebugData((prev) => ({ ...prev, error: errorMessage }));
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "oauth_session_error";
      setOauthLoggedIn(false);
      setOauthUsername("");
      if (errorMessage) {
        setUserError(errorMessage);
      }
      setDebugData((prev) => ({ ...prev, error: message }));
    }
  };

  const startSession = async () => {
    const res = await fetch(`${API_BASE_URL}/api/session/start`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ start_method: "manual" }),
    });
    if (!res.ok) {
      throw new Error(`Session start failed: ${res.status}`);
    }
    const data = await res.json();
    return data.session_id;
  };

  const parseApiErrorMessage = async (res) => {
    try {
      const payload = await res.json();
      const detail = payload?.detail;
      if (typeof detail === "string" && detail.trim()) return detail;
      if (Array.isArray(detail) && detail[0]?.msg) return detail[0].msg;
    } catch (_) {
    }
    return `通信エラー (${res.status}) が発生しました。`;
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const oauth = params.get("oauth");
    const message = params.get("message") || "";
    const xUsername = params.get("x_username") || "";

    if (oauth) {
      window.history.replaceState({}, "", "/");
    }

    if (oauth === "success") {
      syncOauthSession({ successMessage: xUsername ? `Xログイン済み: @${xUsername}` : "Xログイン済み" });
      return;
    }

    syncOauthSession({ errorMessage: oauth === "error" ? message : "" });
  }, []);

  useEffect(() => {
    if (loading || result.news_items.length === 0) {
      setVisibleNewsCount(0);
      return;
    }

    if (stage === STAGES.SCATTERED) {
      setVisibleNewsCount(result.news_items.length);
      return;
    }

    if (stage !== STAGES.RESULT) {
      setVisibleNewsCount(0);
      return;
    }

    setVisibleNewsCount(1);
    if (result.news_items.length === 1) {
      return;
    }

    let nextCount = 1;
    const timer = setInterval(() => {
      nextCount += 1;
      setVisibleNewsCount(nextCount);
      if (nextCount >= result.news_items.length) {
        clearInterval(timer);
      }
    }, 220);

    return () => clearInterval(timer);
  }, [loading, result.news_items, stage]);

  const generateFictitiousNews = async () => {
    setLoading(true);
    setResult(fallbackResult);
    setAnalysisMeta(initialAnalysisMeta);
    setUserError("");

    try {
      const normalizedUsername = normalizeUsername(username);
      if (timelineMode === "user" && !normalizedUsername) {
        throw new Error("@username を入力してください。");
      }
      if (timelineMode === "home" && !oauthLoggedIn) {
        throw new Error("ホームタイムラインにはXログインが必要です。");
      }

      const activeSessionId = sessionId || (await startSession());
      if (!sessionId) {
        setSessionId(activeSessionId);
      }

      const requestBody = {
        session_id: activeSessionId,
        timeline_mode: timelineMode,
        max_results: 30,
      };
      if (timelineMode === "user") {
        requestBody.x_username = normalizedUsername;
      }
      const endRes = await fetch(`${API_BASE_URL}/api/session/end`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
      });

      if (!endRes.ok) {
        const detail = await parseApiErrorMessage(endRes);
        throw new Error(detail);
      }

      const payload = await endRes.json();
      const apiResult = payload?.result || {};
      const summary =
        typeof apiResult.summary === "string" && apiResult.summary.trim()
          ? apiResult.summary
          : "分析が完了しました";
      const sourceIds = Array.isArray(apiResult.source_ids) ? apiResult.source_ids : [];
      const fallbackUsed = Boolean(apiResult.fallback_used);
      const newsItems = normalizeNewsItems(apiResult, fallbackResult.news_items);

      setAnalysisMeta({
        fallbackUsed,
        summary,
        sourceCount: sourceIds.length,
      });

      setResult({
        news_items:
          newsItems.length > 0
            ? newsItems.slice(0, MAX_NEWS_ITEMS)
            : [
                { headline: summary, sourceId: "", sourceUrl: "" },
                { headline: "（ニュース生成が空だったため要約を表示しています）", sourceId: "", sourceUrl: "" },
                { headline: "（再試行すると改善する場合があります）", sourceId: "", sourceUrl: "" },
              ],
      });
      setDebugData((p) => ({ ...p, error: "Success: backend analysis completed" }));
    } catch (e) {
      console.error(e);
      const message = e instanceof Error ? e.message : "分析中にエラーが発生しました。";
      setUserError(message);
      setDebugData((p) => ({ ...p, error: message }));
      setAnalysisMeta({
        fallbackUsed: true,
        summary: "バックエンド処理に失敗したため固定文を表示しています。",
        sourceCount: 0,
      });
      setResult({
        news_items: [
          {
            headline: "締切の定義が『来世でも可』に変更(Fallback)",
            sourceId: "1900000000000000004",
            sourceUrl: "https://x.com/i/web/status/1900000000000000004",
          },
          {
            headline: "電車の遅延理由は『沿線でのリスの誕生会』(Fallback)",
            sourceId: "1900000000000000005",
            sourceUrl: "https://x.com/i/web/status/1900000000000000005",
          },
          {
            headline: "月曜日の廃止が決定。新暦を導入。(Fallback)",
            sourceId: "1900000000000000002",
            sourceUrl: "https://x.com/i/web/status/1900000000000000002",
          },
          {
            headline: "会議の議題が『昼寝の最適角度』に変更(Fallback)",
            sourceId: "1900000000000000001",
            sourceUrl: "https://x.com/i/web/status/1900000000000000001",
          },
          {
            headline: "返信待ちはすべて『熟成期間』と呼称変更(Fallback)",
            sourceId: "1900000000000000004",
            sourceUrl: "https://x.com/i/web/status/1900000000000000004",
          },
          {
            headline: "タスク管理ツールに『今日は無理です』ボタン実装(Fallback)",
            sourceId: "1900000000000000002",
            sourceUrl: "https://x.com/i/web/status/1900000000000000002",
          },
          {
            headline: "遅延証明書の代わりに『リス祝賀会参加証』を配布(Fallback)",
            sourceId: "1900000000000000005",
            sourceUrl: "https://x.com/i/web/status/1900000000000000005",
          },
          {
            headline: "月曜朝は全国一斉に『布団会議』を開催(Fallback)",
            sourceId: "1900000000000000002",
            sourceUrl: "https://x.com/i/web/status/1900000000000000002",
          },
          {
            headline: "締切延長申請、理由欄に『徳を積んでいたため』追加(Fallback)",
            sourceId: "1900000000000000004",
            sourceUrl: "https://x.com/i/web/status/1900000000000000004",
          },
          {
            headline: "遠くへ行きたい人向けに『脳内温泉特急』が臨時運行(Fallback)",
            sourceId: "1900000000000000001",
            sourceUrl: "https://x.com/i/web/status/1900000000000000001",
          },
        ],
      });
    } finally {
      setLoading(false);
      setResultShownAt(Date.now());
    }
  };

  const handleOauthLogout = async () => {
    try {
      await fetch(`${API_BASE_URL}/api/auth/x/logout`, {
        method: "POST",
        credentials: "include",
      });
    } catch (_) {
    } finally {
      setOauthLoggedIn(false);
      setOauthUsername("");
      setTimelineMode("user");
      setUserError("");
      setDebugData((prev) => ({ ...prev, error: "Xログアウト済み" }));
    }
  };

  const startExperience = async () => {
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      try {
        await DeviceOrientationEvent.requestPermission();
        await DeviceMotionEvent.requestPermission();
      } catch (e) {
      }
    }
    const normalizedUsername = normalizeUsername(username);
    if (timelineMode === "user" && !normalizedUsername) {
      setUserError("@username を入力してください。");
      setDebugData((prev) => ({ ...prev, error: "@username を入力してください" }));
      return;
    }
    if (timelineMode === "home" && !oauthLoggedIn) {
      setUserError("ホームタイムラインにはXログインが必要です。");
      setDebugData((prev) => ({ ...prev, error: "Xログインが必要です" }));
      return;
    }
    try {
      const newSessionId = await startSession();
      setSessionId(newSessionId);
      setUserError("");
      setDebugData((prev) => ({ ...prev, error: "" }));
      setStage(STAGES.READY);
    } catch (e) {
      setUserError("セッション開始に失敗しました。時間をおいて再試行してください。");
      const message = e instanceof Error ? e.message : "session_start_error";
      setDebugData((prev) => ({ ...prev, error: message }));
    }
  };

  useEffect(() => {
    let interval;
    if (stage === STAGES.SCANNING) {
      interval = setInterval(() => setElapsed(Math.floor((Date.now() - scanStartedAt) / 1000)), 1000);
    } else setElapsed(0);
    return () => clearInterval(interval);
  }, [stage, scanStartedAt]);

  useEffect(() => {
    const handleOrientation = (e) => {
      const b = Math.round(e.beta || 0);
      setDebugData(prev => ({ ...prev, beta: b }));
      if (Math.abs(b) > 150 && stage === STAGES.READY) { setStage(STAGES.SCANNING); setScanStartedAt(Date.now()); }
      if (Math.abs(b) < 30 && stage === STAGES.SCANNING) { setStage(STAGES.RESULT); generateFictitiousNews(); }
    };
    window.addEventListener("deviceorientation", handleOrientation);
    return () => window.removeEventListener("deviceorientation", handleOrientation);
  }, [stage]);

  useEffect(() => {
    const handleMotion = (e) => {
      const a = e.accelerationIncludingGravity;
      if (!a || !a.x) return;
      const totalAcc = Math.abs(a.x) + Math.abs(a.y) + Math.abs(a.z);
      setDebugData(prev => ({ ...prev, acc: Math.round(totalAcc) }));
      if (stage === STAGES.RESULT && !loading && Date.now() - resultShownAt > 1500 && totalAcc > 30) triggerScatter();
    };
    window.addEventListener("devicemotion", handleMotion);
    return () => window.removeEventListener("devicemotion", handleMotion);
  }, [stage, resultShownAt, loading]);

  const triggerScatter = () => {
    if (!shakeTimeout.current) {
      setStage(STAGES.SCATTERED);
      shakeTimeout.current = setTimeout(() => { setStage(STAGES.IDLE); shakeTimeout.current = null; }, 4000);
    }
  };

  const manualNext = () => {
    if (stage === STAGES.IDLE) return;
    if (stage === STAGES.RESULT) triggerScatter();
    else setStage(prev => {
      if (prev === STAGES.READY) { setScanStartedAt(Date.now()); return STAGES.SCANNING; }
      if (prev === STAGES.SCANNING) { generateFictitiousNews(); return STAGES.RESULT; }
      return prev;
    });
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden font-display flex flex-col bg-[#f8f6f6] text-slate-900">
      {(stage === STAGES.SCANNING || stage === STAGES.RESULT || stage === STAGES.SCATTERED) && (
        <div className="fixed inset-0 z-0 pointer-events-none">
          <Scene3D data={{ count: Math.max(visibleNewsCount, displayedNewsItems.length), score: 0.73 }} isFleeing={stage === STAGES.SCATTERED} shakeIntensity={debugData.acc} />
        </div>
      )}

      <div className="relative z-10 flex-1 flex flex-col">
        <div onClick={manualNext} className="fixed top-0 right-0 size-32 z-[100] cursor-pointer opacity-0 pointer-events-auto" />

        <AnimatePresence mode="wait">
          {stage === STAGES.IDLE && (
            <motion.div key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex-1 flex flex-col items-center justify-center p-6 text-center pointer-events-auto">
              <div className="text-primary mb-8"><span className="material-symbols-outlined text-8xl animate-pulse">coffee</span></div>
              <h1 className="text-4xl font-bold mb-4">珈琲を淹れましょう</h1>
              <p className="text-slate-500 max-w-xs mb-4">AIがタイムラインを平和な虚構へと書き換えます。</p>
              <div className="w-full max-w-sm mb-4">
                <p className="text-left text-sm font-semibold mb-2">取得モード</p>
                <div className="grid grid-cols-2 gap-2 rounded-xl bg-white/80 border border-slate-300 p-2">
                  <button
                    type="button"
                    onClick={() => setTimelineMode("user")}
                    className={`rounded-lg px-3 py-2 text-sm font-semibold ${timelineMode === "user" ? "bg-primary text-white" : "bg-transparent text-slate-700"}`}
                  >
                    公開ポスト
                  </button>
                  <button
                    type="button"
                    onClick={() => setTimelineMode("home")}
                    className={`rounded-lg px-3 py-2 text-sm font-semibold ${timelineMode === "home" ? "bg-primary text-white" : "bg-transparent text-slate-700"}`}
                  >
                    ホーム
                  </button>
                </div>
              </div>

              {timelineMode === "user" && (
                <div className="w-full max-w-sm mb-6">
                  <label className="block text-left text-sm font-semibold mb-2" htmlFor="x-username">X username</label>
                  <input
                    id="x-username"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="@yourname"
                    className="w-full rounded-xl border border-slate-300 bg-white/90 px-4 py-3 outline-none focus:border-primary"
                  />
                </div>
              )}

              {timelineMode === "home" && (
                <div className="w-full max-w-sm mb-6 flex flex-col gap-3">
                  <a
                    href={X_LOGIN_URL}
                    onClick={() => setUserError("")}
                    className="relative z-20 block w-full rounded-xl bg-slate-900 px-6 py-3 text-center font-bold text-white pointer-events-auto"
                  >
                    Xでログイン
                  </a>
                  <p className="text-sm text-slate-600">
                    {oauthLoggedIn ? `ログイン済み: @${oauthUsername || "unknown"}` : "未ログイン"}
                  </p>
                  {oauthLoggedIn && (
                    <button
                      type="button"
                      onClick={handleOauthLogout}
                      className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
                    >
                      ログアウト
                    </button>
                  )}
                </div>
              )}

              <button type="button" onClick={startExperience} className="px-12 py-4 bg-primary text-white rounded-full font-bold shadow-xl">開始する</button>
              {userError && <p className="mt-4 text-sm text-red-600 font-semibold">{userError}</p>}
              <div className="mt-10 text-[10px] opacity-20">{VERSION}</div>
            </motion.div>
          )}

          {stage === STAGES.READY && (
            <motion.div key="ready" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex-1 flex flex-col items-center justify-center p-6 text-center">
              <div className="text-primary mb-8"><motion.span animate={{ rotateY: 180 }} transition={{ duration: 2, repeat: Infinity }} className="material-symbols-outlined text-9xl">smartphone</motion.span></div>
              <h1 className="text-2xl font-bold mb-4">準備完了</h1>
              <p className="text-slate-600 font-medium">スマホを裏返して置いてください。</p>
            </motion.div>
          )}

          {stage === STAGES.SCANNING && (
            <motion.div key="scanning" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex-1 flex flex-col items-center justify-center p-6 text-center">
              <div className="text-7xl font-mono font-extralight text-slate-800 mb-8 tracking-wider">{Math.floor(elapsed/60).toString().padStart(2,"0")}:{(elapsed%60).toString().padStart(2,"0")}</div>
              <h2 className="text-xl font-bold text-primary tracking-[0.3em] animate-pulse uppercase">BREWING SILENCE</h2>
            </motion.div>
          )}

          {(stage === STAGES.RESULT || stage === STAGES.SCATTERED) && (
            <motion.div key="result" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex-1 flex flex-col">
              <main className="flex-1 flex flex-col items-center p-6 relative">
                <div className="text-center my-10 min-h-[120px] flex flex-col justify-center">
                  {loading ? (
                    <div className="flex flex-col items-center gap-4">
                      <div className="size-12 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
                      <p className="text-primary font-bold animate-pulse">AIが虚構を紡いでいます...</p>
                    </div>
                  ) : (
                    <>
                      <h1 className="text-4xl font-bold text-slate-800 mb-2">AIが現実を浄化しました</h1>
                      {userError && <p className="mt-3 text-sm text-red-600 font-semibold">{userError}</p>}
                      {!userError && analysisMeta.summary && (
                        <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-slate-600">
                          {analysisMeta.summary}
                        </p>
                      )}
                      {!userError && (
                        <p
                          className={`mx-auto mt-4 inline-flex rounded-full px-4 py-2 text-xs font-semibold ${
                            analysisMeta.fallbackUsed
                              ? "bg-amber-100 text-amber-900"
                              : "bg-emerald-100 text-emerald-900"
                          }`}
                        >
                          {analysisMeta.fallbackUsed
                            ? "固定のフォールバック文を表示しています"
                            : `${analysisMeta.sourceCount}件の収集結果から生成しました`}
                        </p>
                      )}
                      {!loading && displayedNewsItems.length < result.news_items.length && (
                        <p className="mt-3 text-xs font-semibold tracking-[0.2em] text-primary/70 uppercase">
                          distilling fiction {displayedNewsItems.length}/{result.news_items.length}
                        </p>
                      )}
                      {stage === STAGES.RESULT && <p onClick={triggerScatter} className="text-primary font-bold animate-bounce mt-4 cursor-pointer pointer-events-auto">振って、この嘘も消し去りましょう</p>}
                    </>
                  )}
                </div>

                {!loading && (
                  <div className="w-full max-w-5xl flex flex-wrap justify-center gap-6 py-10 pointer-events-auto overflow-visible">
                    {displayedNewsItems.map((item, i) => (
                      <motion.div
                        key={i} onClick={triggerScatter} 
                        className="glass-card p-6 rounded-2xl flex flex-col gap-4 min-h-[220px] w-full md:w-[30%] relative cursor-pointer bg-white/80 shadow-sm border border-white"
                        initial={{ y: 24, opacity: 0, scale: 0.96 }}
                        animate={stage === STAGES.SCATTERED ? { y: -2000, x: (i - 1) * 1000, rotate: (Math.random() - 0.5) * 1440, opacity: 0, scale: 0 } : { y: 0, opacity: 1, x: 0, rotate: 0, scale: 1 }}
                        transition={{ duration: stage === STAGES.SCATTERED ? 2.5 : 0.45, ease: [0.4, 0, 0.2, 1], delay: stage === STAGES.SCATTERED ? i * 0.1 : 0 }}
                      >
                        <p className="text-lg font-bold leading-relaxed text-slate-800 text-center flex-1 flex items-center pointer-events-none">{item.headline}</p>
                        <div className="mt-auto space-y-3 pt-4 border-t border-black/5">
                          {item.sourceUrl && (
                            <a
                              href={item.sourceUrl}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(event) => event.stopPropagation()}
                              className="inline-flex items-center justify-center rounded-full border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-slate-900 hover:text-slate-900"
                            >
                              元のXを見る
                            </a>
                          )}
                          <div className="flex justify-between items-center text-[10px] pointer-events-none">
                          <span className="font-bold text-primary tracking-widest uppercase">Breaking News</span>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                )}
              </main>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="fixed bottom-2 left-2 text-[10px] opacity-40 z-[100] font-mono pointer-events-none text-slate-400">
        B:{debugData.beta} A:{debugData.acc} ERR:{debugData.error}
      </div>
    </div>
  );
}
