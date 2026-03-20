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

const VERSION = "v1.2.1-fly-fix";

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
  const [result] = useState(fallbackResult);
  const [debugData, setDebugData] = useState({ beta: 0, acc: 0 });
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
    const handleOrientation = (e) => {
      const b = Math.round(e.beta || 0);
      setDebugData(prev => ({ ...prev, beta: b }));
      if (Math.abs(b) > 150 && stage === STAGES.READY) setStage(STAGES.SCANNING);
      if (Math.abs(b) < 30 && stage === STAGES.SCANNING) setStage(STAGES.RESULT);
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

      if (stage === STAGES.RESULT && totalAcc > 25) {
        triggerScatter();
      }
    };
    window.addEventListener("devicemotion", handleMotion);
    return () => window.removeEventListener("devicemotion", handleMotion);
  }, [stage]);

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
      if (prev === STAGES.READY) return STAGES.SCANNING;
      if (prev === STAGES.SCANNING) return STAGES.RESULT;
      return prev;
    });
  };

  return (
    <div className={`relative min-h-screen w-full overflow-hidden font-display flex flex-col transition-colors duration-1000 ${
      (stage === STAGES.RESULT || stage === STAGES.SCATTERED) ? 'bg-transparent' : 'bg-background-light dark:bg-[#0a0503]'
    }`}>
      
      {(stage === STAGES.SCANNING || stage === STAGES.RESULT || stage === STAGES.SCATTERED) && (
        <div className="fixed inset-0 z-0">
          <Scene3D data={result} isFleeing={stage === STAGES.SCATTERED} shakeIntensity={debugData.acc} />
        </div>
      )}

      <div className="relative z-10 flex-1 flex flex-col">
        {/* 透明なデバッグボタンをカードの上部付近に配置 */}
        <div onClick={manualNext} className="fixed top-0 right-0 size-32 z-[100] cursor-pointer opacity-0 pointer-events-auto" />

        <AnimatePresence mode="wait">
          {stage === STAGES.IDLE && (
            <motion.div key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex-1 flex flex-col items-center justify-center p-6 text-center pointer-events-auto">
              <div className="text-primary mb-8"><span className="material-symbols-outlined text-8xl animate-pulse">coffee</span></div>
              <h1 className="text-4xl font-bold mb-4 text-slate-900 dark:text-slate-100">珈琲を淹れましょう</h1>
              <p className="text-slate-500 max-w-xs mb-8">AIがタイムラインを平和な虚構へと書き換えます。</p>
              <button onClick={startExperience} className="px-12 py-4 bg-primary text-white rounded-full font-bold shadow-xl">開始する</button>
              <div className="mt-10 text-[10px] opacity-20">{VERSION}</div>
            </motion.div>
          )}

          {stage === STAGES.READY && (
            <motion.div key="ready" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex-1 flex flex-col items-center justify-center p-6 text-center">
              <div className="text-primary mb-8"><motion.span animate={{ rotateY: 180 }} transition={{ duration: 2, repeat: Infinity }} className="material-symbols-outlined text-9xl">smartphone</motion.span></div>
              <h1 className="text-2xl font-bold mb-4 text-slate-900 dark:text-slate-100">準備完了</h1>
              <p className="text-slate-600 font-medium">スマホを裏返して置いてください。</p>
            </motion.div>
          )}

          {stage === STAGES.SCANNING && (
            <motion.div key="scanning" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex-1 flex flex-col items-center justify-center p-6 text-center">
              <h2 className="text-2xl font-bold text-white tracking-widest animate-pulse">FICTIONALIZING...</h2>
            </motion.div>
          )}

          {(stage === STAGES.RESULT || stage === STAGES.SCATTERED) && (
            <motion.div key="result" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex-1 flex flex-col">
              <header className="flex items-center justify-between px-6 py-4 glass-card border-b border-white/10 pointer-events-auto">
                <div className="flex items-center gap-3 text-primary">
                  <span className="material-symbols-outlined text-3xl">newspaper</span>
                  <h2 className="text-xl font-bold">虚構タイムライン</h2>
                </div>
              </header>

              <main className="flex-1 flex flex-col items-center p-6 relative overflow-visible">
                <div className="text-center my-10">
                  <h1 className="text-4xl font-bold text-white mb-2 drop-shadow-2xl">AIが現実を浄化しました</h1>
                  {stage === STAGES.RESULT && (
                    <motion.p 
                      onClick={triggerScatter} // カード以外でもクリックで飛ばせるように
                      className="text-primary font-bold animate-bounce mt-4 drop-shadow-md pointer-events-auto cursor-pointer"
                    >
                      ここをクリック または 振って、この嘘も消し去りましょう
                    </motion.p>
                  )}
                </div>

                {/* グリッドではなく絶対配置に近い自由な動きができるコンテナ */}
                <div className="w-full max-w-5xl flex flex-wrap justify-center gap-6 py-10 pointer-events-auto overflow-visible">
                  {result.fictitious_news.map((news, i) => (
                    <motion.div
                      key={i}
                      onClick={triggerScatter} // 各カードをクリックでも飛ばせる
                      className="glass-card p-6 rounded-2xl flex flex-col gap-4 min-h-[220px] w-full md:w-[30%] relative cursor-pointer"
                      initial={{ y: 0, opacity: 1 }}
                      animate={stage === STAGES.SCATTERED ? {
                        y: -2000,
                        x: (i - 1) * 1000,
                        rotate: (Math.random() - 0.5) * 1440,
                        opacity: 0,
                        scale: 0
                      } : { y: 0, opacity: 1, x: 0, rotate: 0, scale: 1 }}
                      transition={{ 
                        duration: 2.5, 
                        ease: [0.4, 0, 0.2, 1],
                        delay: i * 0.1 // 1枚ずつ時間差で飛んでいく
                      }}
                    >
                      <p className="text-lg font-bold leading-relaxed text-white text-center flex-1 flex items-center pointer-events-none">{news}</p>
                      <div className="mt-auto pt-4 border-t border-white/10 flex justify-between items-center text-[10px] pointer-events-none">
                        <span className="font-bold text-primary tracking-widest uppercase">Breaking News</span>
                        <div className="text-white/30 flex items-center gap-1">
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

      {/* Debug Overlay */}
      <div className="fixed bottom-2 left-2 text-[10px] opacity-40 z-[100] font-mono pointer-events-none text-white">
        B:{debugData.beta} A:{debugData.acc} ST:{stage}
      </div>
    </div>
  );
}
