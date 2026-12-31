import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { FLOORPLAN_TYPOLOGIES } from '../data/siteData';

const SpatialSandbox3D = lazy(() =>
  import('./SpatialSandbox3D').then((m) => ({ default: m.SpatialSandbox3D }))
);

interface SpatialSandboxPreviewProps {
  onOpenFull: () => void;
  ready?: boolean;
}

export function SpatialSandboxPreview({ onOpenFull, ready = true }: SpatialSandboxPreviewProps) {
  const typology = FLOORPLAN_TYPOLOGIES.museum;
  const [intensity, setIntensity] = useState(50); // 0 to 100 %
  const [isPlaying, setIsPlaying] = useState(true);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setIsPlaying(false);
    }
  }, []);

  const derived = useMemo(() => {
    const soundLevel = Math.round(30 + (intensity / 100) * 60);
    const lightLevel = Math.round(10 + (intensity / 100) * 90);
    const hapticLevel = intensity;

    const statusLabel =
      intensity < 34
        ? 'Calm'
        : intensity < 64
          ? 'Engaging'
          : intensity < 82
            ? 'Stimulating'
            : 'High sensory load';

    return { soundLevel, lightLevel, hapticLevel, statusLabel };
  }, [intensity]);

  return (
    <section
      aria-label="Live sensory sandbox preview"
      className="border-t border-[#111111] py-10 sm:py-12"
    >
      <div className="grid grid-cols-1 border border-[#111111] bg-[#FFFFFF] lg:grid-cols-12">
        <div className="border-b border-[#111111] bg-[#F7F7F5] lg:col-span-8 lg:border-b-0 lg:border-r">
          {ready ? (
            <Suspense
              fallback={
                <div className="flex h-[310px] w-full items-center justify-center bg-[#F7F7F5] sm:h-[360px]">
                  <span className="font-mono text-[11px] text-[#6B6B65]">Loading 3D preview…</span>
                </div>
              }
            >
              <SpatialSandbox3D
                compact
                typology={typology}
                soundLevel={derived.soundLevel}
                lightLevel={derived.lightLevel}
                hapticLevel={derived.hapticLevel}
                showSound
                showLight
                showHaptics
                showSensing
                isPlaying={isPlaying}
                selectedZoneId={null}
                selectedSensorId={null}
                onSelectZone={() => {}}
                onSelectSensor={() => {}}
              />
            </Suspense>
          ) : (
            <div className="h-[310px] w-full bg-[#F7F7F5] sm:h-[360px]" aria-hidden="true" />
          )}
        </div>

        <div className="flex flex-col justify-between gap-6 p-6 sm:p-7 lg:col-span-4">
          <div>
            <p className="font-mono text-[11px] text-[#4F4F4B]">Live sensory preview</p>
            <h2 className="mt-2 font-expanded text-2xl font-semibold tracking-[-0.025em] text-[#111111]">
              Explore sensory cues
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#4F4F4B]">
              See how sound, light, and tactile feedback shape a public space while keeping rest zones unsensed.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <div className="mb-2.5 flex items-baseline justify-between gap-2">
                <label
                  htmlFor="preview-slider-intensity"
                  className="font-mono text-xs text-[#111111]"
                >
                  Sensory intensity
                </label>
                <span className="font-mono text-sm font-medium tabular-nums text-[#111111]">
                  {intensity} <span className="text-xs text-[#4F4F4B]">%</span>
                </span>
              </div>
              <input
                id="preview-slider-intensity"
                type="range"
                min={0}
                max={100}
                step={1}
                value={intensity}
                onChange={(e) => setIntensity(Number(e.target.value))}
                className="draft-slider"
              />
            </div>

            <div className="flex items-baseline justify-between border-t border-[#D4D4CE] pt-3 font-mono text-xs">
              <span className="tabular-nums text-[#4F4F4B]">
                {derived.soundLevel} dB · {derived.lightLevel}% light
              </span>
              <span
                className={
                  intensity >= 64
                    ? 'font-medium text-[#002FA7]'
                    : 'font-medium text-[#111111]'
                }
              >
                {derived.statusLabel}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenFull}
            className="inline-flex items-center justify-between border border-[#111111] bg-[#F7F7F5] px-4 py-2.5 text-xs font-medium text-[#111111] hover:bg-[#111111] hover:text-white transition-colors cursor-pointer"
          >
            <span>Open full sandbox</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </section>
  );
}
