import { useEffect, useRef, useState } from 'react';
import { ORB_CANVAS_SIZE, renderLiquidSphere } from './liquidOrbCanvas';

interface LiquidLoaderProps {
  onComplete: () => void;
}

export function LiquidLoader({ onComplete }: LiquidLoaderProps) {
  const [progress, setProgress] = useState(0);
  const [exiting, setExiting] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const finishedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      onCompleteRef.current();
      return;
    }

    const duration = 2600;
    const startTime = performance.now();
    let rafId = 0;

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d') ?? null;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    if (canvas && ctx) {
      canvas.width = ORB_CANVAS_SIZE * dpr;
      canvas.height = ORB_CANVAS_SIZE * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const nextPct = Math.round(eased * 100);

      setProgress(nextPct);
      if (ctx) {
        renderLiquidSphere(ctx, { tSec: elapsed / 1000, fillPct: eased * 100 });
      }

      if (t < 1 && !finishedRef.current) {
        rafId = requestAnimationFrame(tick);
      } else if (!finishedRef.current) {
        finishedRef.current = true;
        setExiting(true);
        window.setTimeout(() => onCompleteRef.current(), 620);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const skip = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setProgress(100);
    setExiting(true);
    window.setTimeout(() => onCompleteRef.current(), 480);
  };

  return (
    <div
      onClick={skip}
      role="status"
      aria-live="polite"
      aria-label="Loading Danielle Royer site"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#F7F7F5]/95 backdrop-blur-md overflow-hidden cursor-pointer transition-opacity duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Top quiet header marker */}
      <div className="absolute top-0 left-0 right-0 flex items-center px-6 py-6 sm:px-10 font-mono text-xs text-[#4F4F4B]">
        <span className="font-display text-sm font-bold text-[#111111]">
          Danielle Royer
        </span>
      </div>

      {/* Central Morphing Translucent Liquid Sphere */}
      <div
        className={`relative flex items-center justify-center transition-transform duration-[600ms] ease-[cubic-bezier(0.76,0,0.24,1)] ${
          exiting ? 'scale-[2.8]' : 'scale-100'
        }`}
      >
        <canvas
          ref={canvasRef}
          className="h-[min(360px,82vw)] w-[min(360px,82vw)]"
          aria-hidden="true"
        />

        {/* Crisp Percentage Display floating cleanly inside the translucent orb */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-[#111111] drop-shadow-[0_1px_14px_rgba(255,255,255,0.85)]">
          <span className="font-display text-5xl sm:text-6xl font-bold tabular-nums tracking-[-0.04em]">
            {String(progress).padStart(2, '0')}
            <span className="text-xl sm:text-2xl font-medium opacity-75 ml-0.5">%</span>
          </span>
        </div>
      </div>

      {/* Subtle hairline fill bar & skip cue */}
      <div className="mt-6 flex flex-col items-center gap-3 px-6 text-center">
        <div className="h-[2px] w-44 bg-[#D4D4CE] overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#002FA7] via-[#FF88AC] to-[#FF4500] transition-all duration-100 ease-linear"
            style={{ width: `${progress}%` }}
          />
        </div>
        <p className="font-mono text-[11px] text-[#4F4F4B]">
          Click anywhere to enter
        </p>
      </div>
    </div>
  );
}
