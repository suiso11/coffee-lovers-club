"use client";

import { useEffect, useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";

const STAGES = {
  IDLE: "idle",
  READY: "ready",      // 裏返し待機中
  SCANNING: "scanning",
  RESULT: "result",
  SCATTERED: "scattered",
};

const fallbackResult = {
  score: 0.73,
  fictitious_news: [
    "締切の定義が「来世でも可」に変更。世界的な安堵広がる。",
    "電車の遅延理由は「沿線でのリスの誕生会」。乗客も拍手で祝福。",
    "月曜日の廃止が決定。日曜日の次が直接火曜日になる新暦を導入。"
  ]
};

export default function Page() {
  const [stage, setStage] = useState(STAGES.IDLE);
  const [result] = useState(fallbackResult);
  const shakeTimeout = useRef(null);

  // センサーの許可リクエスト ＆ 準備完了へ遷移
  const startExperience = async () => {
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      try {
        await DeviceOrientationEvent.requestPermission();
        await DeviceMotionEvent.requestPermission();
      } catch (e) {
        console.error("Permission denied", e);
      }
    }
    setStage(STAGES.READY);
  };

  // 向きの検知
  useEffect(() => {
    const handleOrientation = (e) => {
      const beta = e.beta;
      const isDown = Math.abs(beta) > 150;

      setStage(prev => {
        if (isDown && prev === STAGES.READY) return STAGES.SCANNING;
        if (!isDown && prev === STAGES.SCANNING) return STAGES.RESULT;
        return prev;
      });
    };

    window.addEventListener("deviceorientation", handleOrientation);
    return () => window.removeEventListener("deviceorientation", handleOrientation);
  }, []);

  // シェイク検知
  useEffect(() => {
    let lastX, lastY, lastZ;
    let threshold = 15;

    const handleMotion = (e) => {
      if (stage !== STAGES.RESULT) return;

      const acc = e.accelerationIncludingGravity;
      if (!acc || !acc.x) return;

      const { x, y, z } = acc;
      if (!lastX) {
        lastX = x; lastY = y; lastZ = z;
        return;
      }

      let delta = Math.abs(lastX - x) + Math.abs(lastY - y) + Math.abs(lastZ - z);

      if (delta > threshold * 2) {
        if (!shakeTimeout.current) {
          setStage(STAGES.SCATTERED);
          shakeTimeout.current = setTimeout(() => {
            setStage(STAGES.IDLE);
            shakeTimeout.current = null;
          }, 3000);
        }
      }

      lastX = x; lastY = y; lastZ = z;
    };

    window.addEventListener("devicemotion", handleMotion);
    return () => window.removeEventListener("devicemotion", handleMotion);
  }, [stage]);

  // デバッグ用：クリックでフェーズを強制進行
  const manualNext = () => {
    setStage(prev => {
      if (prev === STAGES.READY) return STAGES.SCANNING;
      if (prev === STAGES.SCANNING) return STAGES.RESULT;
      if (prev === STAGES.RESULT) return STAGES.SCATTERED;
      if (prev === STAGES.SCATTERED) return STAGES.IDLE;
      return prev;
    });
    
    if (stage === STAGES.RESULT) {
      setTimeout(() => setStage(STAGES.IDLE), 3000);
    }
  };

  const [debugData, setDebugData] = useState({ beta: 0, acc: 0 });

  useEffect(() => {
    const onOrient = (e) => setDebugData(prev => ({ ...prev, beta: Math.round(e.beta || 0) }));
    const onMotion = (e) => {
      const a = e.accelerationIncludingGravity;
      if (a) setDebugData(prev => ({ ...prev, acc: Math.round(Math.abs(a.x || 0) + Math.abs(a.y || 0)) }));
    };
    window.addEventListener("deviceorientation", onOrient);
    window.addEventListener("devicemotion", onMotion);
    return () => {
      window.removeEventListener("deviceorientation", onOrient);
      window.removeEventListener("devicemotion", onMotion);
    };
  }, []);

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-background-light dark:bg-background-dark font-display text-slate-900 dark:text-slate-100 flex flex-col">
      {/* デバッグ表示（左下に小さく） */}
      <div className="fixed bottom-2 left-2 text-[10px] opacity-30 z-[100] font-mono pointer-events-none">
        B:{debugData.beta} A:{debugData.acc} ST:{stage}
      </div>

      {/* デバッグ用不可視ボタン（画面右上をクリックで進行） */}
      <div 
        onClick={manualNext}
        className="fixed top-0 right-0 size-20 z-[100] cursor-pointer opacity-0"
        title="Debug: Force Next Stage"
      />

      <AnimatePresence mode="wait">
        {/* --- IDLE: 開始前 --- */}
        {stage === STAGES.IDLE && (
          <motion.div 
            key="idle"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="flex-1 flex flex-col items-center justify-center p-6 text-center"
          >
            <div className="text-primary mb-8">
              <span className="material-symbols-outlined text-8xl animate-pulse">coffee</span>
            </div>
            <h1 className="text-3xl font-bold mb-4 font-display">珈琲を淹れましょう</h1>
            <p className="text-slate-500 max-w-xs mb-8">
              AIがタイムラインをスキャンし、平和な虚構ニュースに書き換えてお届けします。
            </p>
            <button 
              onClick={startExperience}
              className="px-12 py-4 bg-primary text-white rounded-full font-bold shadow-xl shadow-primary/30 active:scale-95 transition-transform"
            >
              開始する
            </button>
          </motion.div>
        )}

        {/* --- READY: 裏返し待機中 --- */}
        {stage === STAGES.READY && (
          <motion.div 
            key="ready"
            initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
            className="flex-1 flex flex-col items-center justify-center p-6 text-center bg-primary/5"
          >
            <div className="text-primary mb-8 relative">
              <motion.span 
                animate={{ rotateY: [0, 180, 0] }}
                transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                className="material-symbols-outlined text-9xl block"
              >
                smartphone
              </motion.span>
              <span className="material-symbols-outlined text-4xl absolute -bottom-2 -right-2 text-primary animate-bounce">
                screen_rotation
              </span>
            </div>
            <h1 className="text-2xl font-bold mb-4">準備完了</h1>
            <p className="text-slate-600 font-medium">スマホを裏返して置いてください。</p>
            <p className="text-slate-400 text-sm mt-8">(AIによる虚構化スキャンを開始します)</p>
          </motion.div>
        )}

        {/* --- SCANNING: うつ伏せ中 --- */}
        {stage === STAGES.SCANNING && (
          <motion.div 
            key="scanning"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="flex-1 flex flex-col items-center justify-center bg-primary p-6 text-center text-white"
          >
            <motion.div 
              animate={{ rotate: 360 }}
              transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
              className="relative"
            >
              <motion.div 
                animate={{ scale: [1, 1.3, 1], opacity: [0.2, 0.5, 0.2] }}
                transition={{ duration: 4, repeat: Infinity }}
                className="absolute inset-0 bg-white rounded-full blur-3xl"
              />
              <span className="material-symbols-outlined text-9xl relative z-10">smart_toy</span>
            </motion.div>
            <h2 className="text-2xl font-bold mt-12 tracking-widest uppercase">Fictionalizing Reality...</h2>
            <p className="mt-4 text-white/70 font-light italic">現実の毒素を抽出し、平和な嘘へと変換しています。</p>
          </motion.div>
        )}

        {/* --- RESULT & SCATTERED: 結果表示 --- */}
        {(stage === STAGES.RESULT || stage === STAGES.SCATTERED) && (
          <motion.div 
            key="result"
            initial={{ opacity: 0, y: 50 }} animate={{ opacity: 1, y: 0 }}
            className="flex-1 flex flex-col"
          >
            <header className="flex items-center justify-between border-b border-primary/10 px-6 py-4 glass-card sticky top-0 z-50">
              <div className="flex items-center gap-3 text-primary">
                <span className="material-symbols-outlined text-3xl">newspaper</span>
                <h2 className="text-xl font-bold font-display">虚構タイムライン</h2>
              </div>
            </header>

            <main className="flex-1 flex flex-col items-center p-6 relative">
              <div className="z-10 text-center my-12">
                <p className="text-primary font-medium tracking-widest text-sm uppercase mb-2">Peaceful Fake News</p>
                <h1 className="text-4xl font-bold tracking-tight text-slate-800 dark:text-slate-200">
                  AIが現実を平和に書き換えました
                </h1>
                
                {stage === STAGES.RESULT && (
                  <motion.div 
                    initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                    className="mt-8 flex flex-col items-center gap-2"
                  >
                    <span className="material-symbols-outlined text-primary text-4xl animate-bounce">vibration</span>
                    <p className="text-primary font-bold">スマホを振って、この嘘も消し去りましょう</p>
                  </motion.div>
                )}
              </div>

              <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-3 gap-6 z-10 py-10">
                {result.fictitious_news.map((news, i) => (
                  <motion.div
                    key={i}
                    className={`glass-card floating-card p-6 rounded-xl flex flex-col gap-4 min-h-[200px] justify-center text-center`}
                    animate={stage === STAGES.SCATTERED ? {
                      x: (i - 1) * 500 + (Math.random() - 0.5) * 300,
                      y: -1000 - Math.random() * 500,
                      rotate: (Math.random() - 0.5) * 360,
                      opacity: 0,
                      scale: 0.2
                    } : { x: 0, y: 0, opacity: 1, scale: 1 }}
                    transition={{ duration: 1.5, ease: [0.45, 0, 0.55, 1] }}
                  >
                    <div className="text-primary opacity-20 absolute top-4 left-4">
                      <span className="material-symbols-outlined text-4xl">format_quote</span>
                    </div>
                    <p className="text-lg font-bold leading-relaxed z-10">
                      {news}
                    </p>
                    <div className="mt-auto pt-4 border-t border-slate-100 dark:border-slate-800">
                      <span className="text-[10px] font-bold text-primary uppercase tracking-widest">Breaking News</span>
                    </div>
                  </motion.div>
                ))}
              </div>
            </main>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Background Decorative */}
      <div className="fixed inset-0 pointer-events-none -z-10">
        <div className="absolute top-20 left-10 w-64 h-64 bg-primary/5 rounded-full blur-3xl"></div>
        <div className="absolute bottom-40 right-10 w-80 h-80 bg-primary/10 rounded-full blur-3xl"></div>
      </div>
    </div>
  );
}
