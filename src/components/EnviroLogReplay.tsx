import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  FileText,
  Pause,
  Play,
  RotateCcw,
  StepForward,
} from 'lucide-react';
import {
  ENVIRO_CSV_HEADER,
  ENVIRO_LOG_META,
  ENVIRO_LOG_PDF,
  ENVIRO_LOG_ROWS,
  formatLogCsvRow,
  type EnviroLogRow,
  type LogLocation,
} from '../data/enviroLogData';

type FilterScope = 'all' | LogLocation;
type SpeedOption = 1 | 4 | 10;

interface ChannelConfig {
  key: 'tempCorrectedC' | 'lightLux' | 'humidityPct';
  label: string;
  unit: string;
  color: string;
  format: (v: number) => string;
}

const CHANNELS: ChannelConfig[] = [
  {
    key: 'tempCorrectedC',
    label: 'Temp (corrected)',
    unit: '°C',
    color: '#002FA7',
    format: (v) => v.toFixed(2),
  },
  {
    key: 'lightLux',
    label: 'Light',
    unit: 'lux',
    color: '#D97706',
    format: (v) => v.toFixed(1),
  },
  {
    key: 'humidityPct',
    label: 'Humidity',
    unit: '%',
    color: '#0F6B46',
    format: (v) => v.toFixed(1),
  },
];

function buildSparkPath(
  rows: EnviroLogRow[],
  limitIdx: number,
  channel: ChannelConfig,
  width: number,
  height: number
): { path: string; lastX: number; lastY: number } {
  if (rows.length === 0) return { path: '', lastX: 0, lastY: height / 2 };

  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < rows.length; i++) {
    const v = rows[i][channel.key];
    if (v < min) min = v;
    if (v > max) max = v;
  }
  const span = Math.max(max - min, 0.001);
  const padY = 8;
  const usableH = height - padY * 2;
  const denom = Math.max(rows.length - 1, 1);

  const end = Math.min(limitIdx, rows.length - 1);
  let d = '';
  let lastX = 0;
  let lastY = height / 2;

  for (let i = 0; i <= end; i++) {
    const x = (i / denom) * width;
    const norm = (rows[i][channel.key] - min) / span;
    const y = padY + (1 - norm) * usableH;
    d += i === 0 ? `M ${x.toFixed(1)} ${y.toFixed(1)}` : ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
    lastX = x;
    lastY = y;
  }

  return { path: d, lastX, lastY };
}

