"use client";

import { useEffect, useMemo, useRef, useState } from "react";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "http://127.0.0.1:8000";

const fallbackResult = {
  count: 3,
  score: 0.73,
  summary: "Fallback demo result: detected hostile and anxiety-heavy posts. (This is offline/fallback data).",
  source_ids: ["1900000000000000001", "1900000000000000002", "1900000000000000004"],
  emotions: ["anxiety", "anger", "fatigue"],
  timeline_mode: "user",
  fallback_used: true,
  language_breakdown: { ja: 2, en: 2, other: 0 },
};

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function isFaceDown(beta, gamma) {
  return Math.abs(beta) > 140 && Math.abs(gamma) < 45;
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export default function Page() {
  const [session, setSession] = useState(null);
  const [result, setResult] = useState(null);
  const [status, setStatus] = useState("idle");
  const [showLinks, setShowLinks] = useState(false);
  const [activeSourceId, setActiveSourceId] = useState(null);
  const [sceneTilt, setSceneTilt] = useState({ x: -8, y: 10 });
  const [error, setError] = useState("");
  const [now, setNow] = useState(Date.now());
  const orientationRef = useRef({ beta: 0, gamma: 0, faceDown: false });

  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (status !== "active") return undefined;
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [status]);

  useEffect(() => {
    function onOrientation(event) {
      const beta = event.beta ?? 0;
      const gamma = event.gamma ?? 0;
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

  const elapsed = useMemo(() => {
    if (!session?.startedAt) return 0;
    return Math.max(0, Math.floor((now - session.startedAt) / 1000));
  }, [session, now]);

  const sourceExperience = useMemo(() => {
    if (!result?.source_ids?.length) return [];

    const total = result.source_ids.length;
    const emotionPool = result.emotions?.length ? result.emotions : ["signal"];

    return result.source_ids.map((id, index) => {
      const orderWeight = total === 1 ? 1 : 1 - index / (total - 1);
      const attention = clamp(Math.round(result.score * 65 + orderWeight * 35), 35, 99);
      const resonance = clamp(Math.round(48 + (emotionPool.length - 1) * 8 + index * 6), 35, 95);
      const recency = clamp(Math.round(orderWeight * 100), 10, 100);

      return {
        id,
        slot: index + 1,
        emotion: emotionPool[index % emotionPool.length],
        attention,
        resonance,
        recency,
        angle: total === 1 ? 0 : (360 / total) * index,
        depth: 180 + attention * 1.1,
        lift: (resonance - 55) * 0.9,
        delay: `${index * 120}ms`,
      };
    });
  }, [result]);

  const focusedSource =
    sourceExperience.find((source) => source.id === activeSourceId) ?? sourceExperience[0] ?? null;

  useEffect(() => {
    setActiveSourceId(sourceExperience[0]?.id ?? null);
  }, [sourceExperience]);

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
      alert(`Saved rows: ${data.saved_rows}`);
    } catch {
      alert("Failed to save the result.");
    }
  }

  function resetSession() {
    setStatus("idle");
    setSession(null);
    setResult(null);
    setError("");
    setShowLinks(false);
    setActiveSourceId(null);
    setSceneTilt({ x: -8, y: 10 });
  }

  function handleSceneMove(event) {
    const bounds = event.currentTarget.getBoundingClientRect();
    const relativeX = (event.clientX - bounds.left) / bounds.width - 0.5;
    const relativeY = (event.clientY - bounds.top) / bounds.height - 0.5;
    setSceneTilt({
      x: clamp(relativeY * -18, -14, 14),
      y: clamp(relativeX * 22, -16, 16),
    });
  }

  return (
    <main className="page-container">
      <div className={`card ${status === "active" || status === "starting" ? "active" : ""}`}>
        {status === "idle" && (
          <div className="idle-state">
            <h1>Quiet Brew Shield</h1>
            <p className="subtitle">X timeline to Vertex AI emotion analysis.</p>

            <div className="actions">
              <button className="btn" onClick={() => startSession("manual")}>
                Start Session
              </button>
              <p className="meta-info">Place the phone face down or start manually.</p>
            </div>
          </div>
        )}

        {(status === "active" || status === "starting" || status === "ending") && (
          <div className="active-container">
            <div className="brewing-animation"></div>
            <h2 style={{ marginBottom: "8px", fontWeight: "600" }}>
              {status === "ending" ? "Analyzing timeline..." : "Collecting X posts"}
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
                End Session
              </button>
              <p className="meta-info text-secondary" style={{ marginTop: "16px", color: "rgba(255,255,255,0.6)" }}>
                Ending the session runs X timeline retrieval and Vertex AI analysis.
              </p>
            </div>
          </div>
        )}

        {status === "done" && result && (
          <div className="results-container">
            <h2 style={{ fontSize: "1.5rem", marginBottom: "24px", textAlign: "center" }}>
              Analysis Result
            </h2>

            {error && <div className="error-message">{error}</div>}

            <div className="score-grid">
              <div className="score-card">
                <div className="score-value">{result.count}</div>
                <div className="score-label">Analyzed posts</div>
              </div>
              <div className="score-card">
                <div className="score-value">
                  {Math.round(result.score * 100)}
                  <span style={{ fontSize: "1.2rem" }}>%</span>
                </div>
                <div className="score-label">Stress score</div>
              </div>
            </div>

            <div className="summary-card">
              <h3>Neutral summary</h3>
              <p className="summary-text">{result.summary}</p>
              {!!result.emotions?.length && (
                <p className="summary-text" style={{ marginTop: "12px", fontSize: "0.95rem" }}>
                  Emotions: {result.emotions.join(", ")}
                </p>
              )}
            </div>

            <div className="actions">
              <button className="btn" onClick={saveResult}>
                Save Result
              </button>
              <button className="btn btn-outline" onClick={resetSession}>
                Reset
              </button>
            </div>

            <div className="source-links">
              <button className="btn btn-text" onClick={() => setShowLinks((value) => !value)}>
                {showLinks ? "Hide source posts" : "Show source posts"}
              </button>

              {showLinks && (
                <div className="source-experience">
                  <div className="source-intro">
                    <p className="source-intro-title">3D Link Orbit</p>
                    <p className="source-intro-copy">
                      Links are arranged in depth using attention, emotional intensity, and timeline proximity.
                    </p>
                  </div>

                  <div className="experience-scale">
                    <div className="scale-chip">
                      <span className="scale-chip-label">Attention</span>
                      <strong>{focusedSource?.attention ?? 0}</strong>
                    </div>
                    <div className="scale-chip">
                      <span className="scale-chip-label">Emotion</span>
                      <strong>{focusedSource?.resonance ?? 0}</strong>
                    </div>
                    <div className="scale-chip">
                      <span className="scale-chip-label">Proximity</span>
                      <strong>{focusedSource?.recency ?? 0}</strong>
                    </div>
                  </div>

                  <div
                    className="source-scene"
                    onMouseMove={handleSceneMove}
                    onMouseLeave={() => setSceneTilt({ x: -8, y: 10 })}
                  >
                    <div
                      className="source-cloud"
                      style={{ transform: `rotateX(${sceneTilt.x}deg) rotateY(${sceneTilt.y}deg)` }}
                    >
                      {sourceExperience.map((source) => (
                        <a
                          key={source.id}
                          className={`source-link-card ${source.id === focusedSource?.id ? "is-active" : ""}`}
                          href={`https://x.com/i/web/status/${source.id}`}
                          target="_blank"
                          rel="noreferrer"
                          onMouseEnter={() => setActiveSourceId(source.id)}
                          onFocus={() => setActiveSourceId(source.id)}
                          style={{
                            "--angle": `${source.angle}deg`,
                            "--depth": `${source.depth}px`,
                            "--lift": `${source.lift}px`,
                            "--delay": source.delay,
                          }}
                        >
                          <span className="source-link-index">Link {source.slot}</span>
                          <strong>{source.emotion}</strong>
                          <span className="source-link-meta">Post ID: {source.id}</span>
                        </a>
                      ))}
                    </div>
                  </div>

                  {focusedSource && (
                    <div className="source-detail-card">
                      <p className="source-detail-kicker">Focused Link</p>
                      <h3>Link {focusedSource.slot}</h3>
                      <p className="source-detail-copy">
                        Attention {focusedSource.attention} / Emotion {focusedSource.resonance} / Proximity{" "}
                        {focusedSource.recency}
                      </p>
                      <p className="source-detail-copy">
                        Emotion tag: {focusedSource.emotion}. Hover to compare depth, then open the source directly.
                      </p>
                    </div>
                  )}

                  <ul className="source-list source-list-fallback">
                    {sourceExperience.map((source) => (
                      <li key={source.id}>
                        <a className="source-link" href={`https://x.com/i/web/status/${source.id}`} target="_blank" rel="noreferrer">
                          Link {source.slot}: {source.id}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="meta-info" style={{ marginTop: "16px" }}>
              Session Time: {formatTime(elapsed)} | Timeline: {result.timeline_mode ?? "user"} | Language: JA{" "}
              {result.language_breakdown?.ja ?? 0}, EN {result.language_breakdown?.en ?? 0}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
