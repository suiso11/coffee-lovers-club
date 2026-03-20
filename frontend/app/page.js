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

const VERSION = "v1.2.4-white-theme";

const fallbackResult = {
  count: 3,
  score: 0.73,
  source_ids: ["1890000000000000001", "1890000000000000002", "1890000000000000003"],
  fictitious_news: [
    "締切の定義が「来世でも可」に変更。世界的な安堵広がる。",
    "電車の遅延理由は「沿線でのリスの誕生会」。乗客も拍手で祝福。",
    "月曜日の廃止が決定。日曜日の次が直接火曜日になる新暦を導入。"
  ]
};

export default function Page() {
  const [stage, setStage] = useState(STAGES.IDLE);
  const [result, setResult] = useState(fallbackResult);
  const [debugData, setDebugData] = useState({ beta: 0, acc: 0 });
  const [resultShownAt, setResultShownAt] = useState(0); 
  const [scanStartedAt, setScanStartedAt] = useState(0); 
  const [elapsed, setElapsed] = useState(0); 
  const shakeTimeout = useRef(null);

  const startExperience = async () => {
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      try {
        await DeviceOrientationEvent.requestPermission();
        await DeviceMotionEvent.requestPermission();
      } catch (e) { console.error(e); }
    }
    setStage(STAGES.READY);
  };

  useEffect(() => {
    let interval;
    if (stage === STAGES.SCANNING) {
      interval = setInterval(() => {
        setElapsed(Math.floor((Date.now() - scanStartedAt) / 1000));
      }, 1000);
    } else {
      setElapsed(0);
    }
    return () => clearInterval(interval);
  }, [stage, scanStartedAt]);

  useEffect(() => {
    const handleOrientation = (e) => {
      const b = Math.round(e.beta || 0);
      setDebugData(prev => ({ ...prev, beta: b }));
      
      if (Math.abs(b) > 150 && stage === STAGES.READY) {
        setStage(STAGES.SCANNING);
        setScanStartedAt(Date.now());
      }
      if (Math.abs(b) < 30 && stage === STAGES.SCANNING) {
        setStage(STAGES.RESULT);
        setResultShownAt(Date.now());
      }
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

      if (stage === STAGES.RESULT) {
        if (Date.now() - resultShownAt < 1500) return;
        if (totalAcc > 30) {
          triggerScatter();
        }
      }
    };
    window.addEventListener("devicemotion", handleMotion);
    return () => window.removeEventListener("devicemotion", handleMotion);
  }, [stage, resultShownAt]);

  const triggerScatter = () => {
    if (!shakeTimeout.current) {
      setStage(STAGES.SCATTERED);
      shakeTimeout.current = setTimeout(() => {
        setStage(STAGES.IDLE);
        shakeTimeout.current = null;
      }, 4000);
    }
  };

  const manualNext = () => {
    if (stage === STAGES.IDLE) return;
    if (stage === STAGES.RESULT) triggerScatter();
    else setStage(prev => {
      if (prev === STAGES.READY) {
        setScanStartedAt(Date.now());
        return STAGES.SCANNING;
      }
      if (prev === STAGES.SCANNING) {
        setResultShownAt(Date.now());
        return STAGES.RESULT;
      }
      return prev;
    });
  };

  const formatTime = (sec) => {
    const m = Math.floor(sec / 60).toString().padStart(2, "0");
    const s = (sec % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden font-display flex flex-col bg-[#f8f6f6] text-slate-900 transition-colors duration-1000">
      
      {(stage === STAGES.SCANNING || stage === STAGES.RESULT || stage === STAGES.SCATTERED) && (
        <div className="fixed inset-0 z-0">
          <Scene3D data={result} isFleeing={stage === STAGES.SCATTERED} shakeIntensity={debugData.acc} />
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
              <button onClick={startExperience} className="px-12 py-4 bg-primary text-white rounded-full font-bold shadow-xl shadow-primary/20">開始する</button>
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
              <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="flex flex-col items-center">
                <div className="text-7xl font-mono font-extralight text-slate-800 mb-8 tracking-wider">
                  {formatTime(elapsed)}
                </div>
                <h2 className="text-xl font-bold text-primary tracking-[0.3em] animate-pulse uppercase">Brewing Silence</h2>
                <p className="mt-4 text-slate-400 text-sm italic">現実のノイズを平和な嘘へ変換中...</p>
              </motion.div>
            </motion.div>
          )}

          {(stage === STAGES.RESULT || stage === STAGES.SCATTERED) && (
            <motion.div key="result" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex-1 flex flex-col">
              <header className="flex items-center justify-between px-6 py-4 glass-card border-b border-black/5 pointer-events-auto bg-white/50">
                <div className="flex items-center gap-3 text-primary">
                  <span className="material-symbols-outlined text-3xl">newspaper</span>
                  <h2 className="text-xl font-bold">虚構タイムライン</h2>
                </div>
              </header>

              <main className="flex-1 flex flex-col items-center p-6 relative overflow-visible">
                <div className="text-center my-10">
                  <h1 className="text-4xl font-bold text-slate-800 mb-2">AIが現実を浄化しました</h1>
                  {stage === STAGES.RESULT && (
                    <motion.p onClick={triggerScatter} className="text-primary font-bold animate-bounce mt-4 pointer-events-auto cursor-pointer">
                      ここをクリック または 振って、この嘘も消し去りましょう
                    </motion.p>
                  )}
                </div>

                <div className="w-full max-w-5xl flex flex-wrap justify-center gap-6 py-10 pointer-events-auto overflow-visible">
                  {result.fictitious_news.map((news, i) => (
                    <motion.div
                      key={i}
                      onClick={triggerScatter} 
                      className="glass-card p-6 rounded-2xl flex flex-col gap-4 min-h-[220px] w-full md:w-[30%] relative cursor-pointer bg-white/80 shadow-sm border border-white"
                      initial={{ y: 0, opacity: 1 }}
                      animate={stage === STAGES.SCATTERED ? {
                        y: -2000,
                        x: (i - 1) * 1000,
                        rotate: (Math.random() - 0.5) * 1440,
                        opacity: 0,
                        scale: 0
                      } : { y: 0, opacity: 1, x: 0, rotate: 0, scale: 1 }}
                      transition={{ duration: 2.5, ease: [0.4, 0, 0.2, 1], delay: i * 0.1 }}
                    >
                      <p className="text-lg font-bold leading-relaxed text-slate-800 text-center flex-1 flex items-center pointer-events-none">{news}</p>
                      <div className="mt-auto pt-4 border-t border-black/5 flex justify-between items-center text-[10px] pointer-events-none">
                        <span className="font-bold text-primary tracking-widest uppercase">Breaking News</span>
                        <div className="text-slate-400 flex items-center gap-1">
                          <span className="material-symbols-outlined text-sm">link</span>Verify Truth
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </main>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="fixed bottom-2 left-2 text-[10px] opacity-40 z-[100] font-mono pointer-events-none text-slate-400">
        B:{debugData.beta} A:{debugData.acc} ST:{stage}
      </div>
    </div>
  );
}
