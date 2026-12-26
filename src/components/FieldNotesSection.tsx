import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Droplets,
  ExternalLink,
  FileText,
  Gauge,
  MapPin,
  Sun,
  Thermometer,
  X,
} from 'lucide-react';
import {
  ALL_FIELD_PHOTOS,
  EARLIER_PROJECTS,
  FIELD_LESSONS,
  FIELD_READINGS,
  FIELD_REFERENCES,
  FIELD_SECTIONS,
  FIELD_STUDY_META,
  ORIGINAL_FIELD_PDF,
  type FieldPhoto,
} from '../data/fieldNotesData';
import { EnviroLogReplay } from './EnviroLogReplay';

type MetricKey = 'tempC' | 'humidityPct' | 'pressureHpa' | 'lightLux';

const METRIC_META: Record<
  MetricKey,
  { label: string; unit: string; min: number; max: number; note: string }
> = {
  tempC: {
    label: 'Temperature',
    unit: '°C',
    min: 0,
    max: 15,
    note: 'Italian Terraces ran 4.4 °C colder than the sheltered lower pond site, measured later in the afternoon on open stone.',
  },
  humidityPct: {
    label: 'Humidity',
    unit: '%',
    min: 40,
    max: 85,
    note: 'Humidity climbed sharply (72.8%) on the exposed upper terrace as late-November mist settled in.',
  },
  pressureHpa: {
    label: 'Pressure',
    unit: 'hPa',
    min: 1002,
    max: 1011,
    note: 'Barometric pressure tracked terrain elevation cleanly: Italian Terraces highest (1005.1 hPa), Dinosaurs lowest (1008.9 hPa).',
  },
  lightLux: {
    label: 'Light',
    unit: 'lux',
    min: 0,
    max: 900,
    note: 'Highest lux at the Pony farm reflected earlier time of day; simultaneous multi-node logging is needed for fair shade comparisons.',
  },
};

interface FieldNotesSectionProps {
  compact?: boolean;
  onOpenFull?: () => void;
}

