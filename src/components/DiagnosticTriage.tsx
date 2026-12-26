import { useState } from 'react';
import { Check, Copy, ArrowRight } from 'lucide-react';
import { useReveal } from '../hooks/useReveal';
import {
  DATA_OPTIONS,
  HEADACHE_OPTIONS,
  VENUE_OPTIONS,
  computeDiagnostic,
  type ExistingDataType,
  type HeadacheType,
  type VenueType,
} from '../data/siteData';

interface DiagnosticTriageProps {
  onBookWithBrief: (brief: string) => void;
}

export function DiagnosticTriage({ onBookWithBrief }: DiagnosticTriageProps) {
  const [venue, setVenue] = useState<VenueType>(VENUE_OPTIONS[0]);
  const [headache, setHeadache] = useState<HeadacheType>(HEADACHE_OPTIONS[0]);
  const [existingData, setExistingData] = useState<ExistingDataType>(DATA_OPTIONS[0]);
  const [submitted, setSubmitted] = useState(false);
  const [copied, setCopied] = useState(false);
  const reveal = useReveal<HTMLElement>();

  const result = computeDiagnostic(venue, headache, existingData);

  const briefText = [
    `Spatial diagnostic triage: ${venue}`,
    `Primary friction: ${headache}`,
    `Existing data: ${existingData}`,
    ``,
    `Initial hypothesis: ${result.hypothesis}`,
    `Suggested first test: ${result.firstExperiment}`,
    `Consent guardrail: ${result.guardrail}`,
    `Recommended track: ${result.recommendedTrack}`,
  ].join('\n');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(briefText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be blocked in restricted iframes; silent fallback
      setCopied(false);
    }
  };

  return (
    <section
      id="diagnostic"
      ref={reveal.ref}
      className={`scroll-mt-24 border-t border-[#111111] py-20 lg:py-24 ${reveal.className}`}
    >
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
        {/* Left column: Intro + 3-question controls */}
        <div className="lg:col-span-5">
          <h2 className="font-expanded text-[clamp(2rem,3.6vw,3.1rem)] font-semibold leading-[0.98] tracking-[-0.03em] text-[#111111] [text-wrap:balance]">
            Three-question diagnostic
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-[#4F4F4B]">
            Pick three options for a starting hypothesis and first test.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSubmitted(true);
            }}
            className="mt-8 space-y-5"
          >
            <div>
              <label htmlFor="diag-venue" className="mb-2 block font-mono text-xs text-[#111111]">
                Venue
              </label>
              <select
                id="diag-venue"
                value={venue}
                onChange={(e) => {
                  setVenue(e.target.value as VenueType);
                  setCopied(false);
                }}
                className="w-full border-[1.5px] border-[#111111] bg-white px-4 py-3 text-sm font-medium text-[#111111] focus:border-[#002FA7] focus:outline-none cursor-pointer"
              >
                {VENUE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="diag-headache" className="mb-2 block font-mono text-xs text-[#111111]">
                Main issue
              </label>
              <select
                id="diag-headache"
                value={headache}
                onChange={(e) => {
                  setHeadache(e.target.value as HeadacheType);
                  setCopied(false);
                }}
                className="w-full border-[1.5px] border-[#111111] bg-white px-4 py-3 text-sm font-medium text-[#111111] focus:border-[#002FA7] focus:outline-none cursor-pointer"
              >
                {HEADACHE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="diag-data" className="mb-2 block font-mono text-xs text-[#111111]">
                Existing data
              </label>
              <select
                id="diag-data"
                value={existingData}
                onChange={(e) => {
                  setExistingData(e.target.value as ExistingDataType);
                  setCopied(false);
                }}
                className="w-full border-[1.5px] border-[#111111] bg-white px-4 py-3 text-sm font-medium text-[#111111] focus:border-[#002FA7] focus:outline-none cursor-pointer"
              >
                {DATA_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-[#111111] px-6 py-3 text-sm font-medium text-white hover:bg-[#002FA7] transition-colors cursor-pointer"
              >
                {submitted ? 'Update hypothesis' : 'Get my hypothesis'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </form>
        </div>

        {/* Right column: Crisp Diagnostic Output Sheet */}
        <div className="lg:col-span-7 lg:pt-9">
          <div className="border-[1.5px] border-[#111111] bg-white p-6 sm:p-8">
            <div className="border-b border-[#D4D4CE] pb-4 font-mono text-xs text-[#4F4F4B]">
              <span>{venue}</span>
              <span aria-hidden="true"> · </span>
              <span>{headache}</span>
              <span aria-hidden="true"> · </span>
              <span>{existingData}</span>
            </div>

            <div className="mt-6">
              <p className="font-mono text-xs text-[#4F4F4B]">Hypothesis</p>
              <p className="mt-2 text-lg leading-relaxed text-[#111111] font-medium">
                {result.hypothesis}
              </p>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-6 border-t border-[#D4D4CE] pt-6 sm:grid-cols-2">
              <div>
                <p className="font-mono text-xs text-[#4F4F4B]">First test</p>
                <p className="mt-2 text-sm leading-relaxed text-[#111111]">
                  {result.firstExperiment}
                </p>
              </div>
              <div>
                <p className="font-mono text-xs text-[#4F4F4B]">Consent</p>
                <p className="mt-2 text-sm leading-relaxed text-[#002073]">
                  {result.guardrail}
                </p>
              </div>
            </div>

            <div className="mt-8 flex flex-col gap-3 border-t-[1.5px] border-[#111111] pt-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-mono text-[11px] text-[#4F4F4B]">Suggested engagement</p>
                <p className="font-display text-base font-semibold text-[#111111]">
                  {result.recommendedTrack}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 border border-[#D4D4CE] bg-[#F7F7F5] px-3.5 py-2.5 text-xs font-medium text-[#111111] hover:border-[#111111] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#002FA7]" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy brief
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onBookWithBrief(briefText)}
                  className="inline-flex items-center gap-1.5 bg-[#002FA7] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#002073] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Book 20-min chat
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
