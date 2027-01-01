import { Compass, GitBranch, Radar, ArrowUpRight } from 'lucide-react';
import { ADVISORY_SERVICES } from '../data/siteData';
import { useReveal } from '../hooks/useReveal';

const SERVICE_ICONS = [GitBranch, Radar, Compass];

interface ServicesSectionProps {
  onSelectService: (serviceTitle: string) => void;
}

export function ServicesSection({ onSelectService }: ServicesSectionProps) {
  const reveal = useReveal<HTMLElement>();

  return (
    <section
      id="services"
      ref={reveal.ref}
      className={`scroll-mt-24 border-t border-[#111111] py-20 lg:py-24 ${reveal.className}`}
    >
      <div className="mb-10">
        <h2 className="font-expanded text-[clamp(2rem,4vw,3.4rem)] font-semibold leading-[0.98] tracking-[-0.03em] text-[#111111]">
          What I do
        </h2>
      </div>

      <div className="grid grid-cols-1 border border-[#111111] bg-[#FFFFFF] md:grid-cols-3">
        {ADVISORY_SERVICES.map((service, idx) => {
          const Icon = SERVICE_ICONS[idx] ?? Compass;
          return (
            <button
              key={service.index}
              type="button"
              onClick={() => onSelectService(`Advisory enquiry: ${service.title}`)}
              className={`group flex flex-col justify-between p-7 sm:p-8 text-left transition-colors duration-200 hover:bg-[#F7F7F5] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#002FA7] ${
                idx < ADVISORY_SERVICES.length - 1
                  ? 'border-b md:border-b-0 md:border-r border-[#111111]'
                  : ''
              }`}
            >
              <div>
                <Icon
                  className="h-5 w-5 text-[#111111] transition-transform duration-200 group-hover:scale-110 group-hover:text-[#002FA7]"
                  strokeWidth={1.6}
                />
                <h3 className="mt-5 text-xl lg:text-2xl font-bold tracking-tight text-[#111111]">
                  {service.title}
                </h3>
                <p className="mt-3 text-[15px] lg:text-base leading-relaxed text-[#4F4F4B]">
                  {service.summary}
                </p>

                <dl className="mt-7 space-y-4 border-t border-[#D4D4CE] pt-5 text-sm">
                  <div>
                    <dt className="font-mono text-xs text-[#4F4F4B]">Deliverable</dt>
                    <dd className="mt-1 text-[#111111] leading-relaxed">{service.deliverable}</dd>
                  </div>
                  <div>
                    <dt className="font-mono text-xs text-[#4F4F4B]">Best for</dt>
                    <dd className="mt-1 text-[#4F4F4B] leading-relaxed">{service.bestFor}</dd>
                  </div>
                </dl>
              </div>

              <span className="mt-8 inline-flex items-center gap-1.5 text-sm font-medium text-[#111111] underline underline-offset-4 group-hover:text-[#002FA7] transition-colors">
                {service.linkText}
                <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