export function FieldNotesSection({ compact = false, onOpenFull }: FieldNotesSectionProps) {
  const [activeMetric, setActiveMetric] = useState<MetricKey>('tempC');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const openPhoto = (photo: FieldPhoto) => {
    const idx = ALL_FIELD_PHOTOS.findIndex((p) => p.src === photo.src);
    setLightboxIndex(idx >= 0 ? idx : 0);
  };

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIndex(null);
      if (e.key === 'ArrowRight') {
        setLightboxIndex((i) => (i === null ? null : (i + 1) % ALL_FIELD_PHOTOS.length));
      }
      if (e.key === 'ArrowLeft') {
        setLightboxIndex((i) =>
          i === null ? null : (i - 1 + ALL_FIELD_PHOTOS.length) % ALL_FIELD_PHOTOS.length
        );
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxIndex]);

  const metricInfo = METRIC_META[activeMetric];
  const currentLightboxPhoto = lightboxIndex !== null ? ALL_FIELD_PHOTOS[lightboxIndex] : null;

  // Compact preview shown on the Overview page linking directly to full Field Notes page
  if (compact) {
    return (
      <section id="field-notes" className="scroll-mt-24 border-t border-[#111111] py-20 lg:py-24">
        <div className="mb-10 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className="font-expanded text-[clamp(2rem,4vw,3.4rem)] font-semibold leading-[0.98] tracking-[-0.03em] text-[#111111]">
              Field notes
            </h2>
          </div>

          <button
            type="button"
            onClick={onOpenFull}
            className="self-start md:self-auto inline-flex items-center gap-2 border border-[#111111] bg-[#111111] px-5 py-2.5 text-xs font-medium text-[#F7F7F5] hover:bg-[#002FA7] hover:border-[#002FA7] transition-colors cursor-pointer whitespace-nowrap"
          >
            Open full field log
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <article className="border border-[#111111] bg-[#FFFFFF] grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-7 p-6 sm:p-9 flex flex-col justify-between">
            <div>
              <h3 className="font-semi-expanded text-2xl font-bold tracking-tight text-[#111111]">
                {FIELD_STUDY_META.title}
              </h3>

              <dl className="mt-6 space-y-4 text-sm">
                <div className="grid grid-cols-1 gap-1 sm:grid-cols-12 sm:gap-4 border-t border-[#D4D4CE] pt-4">
                  <dt className="sm:col-span-4 font-mono text-xs text-[#4F4F4B]">The problem</dt>
                  <dd className="sm:col-span-8 text-[#111111] leading-relaxed">
                    {FIELD_STUDY_META.summaryLine.problem}
                  </dd>
                </div>
                <div className="grid grid-cols-1 gap-1 sm:grid-cols-12 sm:gap-4 border-t border-[#EAEAE6] pt-4">
                  <dt className="sm:col-span-4 font-mono text-xs text-[#4F4F4B]">The prototype</dt>
                  <dd className="sm:col-span-8 text-[#111111] leading-relaxed">
                    {FIELD_STUDY_META.summaryLine.prototype}
                  </dd>
                </div>
                <div className="grid grid-cols-1 gap-1 sm:grid-cols-12 sm:gap-4 border-t border-[#EAEAE6] pt-4">
                  <dt className="sm:col-span-4 font-mono text-xs text-[#4F4F4B]">What I’d do differently now</dt>
                  <dd className="sm:col-span-8 text-[#111111] leading-relaxed">
                    {FIELD_STUDY_META.summaryLine.differently}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-4 border-t border-[#D4D4CE] pt-5">
              <button
                type="button"
                onClick={onOpenFull}
                className="text-xs font-medium text-[#111111] underline underline-offset-4 hover:text-[#002FA7] transition-colors cursor-pointer"
              >
                Read full log →
              </button>
              <a
                href={ORIGINAL_FIELD_PDF}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-mono text-xs text-[#4F4F4B] hover:text-[#111111] transition-colors"
              >
                <FileText className="h-3.5 w-3.5" />
                Original PDF
              </a>
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-2 border-t lg:border-t-0 lg:border-l border-[#111111] bg-[#EAEAE6]">
            <button
              type="button"
              onClick={() => openPhoto(ALL_FIELD_PHOTOS[2])}
              className="group relative aspect-[4/3] lg:aspect-auto lg:h-full overflow-hidden border-r border-b border-[#111111] cursor-pointer"
            >
              <img
                src="/assets/field-notes/photo_03.jpg"
                alt="Crystal Palace Park Iguanodon sculptures by pond"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover grayscale contrast-[1.06] group-hover:grayscale-0 group-hover:scale-[1.03] transition-all duration-300"
              />
            </button>
            <button
              type="button"
              onClick={() => openPhoto(ALL_FIELD_PHOTOS[9])}
              className="group relative aspect-[4/3] lg:aspect-auto lg:h-full overflow-hidden border-b border-[#111111] cursor-pointer"
            >
              <img
                src="/assets/field-notes/photo_10.jpg"
                alt="Crystal Palace transmitter tower in November fog"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover grayscale contrast-[1.06] group-hover:grayscale-0 group-hover:scale-[1.03] transition-all duration-300"
              />
            </button>
            <button
              type="button"
              onClick={() => openPhoto(ALL_FIELD_PHOTOS[7])}
              className="group relative aspect-[4/3] lg:aspect-auto lg:h-full overflow-hidden border-r border-[#111111] cursor-pointer"
            >
              <img
                src="/assets/field-notes/photo_08.jpg"
                alt="Raspberry Pi perched on stone newel post at Italian Terraces"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover grayscale contrast-[1.06] group-hover:grayscale-0 group-hover:scale-[1.03] transition-all duration-300"
              />
            </button>
            <button
              type="button"
              onClick={() => openPhoto(ALL_FIELD_PHOTOS[0])}
              className="group relative aspect-[4/3] lg:aspect-auto lg:h-full overflow-hidden cursor-pointer"
            >
              <img
                src="/assets/field-notes/photo_01.jpg"
                alt="Raspberry Pi 5 and Enviro+ kit before field deployment"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover grayscale contrast-[1.06] group-hover:grayscale-0 group-hover:scale-[1.03] transition-all duration-300"
              />
            </button>
          </div>
        </article>

        {/* Lightbox also works when clicking preview thumbnails on Overview */}
        {currentLightboxPhoto && (
          <FieldLightbox
            photo={currentLightboxPhoto}
            index={lightboxIndex!}
            total={ALL_FIELD_PHOTOS.length}
            onClose={() => setLightboxIndex(null)}
            onPrev={() =>
              setLightboxIndex((i) =>
                i === null ? null : (i - 1 + ALL_FIELD_PHOTOS.length) % ALL_FIELD_PHOTOS.length
              )
            }
            onNext={() =>
              setLightboxIndex((i) => (i === null ? null : (i + 1) % ALL_FIELD_PHOTOS.length))
            }
          />
        )}
      </section>
    );
  }

  // Full dedicated Field Notes monograph page
  return (
    <div id="field-notes" className="page-enter">
      {/* Editorial Hero Spread */}
      <section className="pt-12 pb-12 sm:pt-16 sm:pb-16 border-b border-[#111111]">
        <div className="flex flex-wrap items-center justify-between gap-4 font-mono text-xs text-[#4F4F4B] mb-6">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-[#111111]" strokeWidth={1.6} />
              {FIELD_STUDY_META.date} · {FIELD_STUDY_META.time}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-[#111111]" strokeWidth={1.6} />
              {FIELD_STUDY_META.location}
            </span>
          </div>
          <a
            href={ORIGINAL_FIELD_PDF}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 border border-[#111111] bg-[#FFFFFF] px-3.5 py-1.5 text-[#111111] hover:bg-[#111111] hover:text-[#F7F7F5] transition-colors whitespace-nowrap"
          >
            <FileText className="h-3.5 w-3.5" />
            Open original PDF
          </a>
        </div>

        <h1 className="font-expanded text-[clamp(2.4rem,5.4vw,4.9rem)] font-semibold leading-[0.94] tracking-[-0.035em] text-[#111111] [text-wrap:balance]">
          Crystal Palace Park field observations.
        </h1>

        <p className="mt-5 max-w-2xl text-base leading-relaxed text-[#4F4F4B]">
          Outdoor test combining a Raspberry Pi 5, an Enviro+ board, and movement notes across three park microclimates.
        </p>

        {/* Executive 3-line summary band */}
        <dl className="mt-10 grid grid-cols-1 border-t border-b border-[#111111] md:grid-cols-3">
          <div className="py-6 md:pr-8 border-b md:border-b-0 md:border-r border-[#D4D4CE]">
            <dt className="font-mono text-xs text-[#4F4F4B]">The problem</dt>
            <dd className="mt-2 text-sm leading-relaxed text-[#111111]">
              {FIELD_STUDY_META.summaryLine.problem}
            </dd>
          </div>
          <div className="py-6 md:px-8 border-b md:border-b-0 md:border-r border-[#D4D4CE]">
            <dt className="font-mono text-xs text-[#4F4F4B]">The prototype</dt>
            <dd className="mt-2 text-sm leading-relaxed text-[#111111]">
              {FIELD_STUDY_META.summaryLine.prototype}
            </dd>
          </div>
          <div className="py-6 md:pl-8">
            <dt className="font-mono text-xs text-[#4F4F4B]">What I’d do differently now</dt>
            <dd className="mt-2 text-sm leading-relaxed text-[#111111]">
              {FIELD_STUDY_META.summaryLine.differently}
            </dd>
          </div>
        </dl>

        {/* Hero photographic diptych */}
        <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-12 md:items-stretch">
          <button
            type="button"
            onClick={() => openPhoto(ALL_FIELD_PHOTOS[8])}
            className="md:col-span-8 group overflow-hidden border border-[#111111] bg-[#EAEAE6] cursor-pointer text-left"
          >
            <img
              src="/assets/field-notes/photo_09.jpg"
              alt="Wide granite stairs and balustrade at Crystal Palace Italian Terraces"
              referrerPolicy="no-referrer"
              className="aspect-[16/10] md:h-full md:aspect-auto w-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
            />
          </button>
          <button
            type="button"
            onClick={() => openPhoto(ALL_FIELD_PHOTOS[9])}
            className="md:col-span-4 group overflow-hidden border border-[#111111] bg-[#EAEAE6] cursor-pointer text-left"
          >
            <img
              src="/assets/field-notes/photo_10.jpg"
              alt="Crystal Palace transmitter tower vanishing into November mist"
              referrerPolicy="no-referrer"
              className="aspect-[3/4] md:h-full md:aspect-auto w-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
            />
          </button>
        </div>
        <div className="mt-2 flex flex-wrap justify-between gap-2 font-mono text-[11px] text-[#4F4F4B]">
          <span>Fig. 09: Italian Terraces promenade & stairs</span>
          <span>Fig. 10: Transmitter tower above the terraces, late afternoon fog</span>
        </div>
      </section>

      {/* Real Recorded Sensor Data Table & Interactive Comparison Bars */}
      <section className="py-16 border-b border-[#111111]">
        <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className="font-semi-expanded text-2xl sm:text-3xl font-bold tracking-tight text-[#111111]">
              Three-site microclimate log
            </h2>
          </div>

          <div role="tablist" aria-label="Sensor metric" className="flex flex-wrap border border-[#111111] bg-[#F7F7F5]">
            {(Object.keys(METRIC_META) as MetricKey[]).map((key) => {
              const active = activeMetric === key;
              const Icon =
                key === 'tempC'
                  ? Thermometer
                  : key === 'humidityPct'
                    ? Droplets
                    : key === 'pressureHpa'
                      ? Gauge
                      : Sun;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveMetric(key)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active ? 'bg-[#111111] text-[#F7F7F5]' : 'text-[#111111] hover:bg-[#EAEAE6]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" strokeWidth={1.6} />
                  {METRIC_META[key].label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="border border-[#111111] bg-[#FFFFFF] p-6 sm:p-8">
          {/* Interactive Metric Bar Comparison */}
          <div className="space-y-5">
            {FIELD_READINGS.map((row) => {
              const value = row[activeMetric];
              const pct = Math.max(
                8,
                Math.min(100, ((value - metricInfo.min) / (metricInfo.max - metricInfo.min)) * 100)
              );
              const isPeak =
                value === Math.max(...FIELD_READINGS.map((r) => r[activeMetric]));
              return (
                <div key={row.site}>
                  <div className="mb-1.5 flex items-baseline justify-between gap-4">
                    <div>
                      <span className="font-display font-semibold text-base text-[#111111]">
                        {row.site}
                      </span>
                      <span className="ml-3 font-mono text-[11px] text-[#4F4F4B]">
                        {row.durationMin} min · {row.placement}
                      </span>
                    </div>
                    <span className="font-mono text-base font-medium tabular-nums text-[#111111] shrink-0">
                      {value} {metricInfo.unit}
                    </span>
                  </div>
                  <div className="h-3 w-full bg-[#F7F7F5] border border-[#D4D4CE]">
                    <div
                      className={`h-full transition-all duration-300 ${
                        isPeak ? 'bg-[#002FA7]' : 'bg-[#111111]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <p className="mt-5 font-mono text-xs text-[#4F4F4B] border-t border-[#D4D4CE] pt-4">
            {metricInfo.note}
          </p>

          {/* Exact Tabular Summary Matrix */}
          <div className="mt-6 overflow-x-auto">
            <table className="w-full min-w-[540px] border-t border-[#111111] text-left text-xs font-mono tabular-nums">
              <thead>
                <tr className="border-b border-[#D4D4CE] text-[#4F4F4B]">
                  <th className="py-3 pr-4 font-medium">Metric</th>
                  {FIELD_READINGS.map((r) => (
                    <th key={r.site} className="py-3 px-4 font-medium text-[#111111]">
                      {r.site}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAEAE6] text-[#111111]">
                <tr>
                  <td className="py-2.5 pr-4 text-[#4F4F4B]">Temp, raw (°C)</td>
                  <td className="py-2.5 px-4">11.8</td>
                  <td className="py-2.5 px-4 font-semibold">12.0</td>
                  <td className="py-2.5 px-4 font-semibold">7.6</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-[#4F4F4B]">Humidity (%)</td>
                  <td className="py-2.5 px-4">60.6</td>
                  <td className="py-2.5 px-4">57.8</td>
                  <td className="py-2.5 px-4 font-semibold">72.8</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-[#4F4F4B]">Pressure (hPa)</td>
                  <td className="py-2.5 px-4">1007.3</td>
                  <td className="py-2.5 px-4 font-semibold">1008.9</td>
                  <td className="py-2.5 px-4">1005.1</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-[#4F4F4B]">Light (lux)</td>
                  <td className="py-2.5 px-4 font-semibold">778</td>
                  <td className="py-2.5 px-4">412</td>
                  <td className="py-2.5 px-4">590</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-[#4F4F4B]">Run duration</td>
                  <td className="py-2.5 px-4">12 min</td>
                  <td className="py-2.5 px-4">15 min</td>
                  <td className="py-2.5 px-4">16 min</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Interactive Live Replay of the Raw 271-Row Enviro+ Log */}
      <EnviroLogReplay />

      {/* Chronological Field Chapters with Original Photography */}
      <div className="divide-y divide-[#111111]">
        {FIELD_SECTIONS.map((sec) => (
          <section key={sec.id} className="py-16 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
            <div className="lg:col-span-5 lg:sticky lg:top-24">
              <p className="font-mono text-xs text-[#4F4F4B]">{sec.index}</p>
              <h2 className="mt-2 font-semi-expanded text-2xl sm:text-3xl font-bold tracking-tight text-[#111111] [text-wrap:balance]">
                {sec.title}
              </h2>
              <div className="mt-5 space-y-4 text-[15px] leading-relaxed text-[#111111]">
                {sec.paragraphs.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7 space-y-5">
              {sec.photos.length === 1 ? (
                <figure>
                  <button
                    type="button"
                    onClick={() => openPhoto(sec.photos[0])}
                    className="group block w-full overflow-hidden border border-[#111111] bg-[#EAEAE6] cursor-pointer"
                  >
                    <img
                      src={sec.photos[0].src}
                      alt={sec.photos[0].alt}
                      referrerPolicy="no-referrer"
                      className={`w-full object-cover group-hover:scale-[1.015] transition-transform duration-300 ${
                        sec.photos[0].aspect === 'portrait' ? 'max-h-[560px]' : 'aspect-[4/3]'
                      }`}
                    />
                  </button>
                  <figcaption className="mt-2 font-mono text-[11px] text-[#4F4F4B]">
                    {sec.photos[0].caption}
                  </figcaption>
                </figure>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {sec.photos.map((photo, pIdx) => (
                    <figure
                      key={photo.src}
                      className={sec.photos.length === 3 && pIdx === 0 ? 'sm:col-span-2' : ''}
                    >
                      <button
                        type="button"
                        onClick={() => openPhoto(photo)}
                        className="group block w-full overflow-hidden border border-[#111111] bg-[#EAEAE6] cursor-pointer"
                      >
                        <img
                          src={photo.src}
                          alt={photo.alt}
                          referrerPolicy="no-referrer"
                          className={`w-full object-cover group-hover:scale-[1.02] transition-transform duration-300 ${
                            sec.photos.length === 3 && pIdx === 0
                              ? 'aspect-[16/10]'
                              : photo.aspect === 'portrait'
                                ? 'aspect-[3/4]'
                                : 'aspect-[4/3]'
                          }`}
                        />
                      </button>
                      <figcaption className="mt-2 font-mono text-[11px] text-[#4F4F4B]">
                        {photo.caption}
                      </figcaption>
                    </figure>
                  ))}
                </div>
              )}
            </div>
          </section>
        ))}
      </div>

      {/* Method Revisions & References */}
      <section className="border-t border-[#111111] py-16">
        <div className="mb-6">
          <h2 className="font-semi-expanded text-2xl font-bold text-[#111111]">
            What future field runs will change
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
          <div className="lg:col-span-7 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {FIELD_LESSONS.map((lesson) => (
              <div key={lesson.label} className="border border-[#111111] bg-[#FFFFFF] p-5">
                <p className="font-mono text-xs font-medium text-[#111111]">{lesson.label}</p>
                <p className="mt-2 text-sm leading-relaxed text-[#4F4F4B]">{lesson.detail}</p>
              </div>
            ))}
          </div>

          <div className="lg:col-span-5 flex flex-col justify-between border border-[#111111] bg-[#FFFFFF] p-6">
            <div>
              <p className="font-mono text-xs text-[#4F4F4B]">Cited reading</p>
              <ol className="mt-4 space-y-3 text-xs leading-relaxed text-[#111111]">
                {FIELD_REFERENCES.map((ref) => (
                  <li key={ref}>{ref}</li>
                ))}
              </ol>
            </div>

            <a
              href={ORIGINAL_FIELD_PDF}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-6 inline-flex items-center justify-between border border-[#111111] bg-[#111111] px-4 py-2.5 text-xs font-medium text-[#F7F7F5] hover:bg-[#FF4500] hover:border-[#FF4500] transition-colors"
            >
              Read full Crystal Palace PDF (14 pp.)
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </section>

      {/* Selected Earlier Work (Compact 3-Line Archive per Blueprint) */}
      <section className="border-t border-[#111111] py-16 lg:py-20">
        <div className="mb-10">
          <h2 className="font-semi-expanded text-2xl sm:text-3xl font-bold tracking-tight text-[#111111]">
            Earlier systems & interactive work
          </h2>
        </div>

        <div className="space-y-5">
          {EARLIER_PROJECTS.map((proj) => (
            <article
              key={proj.id}
              className="group border border-[#111111] bg-[#FFFFFF] transition-colors duration-200 hover:border-[#002FA7]"
            >
              {/* Card Header Band */}
              <div className="flex flex-col gap-4 border-b border-[#D4D4CE] bg-[#F7F7F5] px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                  <span className="font-mono text-xs font-medium text-[#002FA7]">
                    {proj.index}
                  </span>
                  <h3 className="font-semi-expanded text-xl sm:text-2xl font-bold tracking-tight text-[#111111]">
                    {proj.title}
                  </h3>
                  <span className="font-mono text-xs text-[#4F4F4B]">
                    {proj.discipline} · {proj.year}
                    {proj.recognition ? ` · ${proj.recognition}` : ''}
                  </span>
                </div>

                <a
                  href={proj.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="self-start sm:self-auto inline-flex items-center gap-2 border border-[#111111] bg-[#111111] px-4 py-2 text-xs font-medium text-[#F7F7F5] hover:bg-[#FF4500] hover:border-[#FF4500] transition-colors whitespace-nowrap shrink-0"
                >
                  Open live demo
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>

              {/* 3-Column Structured Dossier: Problem · Prototype · What I'd do differently now */}
              <dl className="grid grid-cols-1 md:grid-cols-3">
                <div className="p-6 border-b md:border-b-0 md:border-r border-[#EAEAE6]">
                  <dt className="font-mono text-[11px] font-medium text-[#4F4F4B]">
                    The problem
                  </dt>
                  <dd className="mt-2 text-sm leading-relaxed text-[#111111]">
                    {proj.problem}
                  </dd>
                </div>

                <div className="p-6 border-b md:border-b-0 md:border-r border-[#EAEAE6]">
                  <dt className="font-mono text-[11px] font-medium text-[#4F4F4B]">
                    The prototype
                  </dt>
                  <dd className="mt-2 text-sm leading-relaxed text-[#111111]">
                    {proj.prototype}
                  </dd>
                </div>

                <div className="p-6 bg-[#FFFFFF]">
                  <dt className="font-mono text-[11px] font-medium text-[#002FA7]">
                    What I’d do differently now
                  </dt>
                  <dd className="mt-2 text-sm leading-relaxed text-[#111111]">
                    {proj.differently}
                  </dd>
                </div>
              </dl>
            </article>
          ))}
        </div>
      </section>

      {currentLightboxPhoto && (
        <FieldLightbox
          photo={currentLightboxPhoto}
          index={lightboxIndex!}
          total={ALL_FIELD_PHOTOS.length}
          onClose={() => setLightboxIndex(null)}
          onPrev={() =>
            setLightboxIndex((i) =>
              i === null ? null : (i - 1 + ALL_FIELD_PHOTOS.length) % ALL_FIELD_PHOTOS.length
            )
          }
          onNext={() =>
            setLightboxIndex((i) => (i === null ? null : (i + 1) % ALL_FIELD_PHOTOS.length))
          }
        />
      )}
    </div>
  );
}

function FieldLightbox({
  photo,
  index,
  total,
  onClose,
  onPrev,
  onNext,
}: {
  photo: FieldPhoto;
  index: number;
  total: number;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex flex-col justify-between bg-[#111111]/95 p-4 sm:p-8 text-[#F7F7F5]"
      role="dialog"
      aria-modal="true"
      aria-label={photo.caption}
      onClick={onClose}
    >
      <div className="flex items-center justify-between gap-4" onClick={(e) => e.stopPropagation()}>
        <span className="font-mono text-xs text-[#D4D4CE]">
          {photo.fig} · {index + 1} / {total}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close photo viewer"
          className="flex h-10 w-10 items-center justify-center border border-[#F7F7F5]/40 text-[#F7F7F5] hover:bg-[#F7F7F5] hover:text-[#111111] transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div
        className="flex flex-1 items-center justify-center py-4 min-h-0"
        onClick={(e) => e.stopPropagation()}
      >
        <img
          src={photo.src}
          alt={photo.alt}
          referrerPolicy="no-referrer"
          className="max-h-full max-w-full object-contain"
        />
      </div>

      <div
        className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-t border-[#F7F7F5]/20 pt-4"
        onClick={(e) => e.stopPropagation()}
      >
        <p className="text-sm text-[#F7F7F5] max-w-2xl">{photo.caption}</p>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onPrev}
            aria-label="Previous photo"
            className="flex h-9 w-9 items-center justify-center border border-[#F7F7F5]/40 hover:bg-[#F7F7F5] hover:text-[#111111] transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onNext}
            aria-label="Next photo"
            className="flex h-9 w-9 items-center justify-center border border-[#F7F7F5]/40 hover:bg-[#F7F7F5] hover:text-[#111111] transition-colors cursor-pointer"
          >
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
