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
const GOOGLE_API_KEY = "AIzaSyCwe7wg6C8At993zDtZnWWobtAsMNlLccc";

const fallbackResult = {
  fictitious_news: ["（AIからの回答を待っています...）", "（静寂を醸造中...）", "（もう少しお待ちください...）"]
};

const DUMMY_POSTS = [
  "もう人間関係とか全部めんどくさい。どっか遠くに行きたいな。",
  "月曜日から仕事なの、本当に人類のバグだと思う。一生布団の中にいたい。",
  "Everyone is shouting at each other on my timeline. Can we just be quiet?",
  "締切が間に合わない...。もうだめだ、全てを投げ出したい気分。",
  "The train is delayed again. Why does this always happen when I am in a hurry?"
];

export default function Page() {
  const [stage, setStage] = useState(STAGES.IDLE);
  const [result, setResult] = useState(fallbackResult);
  const [loading, setLoading] = useState(false);
  const [debugData, setDebugData] = useState({ beta: 0, acc: 0, error: "" });
  const [resultShownAt, setResultShownAt] = useState(0); 
  const [scanStartedAt, setScanStartedAt] = useState(0); 
  const [elapsed, setElapsed] = useState(0); 
  const shakeTimeout = useRef(null);

  // ブラウザで直接Gemini SDKをシミュレートする（最も安定したフェッチ）
  const generateFictitiousNewsDirectly = async () => {
    setLoading(true);
    setResult(fallbackResult);
    
    try {
      // 1. まず「今使えるモデル」をGoogleに直接聞く
      const listUrl = `https://generativelanguage.googleapis.com/v1/models?key=${GOOGLE_API_KEY}`;
      const listRes = await fetch(listUrl);
      const listData = await listRes.json();
      
      if (!listRes.ok) throw new Error(`ListModels Error: ${listRes.status}`);

      // 2. 文章生成 (generateContent) ができるモデルを探す
      const supportedModel = listData.models.find(m => m.supportedGenerationMethods.includes('generateContent'));
      if (!supportedModel) throw new Error("No generative model found for this key.");

      const modelName = supportedModel.name; // 例: "models/gemini-1.5-flash"
      setDebugData(p => ({ ...p, error: `Found: ${modelName}` }));

      // 3. 見つかった本物のモデル名でニュースを生成
      const genUrl = `https://generativelanguage.googleapis.com/v1/${modelName}:generateContent?key=${GOOGLE_API_KEY}`;
      const genRes = await fetch(genUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `
            【任務】SNSの殺伐とした投稿を、虚構新聞風の「平和でシュールな嘘ニュースの見出し」に3つ変換せよ。
            【投稿】: ${DUMMY_POSTS.join(" / ")}
            【制約】
            1. 各見出しは15文字以内。
            2. 「締切が来世になった」「遅延の原因はリスの誕生会」のような、読んだ瞬間に脱力する平和な嘘。
            3. ニュース見出しとして完結させること。
            4. JSON形式 {"news": ["見出し1", "見出し2", "見出し3"]} のみを出力。
          ` }] }]
        })
      });

      const genData = await genRes.json();
      if (!genRes.ok) throw new Error(`Generate Error: ${genRes.status}`);

      const rawText = genData.candidates[0].content.parts[0].text;
      const jsonMatch = rawText.match(/\{.*\}/s);
      const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : rawText);
      
      setResult({ fictitious_news: parsed.news || parsed.fictitious_news });
      setDebugData(p => ({ ...p, error: `Success! (${modelName.split('/').pop()})` }));
    } catch (e) {
      console.error(e);
      setDebugData(p => ({ ...p, error: e.message }));
      setResult({ 
        fictitious_news: [
          "締切の定義が『来世でも可』に変更(Fallback)",
          "電車の遅延理由は『沿線でのリスの誕生会』(Fallback)",
          "月曜日の廃止が決定。新暦を導入。(Fallback)"
        ] 
      });
    } finally {
      setLoading(false);
      setResultShownAt(Date.now());
    }
  };

  const startExperience = async () => {
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      try { await DeviceOrientationEvent.requestPermission(); await DeviceMotionEvent.requestPermission(); } catch (e) { }
    }
    setStage(STAGES.READY);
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
      if (Math.abs(b) < 30 && stage === STAGES.SCANNING) { setStage(STAGES.RESULT); generateFictitiousNewsDirectly(); }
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
      if (prev === STAGES.SCANNING) { generateFictitiousNewsDirectly(); return STAGES.RESULT; }
      return prev;
    });
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden font-display flex flex-col bg-[#f8f6f6] text-slate-900">
      {(stage === STAGES.SCANNING || stage === STAGES.RESULT || stage === STAGES.SCATTERED) && (
        <div className="fixed inset-0 z-0 pointer-events-none">
          <Scene3D data={{ count: 3, score: 0.73 }} isFleeing={stage === STAGES.SCATTERED} shakeIntensity={debugData.acc} />
        </div>
      )}

      <div className="relative z-10 flex-1 flex flex-col">
        <div onClick={manualNext} className="fixed top-0 right-0 size-32 z-[100] cursor-pointer opacity-0 pointer-events-auto" />

        <AnimatePresence mode="wait">
          {stage === STAGES.IDLE && (
            <motion.div key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex-1 flex flex-col items-center justify-center p-6 text-center pointer-events-auto">
              <div className="text-primary mb-8"><span className="material-symbols-outlined text-8xl animate-pulse">coffee</span></div>
              <h1 className="text-4xl font-bold mb-4">珈琲を淹れましょう</h1>
              <p className="text-slate-500 max-w-xs mb-8">AIがタイムラインを平和な虚構へと書き換えます。</p>
              <button onClick={startExperience} className="px-12 py-4 bg-primary text-white rounded-full font-bold shadow-xl">開始する</button>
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
                      {stage === STAGES.RESULT && <p onClick={triggerScatter} className="text-primary font-bold animate-bounce mt-4 cursor-pointer pointer-events-auto">振って、この嘘も消し去りましょう</p>}
                    </>
                  )}
                </div>

                {!loading && (
                  <div className="w-full max-w-5xl flex flex-wrap justify-center gap-6 py-10 pointer-events-auto overflow-visible">
                    {result.fictitious_news.map((news, i) => (
                      <motion.div
                        key={i} onClick={triggerScatter} 
                        className="glass-card p-6 rounded-2xl flex flex-col gap-4 min-h-[220px] w-full md:w-[30%] relative cursor-pointer bg-white/80 shadow-sm border border-white"
                        initial={{ y: 0, opacity: 1 }}
                        animate={stage === STAGES.SCATTERED ? { y: -2000, x: (i - 1) * 1000, rotate: (Math.random() - 0.5) * 1440, opacity: 0, scale: 0 } : { y: 0, opacity: 1, x: 0, rotate: 0, scale: 1 }}
                        transition={{ duration: 2.5, ease: [0.4, 0, 0.2, 1], delay: i * 0.1 }}
                      >
                        <p className="text-lg font-bold leading-relaxed text-slate-800 text-center flex-1 flex items-center pointer-events-none">{news}</p>
                        <div className="mt-auto pt-4 border-t border-black/5 flex justify-between items-center text-[10px] pointer-events-none">
                          <span className="font-bold text-primary tracking-widest uppercase">Breaking News</span>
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
