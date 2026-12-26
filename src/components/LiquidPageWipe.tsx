import { useEffect, useRef, useState } from 'react';
import { ORB_CANVAS_SIZE, renderLiquidSphere } from './liquidOrbCanvas';

interface LiquidPageWipeProps {
  label: string;
  phaseOffset?: number;
}

/**
 * Full animated morphing liquid sphere page transition matching the loader.
 * Swirls its translucent pigments inside a wobbling glass orb while the new
 * page swaps cleanly behind it, then expands outward and dissolves.
 */
export function LiquidPageWipe({ label, phaseOffset = 0 }: LiquidPageWipeProps) {
  const [phase, setPhase] = useState<'enter' | 'hold' | 'exit'>('enter');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let rafEnter1 = 0;
    let rafEnter2 = 0;
    rafEnter1 = requestAnimationFrame(() => {
      rafEnter2 = requestAnimationFrame(() => setPhase('hold'));
    });

    const tExit = window.setTimeout(() => setPhase('exit'), 920);

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d') ?? null;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    if (canvas && ctx) {
      canvas.width = ORB_CANVAS_SIZE * dpr;
      canvas.height = ORB_CANVAS_SIZE * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    const duration = 1380;
    const startTime = performance.now();
    let rafAnim = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      // Rise liquid fill smoothly from 18% to 98% across the transition
      const fillPct = 18 + (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2) * 80;

      if (ctx) {
        renderLiquidSphere(ctx, {
          tSec: (elapsed / 1000) * 1.45,
          fillPct,
          phaseOffset,
          wobbleAmp: 1.28,
        });
      }

      if (t < 1) {
        rafAnim = requestAnimationFrame(tick);
      }
    };

    rafAnim = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafEnter1);
      cancelAnimationFrame(rafEnter2);
      cancelAnimationFrame(rafAnim);
      window.clearTimeout(tExit);
    };
  }, [phaseOffset]);

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-[90] flex flex-col items-center justify-center overflow-hidden transition-opacity duration-[460ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${
        phase === 'exit' ? 'opacity-0' : 'opacity-100'
      }`}
    >
      {/* Frosted off-white wash letting ambient site colours breathe through */}
      <div className="absolute inset-0 bg-[#F7F7F5]/82 backdrop-blur-md" />

      {/* Live morphing translucent liquid sphere */}
      <div
        className={`relative flex items-center justify-center transition-transform duration-[460ms] ease-[cubic-bezier(0.76,0,0.24,1)] ${
          phase === 'enter'
            ? 'scale-[0.28]'
            : phase === 'hold'
              ? 'scale-100'
              : 'scale-[2.85]'
        }`}
      >
        <canvas
          ref={canvasRef}
          className="h-[min(370px,82vw)] w-[min(370px,82vw)]"
        />

        {/* Crisp page title floating inside the liquid glass orb */}
        <span
          className={`pointer-events-none absolute inset-0 flex items-center justify-center px-6 text-center font-display text-[clamp(1.6rem,4vw,2.6rem)] font-bold tracking-tight text-[#111111] drop-shadow-[0_1px_16px_rgba(255,255,255,0.92)] transition-all duration-300 ${
            phase === 'enter'
              ? 'opacity-0 translate-y-2'
              : phase === 'hold'
                ? 'opacity-100 translate-y-0'
                : 'opacity-0 -translate-y-2'
          }`}
        >
          {label}
        </span>
      </div>
    </div>
  );
}
