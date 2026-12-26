import { useState } from 'react';
import { Menu, X } from 'lucide-react';

export type PageId = 'overview' | 'sandbox' | 'thesis' | 'diagnostic' | 'field-notes';

interface HeaderProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  onBookCall: () => void;
}

const NAV_LINKS: { id: PageId; label: string }[] = [
  { id: 'sandbox', label: 'Sandbox' },
  { id: 'thesis', label: 'Thesis map' },
  { id: 'diagnostic', label: 'Diagnostic' },
  { id: 'field-notes', label: 'Field notes' },
];

export function Header({ activePage, onNavigate, onBookCall }: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[#111111] bg-[#F7F7F5]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-5 sm:px-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => {
            onNavigate('overview');
            setMenuOpen(false);
          }}
          className="font-semi-expanded text-base sm:text-lg font-bold tracking-[-0.02em] text-[#111111] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Danielle Royer
        </button>

        {/* Zone 2: Clean single-line page navigation links */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7">
          {NAV_LINKS.map((link) => {
            const isActive = activePage === link.id;
            return (
              <button
                key={link.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onNavigate(link.id)}
                className={`text-sm font-medium underline-offset-[6px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'text-[#002FA7] underline decoration-[1.5px]'
                    : 'text-[#4F4F4B] hover:text-[#FF4500] hover:underline'
                }`}
              >
                {link.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onBookCall}
            className="hidden sm:inline-flex items-center bg-[#111111] px-4 py-2 text-xs font-medium text-[#F7F7F5] hover:bg-[#FF4500] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Book a call
          </button>
          <button
            type="button"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            onClick={() => setMenuOpen((v) => !v)}
            className="flex md:hidden h-9 w-9 items-center justify-center border border-[#111111] bg-[#FFFFFF] text-[#111111] cursor-pointer"
          >
            {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Compact mobile navigation drawer */}
      {menuOpen && (
        <div className="border-t border-[#D4D4CE] bg-[#F7F7F5] px-5 py-4 md:hidden">
          <nav className="flex flex-col gap-3">
            <button
              type="button"
              onClick={() => {
                onNavigate('overview');
                setMenuOpen(false);
              }}
              className={`text-left text-sm py-1 cursor-pointer ${
                activePage === 'overview' ? 'font-bold text-[#111111]' : 'font-medium text-[#4F4F4B]'
              }`}
            >
              Overview
            </button>
            {NAV_LINKS.map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => {
                  onNavigate(link.id);
                  setMenuOpen(false);
                }}
                className={`text-left text-sm py-1 cursor-pointer ${
                  activePage === link.id ? 'font-bold text-[#111111]' : 'font-medium text-[#4F4F4B]'
                }`}
              >
                {link.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onBookCall();
              }}
              className="mt-2 w-full bg-[#111111] px-4 py-2.5 text-xs font-medium text-[#F7F7F5] cursor-pointer"
            >
              Book a call
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
