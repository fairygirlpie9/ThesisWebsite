import { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Mail,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { Header, type PageId } from './components/Header';
import { LiquidLoader } from './components/LiquidLoader';
import { LiquidPageWipe } from './components/LiquidPageWipe';
import { SpatialSandbox } from './components/SpatialSandbox';
import { SpatialSandboxPreview } from './components/SpatialSandboxPreview';
import { ThesisMap } from './components/ThesisMap';
import { DiagnosticTriage } from './components/DiagnosticTriage';
import { ServicesSection } from './components/ServicesSection';
import { FieldNotesSection } from './components/FieldNotesSection';
import { ContactDrawer } from './components/ContactDrawer';
import { CONTACT_EMAIL } from './data/fieldNotesData';

export default function App() {
  const [showLoader, setShowLoader] = useState(true);
  const [activePage, setActivePage] = useState<PageId>('overview');
  const [wiping, setWiping] = useState(false);
  const [wipeLabel, setWipeLabel] = useState('');
  const [wipeSeed, setWipeSeed] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerContext, setDrawerContext] = useState('');
  const swapTimerRef = useRef<number | null>(null);
  const endTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (swapTimerRef.current !== null) window.clearTimeout(swapTimerRef.current);
      if (endTimerRef.current !== null) window.clearTimeout(endTimerRef.current);
    };
  }, []);

  const scrollToTopInstant = () => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  };

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      scrollToTopInstant();
    });
    return () => window.cancelAnimationFrame(id);
  }, [activePage]);

  const navigate = (page: PageId) => {
    if (page === activePage) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setActivePage(page);
      scrollToTopInstant();
      return;
    }

    const labelMap: Record<PageId, string> = {
      overview: 'Loading',
      sandbox: 'Sensory sandbox',
      thesis: 'Thesis map',
      diagnostic: 'Diagnostic',
      'field-notes': 'Field notes',
    };

    if (swapTimerRef.current !== null) window.clearTimeout(swapTimerRef.current);
    if (endTimerRef.current !== null) window.clearTimeout(endTimerRef.current);

    setWipeLabel(labelMap[page]);
    setWipeSeed((s) => (s + 1.9) % 12);
    setWiping(true);

    // Swap page behind the live swirling liquid orb and jump immediately to top
    swapTimerRef.current = window.setTimeout(() => {
      setActivePage(page);
      scrollToTopInstant();
    }, 640);

    endTimerRef.current = window.setTimeout(() => {
      setWiping(false);
    }, 1380);
  };

  const openContact = (context = '') => {
    setDrawerContext(context);
    setDrawerOpen(true);
  };

  return (
    <div
      id="top"
      className="relative min-h-screen bg-[#F7F7F5] text-[#111111] flex flex-col overflow-x-clip"
    >
      {/* Initial spherical liquid loading curtain */}
      {showLoader && <LiquidLoader onComplete={() => setShowLoader(false)} />}

      {/* Live animated liquid sphere page transition */}
      {wiping && (
        <LiquidPageWipe key={wipeSeed} label={wipeLabel} phaseOffset={wipeSeed} />
      )}

      <Header
        activePage={activePage}
        onNavigate={navigate}
        onBookCall={() => openContact()}
      />

      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-5 sm:px-8">
        {activePage === 'overview' && (
          <div className="page-enter">
            {/* Poster-scale editorial hero in Satoshi */}
            <section className="relative pt-14 pb-12 sm:pt-20 sm:pb-16">
              <div className="font-mono text-xs text-[#4F4F4B] mb-8">
                <span className="inline-flex items-center gap-2">
                  <Plus className="h-3.5 w-3.5 text-[#111111]" strokeWidth={1.75} />
                  PhD Researcher · King’s College London (ADAPT-AI) · London
                </span>
              </div>

              <h1 className="max-w-5xl font-expanded text-[clamp(2rem,4.5vw,3.9rem)] font-semibold leading-[1.03] tracking-[-0.025em] text-[#111111] [text-wrap:balance]">
                How can AI-enabled sensory interfaces encourage greater engagement with public cultural spaces?
              </h1>

              <div className="mt-10 grid grid-cols-1 gap-6 border-t border-[#111111] pt-6 md:grid-cols-12 md:items-end">
                <p className="md:col-span-7 text-lg leading-relaxed text-[#111111]">
                  A practice-based PhD and advisory lab testing adaptive light, sound, and ambient-sensing prototypes for public spaces without adding surveillance.
                </p>

                <div className="md:col-span-5 flex flex-wrap md:justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => openContact()}
                    className="inline-flex items-center gap-2 bg-[#111111] px-5 py-2.5 text-xs font-medium text-[#F7F7F5] hover:bg-[#FF4500] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    Book a 20-min call
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('field-notes')}
                    className="inline-flex items-center gap-1.5 border border-[#111111] bg-[#FFFFFF] px-4 py-2.5 text-xs font-medium text-[#111111] hover:bg-[#EAEAE6] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Read field notes
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </section>

            {/* Compact live sandbox preview directly above What I do */}
            <SpatialSandboxPreview ready={!showLoader} onOpenFull={() => navigate('sandbox')} />

            {/* Concise two-paragraph overview of the project */}
            <section
              aria-label="About the project"
              className="border-t border-[#111111] py-12 sm:py-16"
            >
              <h2 className="mb-6 font-expanded text-[clamp(2rem,4vw,3.4rem)] font-semibold leading-[0.98] tracking-[-0.03em] text-[#111111]">
                About the project
              </h2>
              <div className="max-w-3xl space-y-5 text-base sm:text-[17px] leading-relaxed text-[#111111]">
                <p>
                  This practice-based PhD at King’s College London (ADAPT-AI) explores how AI-enabled sensory interfaces can deepen public engagement in cultural spaces, from museums and heritage sites to parks and shared civic venues. This research looks at how light, sound, and ambient sensing can invite curiosity, connection, and reflection in public spaces without increasing surveillance.
                </p>
                <p>
                  Through hands-on field prototyping, the work tests lightweight, low-cost hardware and human-centred design methods, proving what visitors actually respond to before organisations invest in permanent installations. Alongside doctoral research, the lab collaborates with exhibition studios, cultural venues, and innovation teams on sensory R&amp;D, ambient sensing strategy, and ongoing critical-friend advisory.
                </p>
              </div>
            </section>

            <ServicesSection onSelectService={(ctx) => openContact(ctx)} />

            {/* Minimal onward navigation row beneath What I do */}
            <section
              aria-label="Explore the rest of the site"
              className="border-t border-[#111111] pb-20 pt-12 lg:pb-24"
            >
              <h2 className="mb-6 font-mono text-xs text-[#4F4F4B]">Explore</h2>
              <div className="grid grid-cols-1 border border-[#111111] bg-[#FFFFFF] md:grid-cols-3">
                {(
                  [
                    {
                      page: 'thesis' as PageId,
                      title: 'Thesis map',
                      summary: 'See the four research pillars and methods.',
                    },
                    {
                      page: 'diagnostic' as PageId,
                      title: 'Diagnostic',
                      summary: 'Get a starting hypothesis in two questions.',
                    },
                    {
                      page: 'field-notes' as PageId,
                      title: 'Field notes',
                      summary: 'Read park logs, photos, and prototype tests.',
                    },
                  ]
                ).map((item, idx) => (
                  <button
                    key={item.page}
                    type="button"
                    onClick={() => navigate(item.page)}
                    className={`group flex items-start justify-between gap-4 p-6 text-left transition-colors duration-200 hover:bg-[#F7F7F5] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#002FA7] ${
                      idx < 2 ? 'border-b md:border-b-0 md:border-r border-[#111111]' : ''
                    }`}
                  >
                    <div>
                      <span className="block font-display text-lg font-semibold tracking-tight text-[#111111] group-hover:text-[#002FA7] transition-colors">
                        {item.title}
                      </span>
                      <span className="mt-1.5 block text-sm text-[#4F4F4B]">
                        {item.summary}
                      </span>
                    </div>
                    <ArrowUpRight className="mt-1 h-4 w-4 shrink-0 text-[#111111] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#002FA7]" />
                  </button>
                ))}
              </div>
            </section>
          </div>
        )}

        {activePage === 'sandbox' && (
          <div className="page-enter py-12 sm:py-16">
            <div className="mb-10 border-b border-[#111111] pb-8">
              <h1 className="font-expanded text-[clamp(2.2rem,5vw,4.2rem)] font-semibold leading-[0.95] tracking-[-0.025em] text-[#111111] [text-wrap:balance]">
                Sensory interface sandbox.
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-[#4F4F4B]">
                Explore sound, light, haptic cues, and consent boundaries across three public venue types.
              </p>
            </div>
            <SpatialSandbox onRequestAudit={(context) => openContact(context)} />
            <div className="mt-12">
              <ServicesSection onSelectService={(ctx) => openContact(ctx)} />
            </div>
          </div>
        )}

        {activePage === 'thesis' && (
          <div className="page-enter py-6 sm:py-10">
            <ThesisMap />
            <ServicesSection onSelectService={(ctx) => openContact(ctx)} />
          </div>
        )}

        {activePage === 'diagnostic' && (
          <div className="page-enter py-6 sm:py-10">
            <DiagnosticTriage onBookWithBrief={(brief) => openContact(brief)} />
            <ServicesSection onSelectService={(ctx) => openContact(ctx)} />
          </div>
        )}

        {activePage === 'field-notes' && <FieldNotesSection />}
      </main>

      {/* Clean, structured editorial Footer */}
      <footer className="relative z-10 border-t border-[#111111] bg-[#FFFFFF]">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          {/* Top callout & direct contact */}
          <div className="grid grid-cols-1 gap-8 py-14 sm:py-16 md:grid-cols-12 md:items-center">
            <div className="md:col-span-7 space-y-3">
              <h2 className="font-display text-[clamp(1.65rem,3vw,2.35rem)] font-semibold leading-[1.08] tracking-[-0.025em] text-[#111111]">
                Working on an adaptive public space?
              </h2>
              <p className="max-w-xl text-[15px] leading-relaxed text-[#4F4F4B]">
                Open to advisory collaborations and R&amp;D partnerships alongside doctoral research at King’s College London.
              </p>
            </div>

            <div className="md:col-span-5 flex flex-col items-start md:items-end gap-3">
              <button
                type="button"
                onClick={() => openContact()}
                className="inline-flex items-center gap-2 bg-[#111111] px-5 py-2.5 text-sm font-medium text-[#F7F7F5] hover:bg-[#FF4500] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Mail className="h-4 w-4" />
                Book a 20-min call
              </button>
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="text-sm font-medium text-[#111111] hover:text-[#002FA7] transition-colors"
              >
                {CONTACT_EMAIL}
              </a>
            </div>
          </div>

          {/* Structured 3-column metadata band */}
          <div className="grid grid-cols-1 gap-8 border-t border-[#D4D4CE] py-10 sm:grid-cols-2 md:grid-cols-12">
            <nav aria-label="Footer navigation" className="md:col-span-4 space-y-3">
              <h3 className="text-xs font-medium text-[#4F4F4B]">Explore</h3>
              <ul className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm text-[#111111]">
                {(
                  [
                    { page: 'overview' as PageId, label: 'Overview' },
                    { page: 'sandbox' as PageId, label: 'Sandbox' },
                    { page: 'thesis' as PageId, label: 'Thesis map' },
                    { page: 'diagnostic' as PageId, label: 'Diagnostic' },
                    { page: 'field-notes' as PageId, label: 'Field notes' },
                  ] as const
                ).map((item) => (
                  <li key={item.page}>
                    <button
                      type="button"
                      onClick={() => navigate(item.page)}
                      className="text-left hover:text-[#002FA7] transition-colors cursor-pointer"
                    >
                      {item.label}
                    </button>
                  </li>
                ))}
              </ul>
            </nav>

            <div className="md:col-span-4 space-y-3">
              <h3 className="text-xs font-medium text-[#4F4F4B]">Experience</h3>
              <p className="text-sm leading-relaxed text-[#111111]">
                Facilitation and inclusive design with Tate Modern, UAL, and NFTS StoryFutures.
              </p>
            </div>

            <div className="md:col-span-4 space-y-3">
              <h3 className="text-xs font-medium text-[#4F4F4B]">Recognition</h3>
              <p className="text-sm leading-relaxed text-[#111111]">
                Winner of the 2025 Toyota Racing Development Award for Best in Real Time Analytics.
              </p>
            </div>
          </div>

          {/* Quiet bottom colophon */}
          <div className="flex flex-col gap-3 border-t border-[#D4D4CE] py-6 sm:flex-row sm:items-center sm:justify-between text-xs text-[#4F4F4B]">
            <span>© 2026 Danielle Royer · London, UK</span>
            <button
              type="button"
              onClick={() => setShowLoader(true)}
              className="inline-flex items-center gap-1.5 self-start sm:self-auto text-[#4F4F4B] hover:text-[#111111] transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Replay intro
            </button>
          </div>
        </div>
      </footer>

      <ContactDrawer
        open={drawerOpen}
        initialContext={drawerContext}
        onClose={() => setDrawerOpen(false)}
      />
    </div>
  );
}
