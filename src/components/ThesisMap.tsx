import { useState } from 'react';
import { THESIS_PILLARS, type ThesisPillar } from '../data/siteData';
import { useReveal } from '../hooks/useReveal';

export function ThesisMap() {
  const [activeId, setActiveId] = useState<ThesisPillar['id']>('spatial');
  const active = THESIS_PILLARS.find((p) => p.id === activeId) ?? THESIS_PILLARS[0];
  const reveal = useReveal<HTMLElement>();

  const centerX = 450;
  const centerY = 215;

  return (
    <section
      id="thesis-map"
      ref={reveal.ref}
      className={`scroll-mt-24 border-t border-[#111111] py-20 lg:py-24 ${reveal.className}`}
    >
      <div className="mb-10">
        <h2 className="font-expanded text-[clamp(2rem,4vw,3.4rem)] font-semibold leading-[0.98] tracking-[-0.03em] text-[#111111] [text-wrap:balance]">
          Living thesis map
        </h2>
      </div>

      {/* Main Asymmetric Architecture: Graph left/top, Editorial Dossier right/bottom */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch">
        {/* Interactive Node Graph Canvas */}
        <div className="lg:col-span-7 border-[1.5px] border-[#111111] bg-white drafting-cad-grid flex flex-col justify-center">
          <div className="relative aspect-[900/430] w-full">
            <svg
              viewBox="0 0 900 430"
              className="h-full w-full"
              role="img"
              aria-label="Interactive thesis map linking Public realm as interface to four doctoral research pillars"
            >
              {/* Subtle reference crosshair */}
              <line x1={centerX} y1={24} x2={centerX} y2={406} stroke="#111111" strokeOpacity="0.08" strokeDasharray="4 4" />
              <line x1={24} y1={centerY} x2={876} y2={centerY} stroke="#111111" strokeOpacity="0.08" strokeDasharray="4 4" />

              {/* Connection vectors from centre hub to each node */}
              {THESIS_PILLARS.map((pillar) => {
                const isSelected = pillar.id === activeId;
                return (
                  <line
                    key={`line-${pillar.id}`}
                    x1={centerX}
                    y1={centerY}
                    x2={pillar.nodeX}
                    y2={pillar.nodeY}
                    stroke={isSelected ? '#002FA7' : '#111111'}
                    strokeWidth={isSelected ? 2.4 : 1.2}
                    strokeOpacity={isSelected ? 1 : 0.45}
                  />
                );
              })}

              {/* Central Anchor Hub */}
              <g transform={`translate(${centerX}, ${centerY})`}>
                <circle cx="0" cy="0" r="72" fill="#F7F7F5" stroke="#111111" strokeWidth="1.8" />
                <circle cx="0" cy="0" r="64" fill="none" stroke="#111111" strokeWidth="0.6" strokeOpacity="0.25" strokeDasharray="2 3" />
                <text x="0" y="-4" textAnchor="middle" className="fill-[#111111] font-mono text-[13px] font-medium">
                  Public realm
                </text>
                <text x="0" y="14" textAnchor="middle" className="fill-[#111111] font-mono text-[13px] font-medium">
                  as interface
                </text>
              </g>

              {/* Clickable Pillar Nodes */}
              {THESIS_PILLARS.map((pillar) => {
                const isSelected = pillar.id === activeId;
                const lines = pillar.shortTitle.split('\n');
                const boxW = 248;
                const boxH = 74;

                return (
                  <g
                    key={pillar.id}
                    transform={`translate(${pillar.nodeX}, ${pillar.nodeY})`}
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
                    className="cursor-pointer outline-none focus-visible:[&>rect]:stroke-[#002FA7] focus-visible:[&>rect]:stroke-[3]"
                  >
                    <rect
                      x={-boxW / 2}
                      y={-boxH / 2}
                      width={boxW}
                      height={boxH}
                      fill={isSelected ? '#002FA7' : '#FFFFFF'}
                      stroke="#111111"
                      strokeWidth="1.8"
                    />
                    <text
                      x="0"
                      y={lines.length > 1 ? -4 : 5}
                      textAnchor="middle"
                      className={`font-display text-[17px] font-semibold ${
                        isSelected ? 'fill-white' : 'fill-[#111111]'
                      }`}
                    >
                      {lines[0]}
                    </text>
                    {lines[1] && (
                      <text
                        x="0"
                        y="17"
                        textAnchor="middle"
                        className={`font-display text-[17px] font-semibold ${
                          isSelected ? 'fill-white' : 'fill-[#111111]'
                        }`}
                      >
                        {lines[1]}
                      </text>
                    )}
                    {/* Minimal unboxed status caption underneath box */}
                    <text
                      x="0"
                      y={boxH / 2 + 18}
                      textAnchor="middle"
                      className={`font-mono text-[11px] ${
                        isSelected ? 'fill-[#002FA7] font-medium' : 'fill-[#4F4F4B]'
                      }`}
                    >
                      {pillar.status}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Mobile / Quick Selector Bar beneath graph for fast scanning */}
          <div className="grid grid-cols-2 border-t border-[#111111] sm:grid-cols-4">
            {THESIS_PILLARS.map((pillar) => {
              const selected = pillar.id === activeId;
              return (
                <button
                  key={pillar.id}
                  type="button"
                  onClick={() => setActiveId(pillar.id)}
                  className={`px-3 py-3 text-left text-xs font-medium border-r last:border-r-0 border-b sm:border-b-0 border-[#D4D4CE] transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#111111] text-white'
                      : 'bg-[#FFFFFF] text-[#111111] hover:bg-[#ECECE8]'
                  }`}
                >
                  <span className="block truncate">{pillar.title}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Pillar Editorial Dossier */}
        <div className="lg:col-span-5 flex flex-col justify-between border-[1.5px] border-[#111111] bg-[#F7F7F5] p-6 sm:p-8">
          <div>
            <p className="font-mono text-xs text-[#4F4F4B]">
              {active.status}
            </p>

            <h3 className="mt-2 text-2xl font-bold tracking-tight text-[#111111]">
              {active.title}
            </h3>

            <p className="mt-4 text-[16px] leading-relaxed text-[#111111]">
              {active.claim}
            </p>

            <dl className="mt-6 space-y-4 border-t border-[#D4D4CE] pt-5 text-sm">
              <div>
                <dt className="font-mono text-xs text-[#4F4F4B]">Open question</dt>
                <dd className="mt-1 font-medium text-[#111111] leading-relaxed">
                  {active.keyQuestion}
                </dd>
              </div>
              <div>
                <dt className="font-mono text-xs text-[#4F4F4B]">Methods</dt>
                <dd className="mt-1 text-[#4F4F4B] leading-relaxed">
                  {active.methods}
                </dd>
              </div>
              <div>
                <dt className="font-mono text-xs text-[#4F4F4B]">Consent</dt>
                <dd className="mt-1 text-[#002073] leading-relaxed">
                  {active.consentBoundary}
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-8 flex items-center justify-between border-t border-[#D4D4CE] pt-4 text-xs">
            <span className="font-mono text-[#4F4F4B]">Related practice</span>
            <a
              href="#services"
              className="font-medium text-[#111111] underline underline-offset-4 hover:text-[#002FA7] transition-colors"
            >
              {active.linkedOffer}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
