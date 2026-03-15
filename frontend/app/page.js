"use client";

import { useEffect, useMemo, useRef, useState } from "react";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "http://127.0.0.1:8000";

const fallbackResult = {
  count: 3,
  score: 0.73,
  summary: "Fallback demo result: detected hostile and anxiety-heavy posts. (This is offline/fallback data).",
  source_ids: ["1900000000000000001", "1900000000000000002", "1900000000000000004"],
  fallback_used: true,
  language_breakdown: { ja: 2, en: 2, other: 0 },
};

function isFaceDown(beta, gamma) {
  return Math.abs(beta) > 140 && Math.abs(gamma) < 45;
}

// Utility to format elapsed time as M:SS
function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export default function Page() {
  const [session, setSession] = useState(null);
  const [result, setResult] = useState(null);
  const [status, setStatus] = useState("idle"); // idle, starting, active, ending, done
  const [showLinks, setShowLinks] = useState(false);
  const [error, setError] = useState("");
  const orientationRef = useRef({ beta: 0, gamma: 0, faceDown: false });

  // For visual timer update
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  useEffect(() => {
    let interval;
    if (status === "active") {
      interval = setInterval(() => setNow(Date.now()), 1000);
    }
    return () => clearInterval(interval);
  }, [status]);

  const elapsed = useMemo(() => {
    if (!session?.startedAt) return 0;
    return Math.max(0, Math.floor((now - session.startedAt) / 1000));
  }, [session, now]);

  async function startSession(startMethod) {
    setStatus("starting");
    setError("");
    setResult(null);
    setShowLinks(false);
    try {
      const res = await fetch(`${API_BASE}/api/session/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ start_method: startMethod }),
      });
      if (!res.ok) throw new Error("API error");
      const data = await res.json();
      setSession({ id: data.session_id, startedAt: Date.now(), startMethod });
      setNow(Date.now());
      setStatus("active");
    } catch {
      setSession({ id: `local-${Date.now()}`, startedAt: Date.now(), startMethod });
      setNow(Date.now());
      setStatus("active");
      setError("API connection failed. Running in fallback mode.");
    }
  }

  async function endSession() {
    if (!session?.id) return;
    setStatus("ending");
    try {
      const res = await fetch(`${API_BASE}/api/session/end`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: session.id }),
      });
      if (!res.ok) throw new Error("API error");
      const data = await res.json();
      setResult(data.result);
      setStatus("done");
    } catch {
      setResult(fallbackResult);
      setStatus("done");
      setError("API connection failed. Fallback data displayed.");
    }
  }

  async function saveResult() {
    if (!session?.id || !result) return;
    try {
      const res = await fetch(`${API_BASE}/api/session/save`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: session.id, result }),
      });
      if (!res.ok) throw new Error("Save error");
      const data = await res.json();
      alert(`履歴を保存しました (Saved rows: ${data.saved_rows})`);
    } catch {
      alert("保存に失敗しました。");
    }
  }

  function resetSession() {
    setStatus("idle");
    setSession(null);
    setResult(null);
    setError("");
  }

  useEffect(() => {
    function onOrientation(e) {
      const beta = e.beta ?? 0;
      const gamma = e.gamma ?? 0;
      const faceDown = isFaceDown(beta, gamma);
      const prev = orientationRef.current.faceDown;
      orientationRef.current = { beta, gamma, faceDown };

      if (status === "idle" && faceDown && !prev) {
        startSession("flip");
      }
      if (status === "active" && !faceDown && prev) {
        endSession();
      }
    }

    window.addEventListener("deviceorientation", onOrientation);
    return () => window.removeEventListener("deviceorientation", onOrientation);
  }, [status, session]);

  // Render logic based on status
  return (
    <main className="page-container">
      <div className={`card ${status === "active" || status === "starting" ? "active" : ""}`}>
        
        {/* IDLE STATE */}
        {status === "idle" && (
          <div className="idle-state">
            <h1>Quiet Brew Shield</h1>
            <p className="subtitle">スマホを伏せて、4分間のコーヒータイムを。</p>
            
            <div className="actions">
              <button 
                className="btn" 
                onClick={() => startSession("manual")}
              >
                シールドを開始する
              </button>
              <p className="meta-info">
                または、端末を裏返して開始します。
              </p>
            </div>
          </div>
        )}

        {/* ACTIVE / STARTING / ENDING STATE */}
        {(status === "active" || status === "starting" || status === "ending") && (
          <div className="active-container">
            <div className="brewing-animation"></div>
            <h2 style={{ marginBottom: "8px", fontWeight: "600" }}>
              {status === "ending" ? "解析中..." : "SNSの喧騒から避難中"}
            </h2>
            <p className="text-secondary" style={{ marginBottom: "32px" }}>
              Brewing silence...
            </p>
            <div className="elapsed-time">{formatTime(elapsed)}</div>
            
            <div className="actions" style={{ marginTop: "40px" }}>
              <button 
                className="btn btn-outline" 
                style={{ borderColor: "rgba(255,255,255,0.3)", color: "white" }}
                onClick={endSession} 
                disabled={status !== "active"}
              >
                シールドを終了する
              </button>
              <p className="meta-info text-secondary" style={{ marginTop: "16px", color: "rgba(255,255,255,0.6)" }}>
                または、端末を表に戻して終了します。
              </p>
            </div>
          </div>
        )}

        {/* DONE STATE */}
        {status === "done" && result && (
          <div className="results-container">
            <h2 style={{ fontSize: "1.5rem", marginBottom: "24px", textAlign: "center" }}>
              コーヒータイムの結果
            </h2>
            
            {error && <div className="error-message">{error}</div>}

            <div className="score-grid">
              <div className="score-card">
                <div className="score-value">{result.count}</div>
                <div className="score-label">防いだちくちく投稿</div>
              </div>
              <div className="score-card">
                <div className="score-value">{Math.round(result.score * 100)}<span style={{ fontSize: "1.2rem" }}>%</span></div>
                <div className="score-label">ちくちく指数</div>
              </div>
            </div>

            <div className="summary-card">
              <h3>タイムラインの要約</h3>
              <p className="summary-text">{result.summary}</p>
            </div>

            <div className="actions">
              <button className="btn" onClick={saveResult}>
                この履歴を保存する
              </button>
              <button className="btn btn-outline" onClick={resetSession}>
                ホームに戻る
              </button>
            </div>

            <div className="source-links">
              <button 
                className="btn btn-text" 
                onClick={() => setShowLinks((v) => !v)}
              >
                {showLinks ? "ソースリンクを隠す" : "ソースリンクを確認する"}
              </button>
              
              {showLinks && (
                <ul className="source-list">
                  {result.source_ids.map((id) => (
                    <li key={id}>
                      <a 
                        className="source-link" 
                        href={`https://x.com/i/web/status/${id}`} 
                        target="_blank" 
                        rel="noreferrer"
                      >
                        𝕏 Post ID: {id}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            
            <div className="meta-info" style={{ marginTop: "16px" }}>
              Session Time: {formatTime(elapsed)} | 
              Language: JA {result.language_breakdown?.ja ?? 0}, EN {result.language_breakdown?.en ?? 0}
            </div>
          </div>
        )}

      </div>
    </main>
  );
}
