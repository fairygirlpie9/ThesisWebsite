import { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { THESIS_PILLARS, type ThesisPillar } from '../data/siteData';
import { useReveal } from '../hooks/useReveal';

const MAP_W = 1120;
const MAP_H = 480;
const CENTER_X = MAP_W / 2;
const CENTER_Y = MAP_H / 2;

const NODE_POSITIONS: Record<ThesisPillar['id'], { x: number; y: number; code: string; curveCx: number; curveCy: number }> = {
  spatial: { x: 220, y: 122, code: '01', curveCx: 390, curveCy: 148 },
  governance: { x: 900, y: 122, code: '02', curveCx: 730, curveCy: 148 },
  flow: { x: 220, y: 358, code: '03', curveCx: 390, curveCy: 332 },
  sensing: { x: 900, y: 358, code: '04', curveCx: 730, curveCy: 332 },
};

const CROSS_LINKS: Array<[ThesisPillar['id'], ThesisPillar['id']]> = [
  ['spatial', 'governance'],
  ['spatial', 'flow'],
  ['governance', 'sensing'],
  ['flow', 'sensing'],
];

export function ThesisMap() {
  const [activeId, setActiveId] = useState<ThesisPillar['id']>('spatial');
  const active = THESIS_PILLARS.find((p) => p.id === activeId) ?? THESIS_PILLARS[0];
  const activeMeta = NODE_POSITIONS[active.id];
  const reveal = useReveal<HTMLElement>();

  return (
    <section
      id="thesis-map"
      ref={reveal.ref}
      className={`scroll-mt-24 border-t border-[#111111] py-16 lg:py-20 ${reveal.className}`}
    >
      <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-expanded text-[clamp(2rem,4vw,3.4rem)] font-semibold leading-[0.98] tracking-[-0.03em] text-[#111111] [text-wrap:balance]">
            Living thesis map
          </h2>
          <p className="mt-3 max-w-2xl text-[15px] sm:text-base leading-relaxed text-[#4F4F4B]">
            Select any research pillar on the diagram to read its claim, open question, methods, and consent boundary below.
          </p>
        </div>
      </div>

      {/* Unified Full-Width Architectural Diagram + Breakdown Underneath */}
      <div className="border-[1.5px] border-[#111111] bg-[#FFFFFF]">
        {/* Expansive Full-Width Interactive SVG Constellation */}
        <div className="relative w-full drafting-cad-grid overflow-hidden">
          <div className="relative aspect-[1120/480] w-full min-h-[300px]">
            <svg
              viewBox={`0 0 ${MAP_W} ${MAP_H}`}
              className="h-full w-full"
              role="img"
              aria-label="Interactive thesis map linking Public realm as interface to four doctoral research pillars"
            >
              {/* Concentric architectural orbital rings */}
              <circle cx={CENTER_X} cy={CENTER_Y} r="138" fill="none" stroke="#111111" strokeWidth="0.9" strokeOpacity="0.1" />
              <circle cx={CENTER_X} cy={CENTER_Y} r="236" fill="none" stroke="#111111" strokeWidth="0.8" strokeOpacity="0.08" strokeDasharray="3 5" />
              <circle cx={CENTER_X} cy={CENTER_Y} r="364" fill="none" stroke="#111111" strokeWidth="0.7" strokeOpacity="0.06" />

              {/* Subtle axis reference hairlines */}
              <line x1={CENTER_X} y1={22} x2={CENTER_X} y2={MAP_H - 22} stroke="#111111" strokeOpacity="0.1" strokeDasharray="4 6" />
              <line x1={32} y1={CENTER_Y} x2={MAP_W - 32} y2={CENTER_Y} stroke="#111111" strokeOpacity="0.1" strokeDasharray="4 6" />

              {/* Perimeter compass tick marks */}
              {[
                [CENTER_X, 22, CENTER_X, 34],
                [CENTER_X, MAP_H - 34, CENTER_X, MAP_H - 22],
                [32, CENTER_Y, 44, CENTER_Y],
                [MAP_W - 44, CENTER_Y, MAP_W - 32, CENTER_Y],
              ].map(([x1, y1, x2, y2], idx) => (
                <line key={idx} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#111111" strokeWidth="1.2" strokeOpacity="0.35" />
              ))}

              {/* Subtle secondary links between neighbouring pillars */}
              {CROSS_LINKS.map(([aId, bId]) => {
                const a = NODE_POSITIONS[aId];
                const b = NODE_POSITIONS[bId];
                const touchesActive = aId === activeId || bId === activeId;
                return (
                  <line
                    key={`${aId}-${bId}`}
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke={touchesActive ? '#002FA7' : '#111111'}
                    strokeWidth={touchesActive ? 1.2 : 0.8}
                    strokeOpacity={touchesActive ? 0.28 : 0.12}
                    strokeDasharray="5 7"
                  />
                );
              })}

              {/* Primary curved vectors from central hub to each pillar */}
              {THESIS_PILLARS.map((pillar) => {
                const isSelected = pillar.id === activeId;
                const pos = NODE_POSITIONS[pillar.id];
                const pathD = `M ${CENTER_X} ${CENTER_Y} Q ${pos.curveCx} ${pos.curveCy} ${pos.x} ${pos.y}`;
                return (
                  <g key={`vec-${pillar.id}`}>
                    <path
                      d={pathD}
                      fill="none"
                      stroke={isSelected ? '#002FA7' : '#111111'}
                      strokeWidth={isSelected ? 3 : 1.4}
                      strokeOpacity={isSelected ? 1 : 0.35}
                      className="transition-all duration-300"
                    />
                    {isSelected && (
                      <circle
                        cx={(CENTER_X + pos.curveCx * 2 + pos.x) / 4}
                        cy={(CENTER_Y + pos.curveCy * 2 + pos.y) / 4}
                        r="4.5"
                        fill="#002FA7"
                      />
                    )}
                  </g>
                );
              })}

              {/* Central Ink Anchor Hub */}
              <g transform={`translate(${CENTER_X}, ${CENTER_Y})`}>
                <circle cx="0" cy="0" r="90" fill="#111111" opacity="0.06" />
                <circle cx="0" cy="0" r="78" fill="#111111" stroke="#111111" strokeWidth="2" />
                <circle cx="0" cy="0" r="68" fill="none" stroke="#FFFFFF" strokeWidth="0.7" strokeOpacity="0.28" strokeDasharray="3 4" />
                <text x="0" y="-12" textAnchor="middle" className="fill-[#FFFFFF]/70 font-mono text-[11px] tracking-[0.06em]">
                  CORE THESIS
                </text>
                <text x="0" y="8" textAnchor="middle" className="fill-white font-display text-[17px] font-semibold">
                  Public realm
                </text>
                <text x="0" y="28" textAnchor="middle" className="fill-white font-display text-[17px] font-semibold">
                  as interface
                </text>
              </g>

              {/* Interactive Pillar Nodes */}
              {THESIS_PILLARS.map((pillar) => {
                const isSelected = pillar.id === activeId;
                const pos = NODE_POSITIONS[pillar.id];
                const lines = pillar.shortTitle.split('\n');
                const boxW = 304;
                const boxH = 114;

                return (
                  <g
                    key={pillar.id}
                    transform={`translate(${pos.x}, ${pos.y})`}
                    role="button"
                    tabIndex={0}
                    aria-pressed={isSelected}
                    onClick={() => setActiveId(pillar.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setActiveId(pillar.id);
                      }
                    }}
                    className="group cursor-pointer outline-none focus-visible:[&>.node-card]:stroke-[#002FA7] focus-visible:[&>.node-card]:stroke-[3]"
                  >
                    {/* Subtle architectural offset shadow */}
                    <rect
                      x={-boxW / 2 + (isSelected ? 7 : 4)}
                      y={-boxH / 2 + (isSelected ? 7 : 4)}
                      width={boxW}
                      height={boxH}
                      fill={isSelected ? '#111111' : '#111111'}
                      opacity={isSelected ? 0.16 : 0.06}
                    />
                    <rect
                      className="node-card transition-colors duration-200"
                      x={-boxW / 2}
                      y={-boxH / 2}
                      width={boxW}
                      height={boxH}
                      fill={isSelected ? '#002FA7' : '#FFFFFF'}
                      stroke="#111111"
                      strokeWidth={isSelected ? 2 : 1.6}
                    />
                    {/* Top micro header inside node: index + status */}
                    <text
                      x={-boxW / 2 + 20}
                      y={-boxH / 2 + 26}
                      textAnchor="start"
                      className={`font-mono text-[12px] font-medium ${
                        isSelected ? 'fill-white/80' : 'fill-[#4F4F4B]'
                      }`}
                    >
                      {pos.code}
                    </text>
                    <text
                      x={boxW / 2 - 20}
                      y={-boxH / 2 + 26}
                      textAnchor="end"
                      className={`font-mono text-[12px] ${
                        isSelected ? 'fill-white/85' : 'fill-[#4F4F4B]'
                      }`}
                    >
                      {pillar.status}
                    </text>
                    {/* Crisp hairline divider inside node */}
                    <line
                      x1={-boxW / 2 + 20}
                      y1={-boxH / 2 + 38}
                      x2={boxW / 2 - 20}
                      y2={-boxH / 2 + 38}
                      stroke={isSelected ? '#FFFFFF' : '#111111'}
                      strokeOpacity={isSelected ? 0.25 : 0.14}
                      strokeWidth="1"
                    />
                    {/* Pillar Title */}
                    <text
                      x={-boxW / 2 + 20}
                      y={lines.length > 1 ? 8 : 20}
                      textAnchor="start"
                      className={`font-display text-[21px] font-semibold ${
                        isSelected ? 'fill-white' : 'fill-[#111111]'
                      }`}
                    >
                      {lines[0]}
                    </text>
                    {lines[1] && (
                      <text
                        x={-boxW / 2 + 20}
                        y={32}
                        textAnchor="start"
                        className={`font-display text-[21px] font-semibold ${
                          isSelected ? 'fill-white' : 'fill-[#111111]'
                        }`}
                      >
                        {lines[1]}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Full-Width Breakdown Panel directly beneath the map */}
        <div className="border-t-[1.5px] border-[#111111] bg-[#F7F7F5] p-6 sm:p-8 lg:p-10">
          <div className="flex flex-col gap-4 border-b border-[#D4D4CE] pb-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="font-mono text-xs text-[#002FA7] font-medium">
                Pillar {activeMeta.code} · {active.status}
              </p>
              <h3 className="mt-1.5 font-display text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#111111]">
                {active.title}
              </h3>
            </div>
            <a
              href="#services"
              className="inline-flex items-center gap-1.5 self-start sm:self-auto text-sm font-medium text-[#111111] underline underline-offset-4 hover:text-[#002FA7] transition-colors"
            >
              <span>{active.linkedOffer}</span>
              <ArrowUpRight className="h-4 w-4" />
            </a>
          </div>

          <div className="mt-7 grid grid-cols-1 gap-8 md:grid-cols-12">
            <div className="md:col-span-5">
              <p className="font-mono text-xs text-[#4F4F4B]">Working claim</p>
              <p className="mt-2 text-base sm:text-[17px] leading-relaxed text-[#111111]">
                {active.claim}
              </p>
            </div>

            <div className="md:col-span-3 md:border-l md:border-[#D4D4CE] md:pl-7">
              <p className="font-mono text-xs text-[#4F4F4B]">Open question</p>
              <p className="mt-2 text-sm sm:text-[15px] font-medium leading-relaxed text-[#111111]">
                {active.keyQuestion}
              </p>
            </div>

            <div className="md:col-span-2 md:border-l md:border-[#D4D4CE] md:pl-6">
              <p className="font-mono text-xs text-[#4F4F4B]">Methods</p>
              <p className="mt-2 text-sm leading-relaxed text-[#4F4F4B]">
                {active.methods}
              </p>
            </div>

            <div className="md:col-span-2 md:border-l md:border-[#D4D4CE] md:pl-6">
              <p className="font-mono text-xs text-[#002073]">Consent boundary</p>
              <p className="mt-2 text-sm leading-relaxed text-[#002073]">
                {active.consentBoundary}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
