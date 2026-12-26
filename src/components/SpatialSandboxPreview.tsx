import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { FLOORPLAN_TYPOLOGIES } from '../data/siteData';
import { SpatialSandbox3D } from './SpatialSandbox3D';

interface SpatialSandboxPreviewProps {
  onOpenFull: () => void;
}

export function SpatialSandboxPreview({ onOpenFull }: SpatialSandboxPreviewProps) {
  const typology = FLOORPLAN_TYPOLOGIES.museum;
  const [density, setDensity] = useState(typology.defaultDensity);
  const [isPlaying, setIsPlaying] = useState(true);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setIsPlaying(false);
    }
  }, []);

  const stats = useMemo(() => {
    const demandFactor = typology.hourlyDemand[typology.defaultHour - 9] ?? 1;
    const effectiveRate = density * demandFactor;
    const peoplePerMetre = Math.round(effectiveRate / Math.max(0.8, typology.defaultWidth));
    const pressure = Math.min(1.35, peoplePerMetre / 46);

    const statusLabel =
      peoplePerMetre < 18
        ? 'Free flow'
        : peoplePerMetre < 31
          ? 'Busy, moving'
          : peoplePerMetre < 44
            ? 'Bottleneck forming'
            : 'Stalled threshold';

    return {
      effectiveRate: Math.round(effectiveRate),
      peoplePerMetre,
      pressure,
      statusLabel,
    };
  }, [density, typology]);

  return (
    <section
      aria-label="Live spatial sandbox preview"
      className="border-t border-[#111111] py-10 sm:py-12"
    >
      <div className="grid grid-cols-1 border border-[#111111] bg-[#FFFFFF] lg:grid-cols-12">
        <div className="border-b border-[#111111] bg-[#F7F7F5] lg:col-span-8 lg:border-b-0 lg:border-r">
          <SpatialSandbox3D
            compact
            typology={typology}
            density={density}
            bottleneckWidth={typology.defaultWidth}
            pressure={stats.pressure}
            effectiveRate={stats.effectiveRate}
            showFlow
            showHeat
            showSensing={false}
            isPlaying={isPlaying}
            selectedZoneId={null}
            selectedSensorId={null}
            onSelectZone={() => {}}
            onSelectSensor={() => {}}
          />
        </div>

        <div className="flex flex-col justify-between gap-6 p-6 sm:p-7 lg:col-span-4">
          <div>
            <p className="font-mono text-[11px] text-[#4F4F4B]">Live sandbox preview</p>
            <h2 className="mt-2 font-expanded text-2xl font-semibold tracking-[-0.025em] text-[#111111]">
              Adjust footfall
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#4F4F4B]">
              Watch how visitor volume builds pressure and slows walking flow in a museum wing.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <div className="mb-2.5 flex items-baseline justify-between gap-2">
                <label
                  htmlFor="preview-slider-density"
                  className="font-mono text-xs text-[#111111]"
                >
                  Footfall density
                </label>
                <span className="font-mono text-sm font-medium tabular-nums text-[#111111]">
                  {density} <span className="text-xs text-[#4F4F4B]">/ min</span>
                </span>
              </div>
              <input
                id="preview-slider-density"
                type="range"
                min={15}
                max={120}
                step={1}
                value={density}
                onChange={(e) => setDensity(Number(e.target.value))}
                className="draft-slider"
              />
            </div>

            <div className="flex items-baseline justify-between border-t border-[#D4D4CE] pt-3 font-mono text-xs">
              <span className="tabular-nums text-[#4F4F4B]">
                {stats.peoplePerMetre} p/min·m
              </span>
              <span
                className={
                  stats.peoplePerMetre >= 31
                    ? 'font-medium text-[#002FA7]'
                    : 'font-medium text-[#111111]'
                }
              >
                {stats.statusLabel}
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
