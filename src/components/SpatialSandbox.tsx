import { useEffect, useMemo, useState } from 'react';
import {
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Sun,
  Vibrate,
  Volume2,
} from 'lucide-react';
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

const INNER_FLOOR_AREA_PX = 820 * 380;

export function SpatialSandbox({ onRequestAudit }: SpatialSandboxProps) {
  const [typologyId, setTypologyId] = useState<TypologyId>('museum');
  const typology = FLOORPLAN_TYPOLOGIES[typologyId];

  const [soundLevel, setSoundLevel] = useState(52); // dB (30 to 90)
  const [lightLevel, setLightLevel] = useState(60); // % (10 to 100)
  const [hapticLevel, setHapticLevel] = useState(45); // % (0 to 100)

  const [showSound, setShowSound] = useState(true);
  const [showLight, setShowLight] = useState(true);
  const [showHaptics, setShowHaptics] = useState(true);
  const [showSensing, setShowSensing] = useState(true);
  const [isPlaying, setIsPlaying] = useState(true);

  const [selectedZone, setSelectedZone] = useState<FloorZone | null>(typology.zones[1]);
  const [selectedSensor, setSelectedSensor] = useState<SensorNode | null>(null);

  const handleSelectTypology = (nextId: TypologyId) => {
    const next = FLOORPLAN_TYPOLOGIES[nextId];
    setTypologyId(nextId);
    setSelectedZone(next.zones[1]);
    setSelectedSensor(null);
  };

  const handleReset = () => {
    setSoundLevel(52);
    setLightLevel(60);
    setHapticLevel(45);
    setShowSound(true);
    setShowLight(true);
    setShowHaptics(true);
    setShowSensing(true);
    setSelectedZone(typology.zones[1]);
    setSelectedSensor(null);
  };

  const metrics = useMemo(() => {
    const soundNorm = showSound ? (soundLevel - 30) / 60 : 0;
    const lightNorm = showLight ? (lightLevel - 10) / 90 : 0;
    const hapticNorm = showHaptics ? hapticLevel / 100 : 0;

    const activeNames: string[] = [];
    if (showSound) activeNames.push('Sound');
    if (showLight) activeNames.push('Light');
    if (showHaptics) activeNames.push('Haptics');

    const activeCount = activeNames.length;
    const combinedLoad =
      activeCount === 0
        ? 0
        : (soundNorm * 0.42 + lightNorm * 0.3 + hapticNorm * 0.28) /
          Math.max(0.42, (showSound ? 0.42 : 0) + (showLight ? 0.3 : 0) + (showHaptics ? 0.28 : 0));

    const unsensedPct = Math.round(
      ((typology.privacyZone.w * typology.privacyZone.h) / INNER_FLOOR_AREA_PX) * 100
    );

    let sensoryBand = 'Ambient baseline';
    let bandColor = 'text-[#002073]';
    let insight = '';

    if (activeCount === 0) {
      sensoryBand = 'Passive space';
      bandColor = 'text-[#4F4F4B]';
      insight = `All active sensory cues are switched off inside this ${typology.shortLabel.toLowerCase()}. Toggle Sound, Light, or Haptics to test how lightweight ambient feedback shapes curiosity while keeping ${unsensedPct}% of the floorplan unsensed.`;
    } else if (combinedLoad < 0.34) {
      sensoryBand = 'Calm';
      bandColor = 'text-[#002073]';
      insight = `Subtle cues (${soundLevel} dB sound, ${lightLevel}% light, ${hapticLevel}% haptic pulse) invite quiet pausing without overwhelming sensitive visitors. Every reading relies on anonymous ambient proxies while ${unsensedPct}% of the venue stays completely unsensed.`;
    } else if (combinedLoad < 0.64) {
      sensoryBand = 'Engaging';
      bandColor = 'text-[#111111]';
      insight = `Balanced ambient cues keep attention anchored near the focal plinth and threshold while remaining comfortable for repeat dwell. Pair ${activeNames.join(', ').toLowerCase()} with clear physical signage so visitors know they can step into the unsensed sanctuary zone at any time.`;
    } else if (combinedLoad < 0.82) {
      sensoryBand = 'Stimulating';
      bandColor = 'text-[#002FA7]';
      insight = `Sensory intensity is building across the floorplan (${soundLevel} dB, ${lightLevel}% light, ${hapticLevel}% haptics). Before commissioning permanent hardware, test whether visitors linger longer by softening one modality rather than raising all three together.`;
    } else {
      sensoryBand = 'High sensory load';
      bandColor = 'text-[#002FA7]';
      insight = `At this combined output, sound, light, and tactile feedback risk fatiguing visitors or pulling attention away from the cultural space itself. Prototype lower dB ceilings and quieter transitions, keeping ${unsensedPct}% of the space genuinely calm and sensor-free.`;
    }

    return {
      activeLabel: activeCount === 0 ? 'None' : activeNames.join(' · '),
      unsensedPct,
      sensoryBand,
      bandColor,
      insight,
    };
  }, [soundLevel, lightLevel, hapticLevel, showSound, showLight, showHaptics, typology]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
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
          aria-label="Sensory overlays"
          className="inline-flex border border-[#D4D4CE] bg-white"
        >
          <button
            type="button"
            onClick={() => setShowSound((v) => !v)}
            aria-pressed={showSound}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-mono whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              showSound ? 'bg-[#002FA7] text-white' : 'text-[#4F4F4B] hover:text-[#111111]'
            }`}
          >
            <Volume2 className="h-3.5 w-3.5" strokeWidth={1.7} />
            Sound
          </button>
          <button
            type="button"
            onClick={() => setShowLight((v) => !v)}
            aria-pressed={showLight}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-mono border-l border-[#D4D4CE] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              showLight ? 'bg-[#FF4500] text-white' : 'text-[#4F4F4B] hover:text-[#FF4500]'
            }`}
          >
            <Sun className="h-3.5 w-3.5" strokeWidth={1.7} />
            Light
          </button>
          <button
            type="button"
            onClick={() => setShowHaptics((v) => !v)}
            aria-pressed={showHaptics}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-mono border-l border-[#D4D4CE] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              showHaptics ? 'bg-[#002073] text-white' : 'text-[#4F4F4B] hover:text-[#111111]'
            }`}
          >
            <Vibrate className="h-3.5 w-3.5" strokeWidth={1.7} />
            Haptics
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
            title={isPlaying ? 'Pause animation' : 'Play animation'}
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
        {/* Sculptural 3D Sensory Stage */}
        <div className="relative w-full overflow-hidden border-b border-[#111111] bg-[#F7F7F5]">
          <SpatialSandbox3D
            typology={typology}
            soundLevel={soundLevel}
            lightLevel={lightLevel}
            hapticLevel={hapticLevel}
            showSound={showSound}
            showLight={showLight}
            showHaptics={showHaptics}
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

        {/* Selected Zone / Sensor Callout Bar */}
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
                Consent: {selectedZone.kind === 'private' ? '100% unsensed' : 'Anonymous proxies only'}
              </span>
            </div>
          ) : null}

          <span className="font-mono text-[11px] text-[#4F4F4B] shrink-0">
            Click any zone or sensor
          </span>
        </div>

        {/* 3 Sensory Parameter Sliders */}
        <div className="grid grid-cols-1 gap-6 px-5 py-6 md:grid-cols-3 md:gap-8">
          {/* Slider 1: Sound level */}
          <div>
            <div className="mb-3 flex items-baseline justify-between gap-2">
              <label htmlFor="slider-sound" className="font-mono text-xs text-[#111111]">
                Sound level
              </label>
              <span className="font-mono text-sm font-medium tabular-nums text-[#111111]">
                {soundLevel} <span className="text-xs text-[#4F4F4B]">dB</span>
              </span>
            </div>
            <input
              id="slider-sound"
              type="range"
              min={30}
              max={90}
              step={1}
              value={soundLevel}
              onChange={(e) => {
                setSoundLevel(Number(e.target.value));
                if (!showSound) setShowSound(true);
              }}
              className="draft-slider"
            />
            <div className="mt-2 flex justify-between font-mono text-[11px] text-[#4F4F4B]">
              <span>Hushed (30 dB)</span>
              <span>Loud (90 dB)</span>
            </div>
          </div>

          {/* Slider 2: Light intensity */}
          <div>
            <div className="mb-3 flex items-baseline justify-between gap-2">
              <label htmlFor="slider-light" className="font-mono text-xs text-[#111111]">
                Light intensity
              </label>
              <span className="font-mono text-sm font-medium tabular-nums text-[#111111]">
                {lightLevel} <span className="text-xs text-[#4F4F4B]">%</span>
              </span>
            </div>
            <input
              id="slider-light"
              type="range"
              min={10}
              max={100}
              step={1}
              value={lightLevel}
              onChange={(e) => {
                setLightLevel(Number(e.target.value));
                if (!showLight) setShowLight(true);
              }}
              className="draft-slider"
            />
            <div className="mt-2 flex justify-between font-mono text-[11px] text-[#4F4F4B]">
              <span>Low wash (10%)</span>
              <span>Bright pool (100%)</span>
            </div>
          </div>

          {/* Slider 3: Haptic response */}
          <div>
            <div className="mb-3 flex items-baseline justify-between gap-2">
              <label htmlFor="slider-haptics" className="font-mono text-xs text-[#111111]">
                Haptic response
              </label>
              <span className="font-mono text-sm font-medium tabular-nums text-[#111111]">
                {hapticLevel} <span className="text-xs text-[#4F4F4B]">%</span>
              </span>
            </div>
            <input
              id="slider-haptics"
              type="range"
              min={0}
              max={100}
              step={1}
              value={hapticLevel}
              onChange={(e) => {
                setHapticLevel(Number(e.target.value));
                if (!showHaptics) setShowHaptics(true);
              }}
              className="draft-slider"
            />
            <div className="mt-2 flex justify-between font-mono text-[11px] text-[#4F4F4B]">
              <span>Off (0%)</span>
              <span>Strong pulse (100%)</span>
            </div>
          </div>
        </div>

        {/* Live Plain-English Sensory & Consent Readout Box */}
        <div className="border-t border-[#111111] bg-[#EEEEEC] px-5 py-5">
          <div className="mb-4 grid grid-cols-2 gap-4 border-b border-[#D4D4CE] pb-4 sm:grid-cols-4">
            <div>
              <p className="font-mono text-[11px] text-[#4F4F4B]">Data capture</p>
              <p className="mt-0.5 font-display text-base font-semibold text-[#111111]">
                Anonymous proxies
              </p>
            </div>
            <div>
              <p className="font-mono text-[11px] text-[#4F4F4B]">Sensory band</p>
              <p className={`mt-0.5 font-display text-base font-semibold ${metrics.bandColor}`}>
                {metrics.sensoryBand}
              </p>
            </div>
            <div>
              <p className="font-mono text-[11px] text-[#4F4F4B]">Active cues</p>
              <p className="mt-0.5 font-mono text-sm font-medium text-[#111111]">
                {metrics.activeLabel}
              </p>
            </div>
            <div>
              <p className="font-mono text-[11px] text-[#4F4F4B]">Unsensed area</p>
              <p className="mt-0.5 font-mono text-lg font-medium tabular-nums text-[#111111]">
                {metrics.unsensedPct}
                <span className="text-xs font-normal text-[#4F4F4B]">%</span>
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
                  `Sensory sandbox context: ${typology.name}, ${soundLevel} dB sound, ${lightLevel}% light, ${hapticLevel}% haptics (${metrics.sensoryBand}, ${metrics.unsensedPct}% unsensed sanctuary area).`
                )
              }
              className="self-start md:self-center whitespace-nowrap shrink-0 border border-[#111111] bg-white px-4 py-2 text-xs font-medium text-[#111111] hover:bg-[#111111] hover:text-white transition-colors cursor-pointer"
            >
              Explore a prototype →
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
