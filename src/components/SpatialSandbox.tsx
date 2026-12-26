import { useEffect, useMemo, useState } from 'react';
import { Activity, Flame, Pause, Play, RotateCcw, ShieldCheck } from 'lucide-react';
import {
  FLOORPLAN_TYPOLOGIES,
  type FloorZone,
  type SensorNode,
  type TypologyId,
} from '../data/siteData';
import { SpatialSandbox3D } from './SpatialSandbox3D';

interface SpatialSandboxProps {
  onRequestAudit: (context: string) => void;
}

export function SpatialSandbox({ onRequestAudit }: SpatialSandboxProps) {
  const [typologyId, setTypologyId] = useState<TypologyId>('museum');
  const typology = FLOORPLAN_TYPOLOGIES[typologyId];

  const [density, setDensity] = useState(typology.defaultDensity);
  const [hour, setHour] = useState(typology.defaultHour);
  const [bottleneckWidth, setBottleneckWidth] = useState(typology.defaultWidth);

  const [showFlow, setShowFlow] = useState(true);
  const [showHeat, setShowHeat] = useState(true);
  const [showSensing, setShowSensing] = useState(false);
  const [isPlaying, setIsPlaying] = useState(true);

  const [selectedZone, setSelectedZone] = useState<FloorZone | null>(typology.zones[1]);
  const [selectedSensor, setSelectedSensor] = useState<SensorNode | null>(null);

  // Switch typology cleanly and load calibrated defaults
  const handleSelectTypology = (nextId: TypologyId) => {
    const next = FLOORPLAN_TYPOLOGIES[nextId];
    setTypologyId(nextId);
    setDensity(next.defaultDensity);
    setHour(next.defaultHour);
    setBottleneckWidth(next.defaultWidth);
    setSelectedZone(next.zones[1]);
    setSelectedSensor(null);
  };

  const handleReset = () => {
    setDensity(typology.defaultDensity);
    setHour(typology.defaultHour);
    setBottleneckWidth(typology.defaultWidth);
    setSelectedZone(typology.zones[1]);
    setSelectedSensor(null);
  };

  // Compute parametric crowd metrics
  const metrics = useMemo(() => {
    const demandIndex = Math.max(0, Math.min(9, hour - 9));
    const demandFactor = typology.hourlyDemand[demandIndex] ?? 0.85;
    const effectiveRate = density * demandFactor; // people/min arriving
    const peoplePerMetre = Math.round(effectiveRate / Math.max(0.8, bottleneckWidth));

    // Classic Fruin-inspired doorway capacity threshold (~38 to 42 p/min·m before severe stall)
    const pressure = Math.min(1.35, peoplePerMetre / 46);
    const estWaitSec =
      peoplePerMetre <= 18
        ? 0
        : peoplePerMetre <= 32
          ? Math.round((peoplePerMetre - 18) * 1.6)
          : Math.round(22 + (peoplePerMetre - 32) * 3.8);

    const formattedHour = `${String(hour).padStart(2, '0')}:00`;

    let statusLabel = 'Free flow';
    let statusColor = 'text-[#002073]';
    let insight = '';

    if (peoplePerMetre < 18) {
      statusLabel = 'Free flow';
      statusColor = 'text-[#002073]';
      insight = `At ${formattedHour}, the ${typology.bottleneckLabel.toLowerCase()} handles about ${peoplePerMetre} people a minute per metre with no measurable stall. At this load, widening the opening would not improve visitor experience.`;
    } else if (peoplePerMetre < 31) {
      statusLabel = 'Busy, moving';
      statusColor = 'text-[#111111]';
      insight = `At ${formattedHour}, the ${typology.bottleneckLabel.toLowerCase()} is busy but still moving, at about ${peoplePerMetre} people a minute per metre. A slightly wider opening or subtle pause cue would smooth the remaining pinch.`;
    } else if (peoplePerMetre < 44) {
      statusLabel = 'Bottleneck forming';
      statusColor = 'text-[#002FA7]';
      insight = `At ${formattedHour}, flow tightens at the ${typology.bottleneckLabel.toLowerCase()} (~${peoplePerMetre} people a minute per metre, ~${estWaitSec} s hold). Widening past ${(bottleneckWidth + 0.8).toFixed(1)} m or staggering arrivals removes most of the queue.`;
    } else {
      statusLabel = 'Stalled threshold';
      statusColor = 'text-[#002FA7]';
      insight = `At ${formattedHour}, the ${typology.bottleneckLabel.toLowerCase()} exceeds comfortable capacity (~${peoplePerMetre} people a minute per metre, ~${estWaitSec} s wait). Visitors will skip adjacent zones or double back until the opening or arrival pulse changes.`;
    }

    return {
      demandFactor,
      effectiveRate: Math.round(effectiveRate),
      peoplePerMetre,
      pressure,
      estWaitSec,
      statusLabel,
      statusColor,
      insight,
      formattedHour,
    };
  }, [density, hour, bottleneckWidth, typology]);

  // Check prefers-reduced-motion once
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mq.matches) {
      setIsPlaying(false);
    }
  }, []);

  return (
    <div id="sandbox" className="scroll-mt-24">
      <div className="mb-4 flex flex-wrap items-center justify-end gap-3">
          <div
            role="group"
            aria-label="Venue typology"
            className="inline-flex border border-[#111111] bg-[#F7F7F5]"
          >
            {(['museum', 'zoo', 'concourse'] as TypologyId[]).map((id) => {
              const t = FLOORPLAN_TYPOLOGIES[id];
              const active = typologyId === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleSelectTypology(id)}
                  className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#002FA7] ${
                    active
                      ? 'bg-[#111111] text-white'
                      : 'text-[#111111] hover:bg-[#ECECE8]'
                  }`}
                >
                  {t.shortLabel}
                </button>
              );
            })}
          </div>

          <div
            role="group"
            aria-label="Map overlays"
            className="inline-flex border border-[#D4D4CE] bg-white"
          >
            <button
              type="button"
              onClick={() => setShowFlow((v) => !v)}
              aria-pressed={showFlow}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-mono whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                showFlow ? 'bg-[#002FA7] text-white' : 'text-[#4F4F4B] hover:text-[#111111]'
              }`}
            >
              <Activity className="h-3.5 w-3.5" strokeWidth={1.7} />
              Flow
            </button>
            <button
              type="button"
              onClick={() => setShowHeat((v) => !v)}
              aria-pressed={showHeat}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-mono border-l border-[#D4D4CE] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                showHeat ? 'bg-[#FF4500] text-white' : 'text-[#4F4F4B] hover:text-[#FF4500]'
              }`}
            >
              <Flame className="h-3.5 w-3.5" strokeWidth={1.7} />
              Heat
            </button>
            <button
              type="button"
              onClick={() => setShowSensing((v) => !v)}
              aria-pressed={showSensing}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-mono border-l border-[#D4D4CE] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                showSensing ? 'bg-[#111111] text-white' : 'text-[#4F4F4B] hover:text-[#111111]'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.7} />
              Sensing
            </button>
          </div>

          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => setIsPlaying((v) => !v)}
              aria-label={isPlaying ? 'Pause simulation' : 'Play simulation'}
              title={isPlaying ? 'Pause flow' : 'Play flow'}
              className="flex h-8 w-8 items-center justify-center border border-[#D4D4CE] bg-white text-[#111111] hover:border-[#111111] transition-colors cursor-pointer"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={handleReset}
              aria-label="Reset parameters"
              title="Reset sliders"
              className="flex h-8 w-8 items-center justify-center border border-[#D4D4CE] bg-white text-[#111111] hover:border-[#111111] transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

      {/* Main Drafting Sheet */}
      <div className="border border-[#111111] bg-[#FFFFFF]">
        {/* Floorplan Stage (Sculptural 3D Relief) */}
        <div className="relative w-full overflow-hidden border-b border-[#111111] bg-[#F7F7F5]">
          <SpatialSandbox3D
            typology={typology}
            density={density}
            bottleneckWidth={bottleneckWidth}
            pressure={metrics.pressure}
            effectiveRate={metrics.effectiveRate}
            showFlow={showFlow}
            showHeat={showHeat}
            showSensing={showSensing}
            isPlaying={isPlaying}
            selectedZoneId={selectedZone?.id ?? null}
            selectedSensorId={selectedSensor?.id ?? null}
            onSelectZone={(zone) => {
              setSelectedZone(zone);
              setSelectedSensor(null);
            }}
            onSelectSensor={(sensor) => {
              setSelectedSensor(sensor);
            }}
          />
        </div>

        {/* Selected Zone / Sensor Architectural Callout Bar */}
        <div className="flex flex-col gap-3 border-b border-[#D4D4CE] bg-[#FFFFFF] px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          {selectedSensor ? (
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-4 text-xs">
              <span className="font-mono font-medium text-[#002FA7] whitespace-nowrap">
                Sensor · {selectedSensor.type}
              </span>
              <span className="text-[#111111]">{selectedSensor.purpose}</span>
              <span className="text-[#4F4F4B] border-t pt-1 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-4 border-[#D4D4CE]">
                Boundary: {selectedSensor.privacyNote}
              </span>
            </div>
          ) : selectedZone ? (
            <div className="flex flex-col gap-1 md:flex-row md:items-center md:gap-4 text-xs">
              <span className="font-mono font-medium text-[#111111] whitespace-nowrap">
                {selectedZone.code} · {selectedZone.label}
              </span>
              <span className="text-[#4F4F4B]">{selectedZone.frictionNote}</span>
              <span className="text-[#002073] font-mono whitespace-nowrap md:border-l md:border-[#D4D4CE] md:pl-4">
                Leave private: {selectedZone.kind === 'private' ? '100% unsensed' : 'No identity tracking'}
              </span>
            </div>
          ) : null}

          <span className="font-mono text-[11px] text-[#4F4F4B] shrink-0">
            Click any zone or sensor
          </span>
        </div>

        {/* 3 Precision Controls */}
        <div className="grid grid-cols-1 gap-6 px-5 py-6 md:grid-cols-3 md:gap-8">
          {/* Slider 1: Footfall Density */}
          <div>
            <div className="mb-3 flex items-baseline justify-between gap-2">
              <label htmlFor="slider-density" className="font-mono text-xs text-[#111111]">
                Footfall density
              </label>
              <span className="font-mono text-sm font-medium tabular-nums text-[#111111]">
                {density} <span className="text-xs text-[#4F4F4B]">/ min</span>
              </span>
            </div>
            <input
              id="slider-density"
              type="range"
              min={15}
              max={120}
              step={1}
              value={density}
              onChange={(e) => setDensity(Number(e.target.value))}
              className="draft-slider"
            />
            <div className="mt-2 flex justify-between font-mono text-[11px] text-[#4F4F4B]">
              <span>Quiet (15)</span>
              <span>Surge (120)</span>
            </div>
          </div>

          {/* Slider 2: Peak Timing with Hourly Curve */}
          <div>
            <div className="mb-3 flex items-baseline justify-between gap-2">
              <label htmlFor="slider-hour" className="font-mono text-xs text-[#111111]">
                Peak timing
              </label>
              <span className="font-mono text-sm font-medium tabular-nums text-[#111111]">
                {metrics.formattedHour}
              </span>
            </div>
            <input
              id="slider-hour"
              type="range"
              min={9}
              max={18}
              step={1}
              value={hour}
              onChange={(e) => setHour(Number(e.target.value))}
              className="draft-slider"
            />
            {/* Compact hourly arrival demand bars */}
            <div className="mt-2.5 flex items-end gap-1 h-5" aria-hidden="true">
              {typology.hourlyDemand.map((d, idx) => {
                const barHour = idx + 9;
                const active = barHour === hour;
                return (
                  <button
                    key={barHour}
                    type="button"
                    tabIndex={-1}
                    onClick={() => setHour(barHour)}
                    style={{ height: `${Math.round((d / 1.3) * 100)}%` }}
                    className={`flex-1 transition-colors cursor-pointer ${
                      active ? 'bg-[#002FA7]' : 'bg-[#D4D4CE] hover:bg-[#9C9C92]'
                    }`}
                    title={`${String(barHour).padStart(2, '0')}:00`}
                  />
                );
              })}
            </div>
          </div>

          {/* Slider 3: Bottleneck Width */}
          <div>
            <div className="mb-3 flex items-baseline justify-between gap-2">
              <label htmlFor="slider-width" className="font-mono text-xs text-[#111111]">
                Bottleneck width
              </label>
              <span className="font-mono text-sm font-medium tabular-nums text-[#111111]">
                {bottleneckWidth.toFixed(1)} <span className="text-xs text-[#4F4F4B]">m</span>
              </span>
            </div>
            <input
              id="slider-width"
              type="range"
              min={1.0}
              max={4.5}
              step={0.1}
              value={bottleneckWidth}
              onChange={(e) => setBottleneckWidth(Number(e.target.value))}
              className="draft-slider"
            />
            <div className="mt-2 flex justify-between font-mono text-[11px] text-[#4F4F4B]">
              <span>Single pinch (1.0 m)</span>
              <span>Open span (4.5 m)</span>
            </div>
          </div>
        </div>

        {/* Live Plain-English Diagnostic Readout Box */}
        <div className="border-t border-[#111111] bg-[#EEEEEC] px-5 py-5">
          <div className="mb-4 grid grid-cols-2 gap-4 border-b border-[#D4D4CE] pb-4 sm:grid-cols-4">
            <div>
              <p className="font-mono text-[11px] text-[#4F4F4B]">Threshold flow</p>
              <p className="mt-0.5 font-mono text-lg font-medium tabular-nums text-[#111111]">
                {metrics.peoplePerMetre} <span className="text-xs font-normal text-[#4F4F4B]">p/min·m</span>
              </p>
            </div>
            <div>
              <p className="font-mono text-[11px] text-[#4F4F4B]">Effective load</p>
              <p className="mt-0.5 font-mono text-lg font-medium tabular-nums text-[#111111]">
                {metrics.effectiveRate} <span className="text-xs font-normal text-[#4F4F4B]">arrivals/min</span>
              </p>
            </div>
            <div>
              <p className="font-mono text-[11px] text-[#4F4F4B]">Estimated wait</p>
              <p className="mt-0.5 font-mono text-lg font-medium tabular-nums text-[#111111]">
                {metrics.estWaitSec === 0 ? 'None' : `~${metrics.estWaitSec} s`}
              </p>
            </div>
            <div>
              <p className="font-mono text-[11px] text-[#4F4F4B]">Flow state</p>
              <p className={`mt-0.5 font-display text-base font-semibold ${metrics.statusColor}`}>
                {metrics.statusLabel}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <p className="max-w-3xl text-[15px] leading-relaxed text-[#111111]">
              {metrics.insight}
            </p>
            <button
              type="button"
              onClick={() =>
                onRequestAudit(
                  `Sandbox context: ${typology.name} at ${metrics.formattedHour}, ${density}/min density, ${bottleneckWidth.toFixed(1)}m bottleneck (${metrics.peoplePerMetre} p/min·m, ${metrics.statusLabel}).`
                )
              }
              className="self-start md:self-center whitespace-nowrap shrink-0 border border-[#111111] bg-white px-4 py-2 text-xs font-medium text-[#111111] hover:bg-[#111111] hover:text-white transition-colors cursor-pointer"
            >
              Audit a similar space →
            </button>
          </div>
        </div>
      </div>

      {/* Honest Disclaimer */}
      <p className="mt-3 font-mono text-[11px] text-[#4F4F4B]">
        Synthetic parametric model. Not live site telemetry.
      </p>
    </div>
  );
}