export function EnviroLogReplay() {
  const [scope, setScope] = useState<FilterScope>('all');
  const [speed, setSpeed] = useState<SpeedOption>(4);
  const [playing, setPlaying] = useState(false);
  const [hasAutoStarted, setHasAutoStarted] = useState(false);
  const [cursor, setCursor] = useState(0);
  const [typedChars, setTypedChars] = useState(0);
  const [copied, setCopied] = useState(false);

  const sectionRef = useRef<HTMLElement | null>(null);
  const terminalRef = useRef<HTMLDivElement | null>(null);

  const filteredRows = useMemo(() => {
    if (scope === 'all') return ENVIRO_LOG_ROWS;
    return ENVIRO_LOG_ROWS.filter((row) => row.location === scope);
  }, [scope]);

  // Start gentle live replay once the reader scrolls this panel into view
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || hasAutoStarted) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setHasAutoStarted(true);
      setCursor(Math.max(0, filteredRows.length - 1));
      setTypedChars(999);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setHasAutoStarted(true);
          setCursor(0);
          setPlaying(true);
          observer.disconnect();
        }
      },
      { threshold: 0.25 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [hasAutoStarted, filteredRows.length]);

  useEffect(() => {
    setCursor((prev) => Math.min(prev, Math.max(0, filteredRows.length - 1)));
  }, [filteredRows.length]);

  const activeRow = filteredRows[cursor] ?? null;
  const activeCsvLine = activeRow ? formatLogCsvRow(activeRow) : '';

  // Typewriter reveal for the active line while playing
  useEffect(() => {
    if (!activeRow) return;
    if (!playing) {
      setTypedChars(activeCsvLine.length);
      return;
    }

    setTypedChars(0);
    const totalLen = activeCsvLine.length;
    const rowIntervalMs = speed === 1 ? 680 : speed === 4 ? 220 : 95;
    const stepMs = 24;
    const charsPerTick = Math.max(2, Math.ceil((totalLen / rowIntervalMs) * stepMs));

    const timer = window.setInterval(() => {
      setTypedChars((prev) => {
        if (prev >= totalLen) return totalLen;
        return Math.min(totalLen, prev + charsPerTick);
      });
    }, stepMs);

    return () => window.clearInterval(timer);
  }, [activeRow, activeCsvLine, playing, speed]);

  // Advance playhead row by row
  useEffect(() => {
    if (!playing || filteredRows.length === 0) return;

    const rowIntervalMs = speed === 1 ? 760 : speed === 4 ? 260 : 110;
    const timer = window.setTimeout(() => {
      setCursor((prev) => {
        if (prev >= filteredRows.length - 1) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, rowIntervalMs);

    return () => window.clearTimeout(timer);
  }, [playing, cursor, speed, filteredRows.length]);

  // Auto-scroll strictly inside the terminal pane
  useEffect(() => {
    const el = terminalRef.current;
    if (!el || !playing) return;
    el.scrollTop = el.scrollHeight;
  }, [cursor, playing]);

  const switchScope = (nextScope: FilterScope) => {
    setScope(nextScope);
    setCursor(0);
    setTypedChars(0);
    setPlaying(true);
  };

  const handleTogglePlay = () => {
    if (cursor >= filteredRows.length - 1 && !playing) {
      setCursor(0);
      setTypedChars(0);
      setPlaying(true);
      return;
    }
    setPlaying((v) => !v);
  };

  const handleCopySlice = async () => {
    const slice = filteredRows.slice(0, cursor + 1);
    const csv = [ENVIRO_CSV_HEADER, ...slice.map(formatLogCsvRow)].join('\n');
    try {
      await navigator.clipboard.writeText(csv);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard permission errors silently
    }
  };

  const visibleStart = Math.max(0, cursor - 11);
  const visibleRows = filteredRows.slice(visibleStart, cursor + 1);
  const activeMeta = activeRow ? ENVIRO_LOG_META[activeRow.location] : null;

  return (
    <section
      ref={sectionRef}
      id="raw-log-replay"
      className="py-16 border-b border-[#111111]"
    >
      {/* Header Row */}
      <div className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 className="font-semi-expanded text-2xl sm:text-3xl font-bold tracking-tight text-[#111111]">
            Raw field log playback
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#4F4F4B]">
            Actual Raspberry Pi CSV from Crystal Palace Park. Gas oxidising omitted as uncalibrated readings proved unreliable.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopySlice}
            className="inline-flex items-center gap-1.5 border border-[#111111] bg-[#FFFFFF] px-3.5 py-2 font-mono text-xs text-[#111111] hover:bg-[#EAEAE6] transition-colors cursor-pointer whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#0F6B46]" />
                Copied {cursor + 1} rows
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy CSV slice
              </>
            )}
          </button>

          <a
            href={ENVIRO_LOG_PDF}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 border border-[#111111] bg-[#FFFFFF] px-3.5 py-2 font-mono text-xs text-[#111111] hover:bg-[#111111] hover:text-[#F7F7F5] transition-colors whitespace-nowrap"
          >
            <FileText className="h-3.5 w-3.5" />
            Raw log PDF
          </a>
        </div>
      </div>

      {/* Main Instrument Frame */}
      <div className="border border-[#111111] bg-[#FFFFFF]">
        {/* Location Filter + Playback Transport Strip */}
        <div className="flex flex-col gap-3 border-b border-[#111111] bg-[#F7F7F5] p-4 lg:flex-row lg:items-center lg:justify-between">
          {/* Site Tabs */}
          <div
            role="tablist"
            aria-label="Filter raw log by site"
            className="flex flex-wrap border border-[#111111] bg-[#FFFFFF]"
          >
            {(
              [
                { id: 'all', label: 'All (259)' },
                { id: 'pony_farm', label: 'Pony farm' },
                { id: 'dinosaurs', label: 'Dinosaurs' },
                { id: 'terraces', label: 'Terraces' },
              ] as const
            ).map((tab) => {
              const active = scope === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => switchScope(tab.id)}
                  className={`px-3 py-1.5 font-mono text-[11px] whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#111111] text-[#F7F7F5]'
                      : 'text-[#111111] hover:bg-[#EAEAE6]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Transport Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleTogglePlay}
              className="inline-flex items-center gap-1.5 bg-[#002FA7] px-3.5 py-1.5 font-mono text-[11px] font-medium text-white hover:bg-[#FF4500] transition-colors cursor-pointer whitespace-nowrap"
            >
              {playing ? (
                <>
                  <Pause className="h-3.5 w-3.5" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  {cursor >= filteredRows.length - 1 ? 'Replay' : 'Play'}
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setCursor((prev) => Math.min(filteredRows.length - 1, prev + 1));
              }}
              aria-label="Step forward one reading"
              className="inline-flex h-8 w-8 items-center justify-center border border-[#111111] bg-[#FFFFFF] text-[#111111] hover:bg-[#EAEAE6] transition-colors cursor-pointer"
            >
              <StepForward className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                setCursor(0);
                setTypedChars(0);
                setPlaying(true);
              }}
              aria-label="Restart log replay"
              className="inline-flex h-8 w-8 items-center justify-center border border-[#111111] bg-[#FFFFFF] text-[#111111] hover:bg-[#EAEAE6] transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>

            <div className="flex border border-[#111111] bg-[#FFFFFF]">
              {([1, 4, 10] as SpeedOption[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSpeed(s)}
                  className={`px-2.5 py-1.5 font-mono text-[11px] cursor-pointer transition-colors ${
                    speed === s
                      ? 'bg-[#111111] text-[#F7F7F5]'
                      : 'text-[#4F4F4B] hover:bg-[#EAEAE6]'
                  }`}
                >
                  {s}×
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Synchronized Multi-Channel Oscilloscope Sparklines */}
        <div className="grid grid-cols-1 border-b border-[#111111] sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#D4D4CE]">
          {CHANNELS.map((ch) => {
            const val = activeRow ? activeRow[ch.key] : 0;
            const spark = buildSparkPath(filteredRows, cursor, ch, 260, 60);

            return (
              <div key={ch.key} className="p-4 sm:p-5 bg-[#FFFFFF]">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-mono text-[11px] text-[#4F4F4B]">
                    {ch.label}
                  </span>
                  <span className="font-mono text-sm font-semibold tabular-nums text-[#111111]">
                    {ch.format(val)}{' '}
                    <span className="text-[11px] font-normal text-[#4F4F4B]">
                      {ch.unit}
                    </span>
                  </span>
                </div>

                <svg
                  viewBox="0 0 260 60"
                  className="mt-2.5 h-15 w-full overflow-visible"
                  aria-hidden="true"
                >
                  <line
                    x1="0"
                    y1="30"
                    x2="260"
                    y2="30"
                    stroke="#EAEAE6"
                    strokeWidth="1"
                  />
                  {spark.path && (
                    <path
                      d={spark.path}
                      fill="none"
                      stroke={ch.color}
                      strokeWidth="1.75"
                      strokeLinejoin="round"
                    />
                  )}
                  <circle
                    cx={spark.lastX}
                    cy={spark.lastY}
                    r="3.2"
                    fill={ch.color}
                  />
                </svg>
              </div>
            );
          })}
        </div>

        {/* Scrubber & Current Context Caption */}
        <div className="border-b border-[#D4D4CE] bg-[#F7F7F5] px-4 py-3 sm:px-6">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between font-mono text-[11px] text-[#4F4F4B] mb-2 min-h-[1.25rem]">
            <span className="tabular-nums text-[#111111] shrink-0">
              Row {String(cursor + 1).padStart(3, '0')} / {filteredRows.length}
              {activeMeta ? ` · ${activeMeta.label}` : ''}
            </span>
            <span className="sm:truncate sm:text-right">
              {activeMeta?.note ?? 'Select a recording site'}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={Math.max(0, filteredRows.length - 1)}
            value={cursor}
            aria-label="Scrub through Enviro+ log rows"
            onChange={(e) => {
              setPlaying(false);
              setCursor(Number(e.target.value));
            }}
            className="draft-slider"
          />
        </div>

        {/* Crisp Architectural Raw Terminal Stream (fixed height to prevent layout shift) */}
        <div
          ref={terminalRef}
          className="h-[340px] overflow-x-auto overflow-y-auto bg-[#111111] p-4 sm:p-6 font-mono text-[11px] sm:text-xs leading-relaxed text-[#E7E7E2]"
        >
          <div className="mb-3 flex items-center justify-between gap-4 border-b border-white/15 pb-2 text-[#A8A8A0]">
            <span>$ tail -f enviro_log.csv</span>
            <span>
              {activeRow
                ? `cpu ${activeRow.cpuTempC.toFixed(1)}°C · pressure ${activeRow.pressureHpa.toFixed(1)} hPa`
                : ''}
            </span>
          </div>

          <div className="min-w-[740px] whitespace-pre text-[#8E8E86] mb-1">
            {`#   ${ENVIRO_CSV_HEADER}`}
          </div>

          <div className="min-w-[740px] space-y-0.5">
            {visibleRows.map((row, i) => {
              const globalIdx = visibleStart + i;
              const isActive = globalIdx === cursor;
              const line = formatLogCsvRow(row);
              const displayed = isActive ? line.slice(0, typedChars) : line;

              return (
                <div
                  key={`${row.timestamp}-${globalIdx}`}
                  className={`flex items-center gap-3 px-1.5 py-0.5 whitespace-pre transition-colors ${
                    isActive ? 'bg-white/10 text-[#FFFFFF]' : 'text-[#D4D4CE]'
                  }`}
                >
                  <span className="w-7 shrink-0 text-right tabular-nums text-[#7C7C74]">
                    {String(globalIdx + 1).padStart(3, '0')}
                  </span>
                  <span>
                    {displayed}
                    {isActive && playing && typedChars < line.length && (
                      <span className="ml-0.5 inline-block h-3.5 w-1.5 align-middle bg-[#FF4500]" />
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
