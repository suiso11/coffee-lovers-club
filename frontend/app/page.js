"use client";

import { useEffect, useMemo, useRef, useState } from "react";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "http://127.0.0.1:8000";

const fallbackResult = {
  count: 3,
  score: 0.73,
  summary: "Fallback demo result: detected hostile and anxiety-heavy posts.",
  source_ids: ["1900000000000000001", "1900000000000000002", "1900000000000000004"],
  fallback_used: true,
  language_breakdown: { ja: 2, en: 2, other: 0 },
};

function isFaceDown(beta, gamma) {
  return Math.abs(beta) > 140 && Math.abs(gamma) < 45;
}

export default function Page() {
  const [session, setSession] = useState(null);
  const [result, setResult] = useState(null);
  const [status, setStatus] = useState("idle");
  const [showLinks, setShowLinks] = useState(false);
  const [error, setError] = useState("");
  const orientationRef = useRef({ beta: 0, gamma: 0, faceDown: false });

  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  const elapsed = useMemo(() => {
    if (!session?.startedAt) return 0;
    return Math.max(0, Math.floor((Date.now() - session.startedAt) / 1000));
  }, [session]);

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
      const data = await res.json();
      setSession({ id: data.session_id, startedAt: Date.now(), startMethod });
      setStatus("active");
    } catch {
      setSession({ id: `local-${Date.now()}`, startedAt: Date.now(), startMethod });
      setStatus("active");
      setError("Start API failed. Running local demo mode.");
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
      const data = await res.json();
      setResult(data.result);
      setStatus("done");
    } catch {
      setResult(fallbackResult);
      setStatus("done");
      setError("End API failed. Fallback data was used.");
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
      const data = await res.json();
      alert(`Saved rows: ${data.saved_rows}`);
    } catch {
      alert("Save failed");
    }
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

  return (
    <main className="page">
      <section className="card">
        <h1>Quiet Brew Shield</h1>
        <p>Flip device face-down or start manually. Flip back to finish.</p>

        <div className="row">
          <button onClick={() => startSession("manual")} disabled={status === "active" || status === "starting" || status === "ending"}>
            Manual Start
          </button>
          <button onClick={endSession} disabled={status !== "active"}>
            Manual End (Desktop Demo)
          </button>
          <button onClick={saveResult} disabled={!result}>
            Save Result
          </button>
        </div>

        <div className="meta">
          <div>Status: {status}</div>
          <div>Session: {session?.id || "-"}</div>
          <div>Elapsed: {elapsed}s</div>
        </div>

        {error ? <p className="error">{error}</p> : null}

        {result ? (
          <section className="result">
            <h2>Result</h2>
            <div>count: {result.count}</div>
            <div>score: {result.score}</div>
            <div>summary: {result.summary}</div>
            <div>
              language: ja={result.language_breakdown?.ja ?? 0} en={result.language_breakdown?.en ?? 0} other={result.language_breakdown?.other ?? 0}
            </div>
            <div>fallback: {String(!!result.fallback_used)}</div>
            <button onClick={() => setShowLinks((v) => !v)}>
              {showLinks ? "Hide source links" : "Show source links"}
            </button>
            {showLinks ? (
              <ul>
                {result.source_ids.map((id) => (
                  <li key={id}>
                    <a href={`https://x.com/i/web/status/${id}`} target="_blank" rel="noreferrer">
                      {id}
                    </a>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ) : null}
      </section>
    </main>
  );
}
