import { useEffect, useState } from 'react';
import { Check, Copy, Mail, X } from 'lucide-react';
import { CONTACT_EMAIL } from '../data/fieldNotesData';

interface ContactDrawerProps {
  open: boolean;
  initialContext: string;
  onClose: () => void;
}

const CALL_WINDOWS = ['Morning (GMT)', 'Afternoon (GMT)', 'Flexible'] as const;

export function ContactDrawer({ open, initialContext, onClose }: ContactDrawerProps) {
  const [name, setName] = useState('');
  const [org, setOrg] = useState('');
  const [email, setEmail] = useState('');
  const [callWindow, setCallWindow] = useState<(typeof CALL_WINDOWS)[number]>('Afternoon (GMT)');
  const [notes, setNotes] = useState(initialContext);
  const [submitted, setSubmitted] = useState(false);
  const [copiedBrief, setCopiedBrief] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);

  useEffect(() => {
    setNotes(initialContext);
    setSubmitted(false);
    setCopiedBrief(false);
    setCopiedEmail(false);
  }, [initialContext, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const summary = [
    `Name: ${name || '(not provided)'}`,
    `Organisation: ${org || '(not provided)'}`,
    `Reply email: ${email || '(not provided)'}`,
    `Preferred 20-min call window: ${callWindow}`,
    '',
    notes || 'Scoping chat enquiry for Q2 2027 spatial diagnostic advisory.',
  ].join('\n');

  const mailtoHref = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
    `Spatial diagnostic call: ${org || name || 'Q2 2027'}`
  )}&body=${encodeURIComponent(summary)}`;

  const handleCopyBrief = async () => {
    try {
      await navigator.clipboard.writeText(summary);
      setCopiedBrief(true);
      window.setTimeout(() => setCopiedBrief(false), 1800);
    } catch {
      setCopiedBrief(false);
    }
  };

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 1800);
    } catch {
      setCopiedEmail(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#111111]/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="contact-drawer-title"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-md flex-col border-l border-[#111111] bg-[#F7F7F5] p-6 sm:p-8 overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#111111] pb-5">
          <div>
            <p className="font-mono text-xs text-[#4F4F4B]">Q2 2027 advisory intake</p>
            <h2 id="contact-drawer-title" className="mt-1 font-semi-expanded text-2xl font-bold text-[#111111]">
              Book a 20-min call
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close contact drawer"
            className="flex h-9 w-9 shrink-0 items-center justify-center border border-[#111111] bg-[#FFFFFF] text-[#111111] hover:bg-[#111111] hover:text-[#F7F7F5] transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Direct email strip */}
        <div className="mt-5 flex items-center justify-between gap-3 border border-[#D4D4CE] bg-[#FFFFFF] px-3.5 py-2.5">
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="font-mono text-xs font-medium text-[#111111] underline underline-offset-4 hover:text-[#002FA7] transition-colors truncate"
          >
            {CONTACT_EMAIL}
          </a>
          <button
            type="button"
            onClick={handleCopyEmail}
            className="inline-flex items-center gap-1 font-mono text-[11px] text-[#4F4F4B] hover:text-[#111111] cursor-pointer shrink-0"
          >
            {copiedEmail ? <Check className="h-3.5 w-3.5 text-[#002FA7]" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedEmail ? 'Copied' : 'Copy'}
          </button>
        </div>

        {submitted ? (
          <div className="mt-6 space-y-5">
            <div className="border border-[#111111] bg-[#FFFFFF] p-5">
              <p className="font-mono text-xs text-[#002FA7]">Ready to send to {CONTACT_EMAIL}</p>
              <p className="mt-2 text-sm leading-relaxed text-[#111111]">
                Your scoping note is formatted and ready. Click below to open it in your email app addressed directly to Danielle, or copy the brief to paste anywhere.
              </p>
              <pre className="mt-4 whitespace-pre-wrap border-t border-[#EAEAE6] pt-4 font-mono text-[11px] leading-relaxed text-[#4F4F4B]">
                {summary}
              </pre>
            </div>

            <div className="flex flex-wrap gap-3">
              <a
                href={mailtoHref}
                className="inline-flex items-center gap-2 bg-[#111111] px-5 py-2.5 text-xs font-medium text-[#F7F7F5] hover:bg-[#002FA7] transition-colors"
              >
                <Mail className="h-3.5 w-3.5" />
                Send via email app
              </a>
              <button
                type="button"
                onClick={handleCopyBrief}
                className="inline-flex items-center gap-2 border border-[#111111] bg-[#FFFFFF] px-4 py-2.5 text-xs font-medium text-[#111111] hover:bg-[#EAEAE6] transition-colors cursor-pointer"
              >
                {copiedBrief ? <Check className="h-3.5 w-3.5 text-[#002FA7]" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedBrief ? 'Copied brief' : 'Copy brief'}
              </button>
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="px-2 py-2.5 font-mono text-xs text-[#4F4F4B] underline underline-offset-4 hover:text-[#111111] cursor-pointer"
              >
                Edit details
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSubmitted(true);
            }}
            className="mt-6 flex flex-1 flex-col justify-between gap-6"
          >
            <div className="space-y-4">
              <p className="text-sm leading-relaxed text-[#4F4F4B]">
                Send a short note about the site and the friction point. No slide decks or data dumps needed for a first conversation.
              </p>

              <div>
                <label htmlFor="contact-name" className="mb-1.5 block font-mono text-xs text-[#111111]">
                  Your name
                </label>
                <input
                  id="contact-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Mercer"
                  className="w-full border border-[#111111] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#111111] placeholder:text-[#8E8E84] focus:border-[#002FA7] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="contact-org" className="mb-1.5 block font-mono text-xs text-[#111111]">
                  Venue or organisation
                </label>
                <input
                  id="contact-org"
                  type="text"
                  value={org}
                  onChange={(e) => setOrg(e.target.value)}
                  placeholder="Museum, garden, hotel, or transit operator"
                  className="w-full border border-[#111111] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#111111] placeholder:text-[#8E8E84] focus:border-[#002FA7] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="contact-email" className="mb-1.5 block font-mono text-xs text-[#111111]">
                  Your email
                </label>
                <input
                  id="contact-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@organisation.org"
                  className="w-full border border-[#111111] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#111111] placeholder:text-[#8E8E84] focus:border-[#002FA7] focus:outline-none"
                />
              </div>

              <div>
                <span className="mb-1.5 block font-mono text-xs text-[#111111]">
                  Preferred call window
                </span>
                <div className="grid grid-cols-3 border border-[#111111] bg-[#FFFFFF]">
                  {CALL_WINDOWS.map((slot, i) => {
                    const active = callWindow === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setCallWindow(slot)}
                        className={`px-2 py-2 text-[11px] font-mono transition-colors cursor-pointer ${
                          i < 2 ? 'border-r border-[#D4D4CE]' : ''
                        } ${
                          active ? 'bg-[#111111] text-[#F7F7F5]' : 'text-[#111111] hover:bg-[#EAEAE6]'
                        }`}
                      >
                        {slot.replace(' (GMT)', '')}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label htmlFor="contact-notes" className="mb-1.5 block font-mono text-xs text-[#111111]">
                  Space context & friction point
                </label>
                <textarea
                  id="contact-notes"
                  rows={5}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="What space are you looking at, and where does flow break down?"
                  className="w-full border border-[#111111] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#111111] placeholder:text-[#8E8E84] focus:border-[#002FA7] focus:outline-none resize-none"
                />
              </div>
            </div>

            <div className="space-y-3 border-t border-[#111111] pt-5">
              <button
                type="submit"
                className="w-full bg-[#111111] px-5 py-3 text-sm font-medium text-[#F7F7F5] hover:bg-[#002FA7] transition-colors cursor-pointer"
              >
                Draft email to Danielle
              </button>
              <a
                href={mailtoHref}
                className="block text-center font-mono text-[11px] text-[#4F4F4B] underline underline-offset-4 hover:text-[#111111] transition-colors"
              >
                Or open {CONTACT_EMAIL} directly
              </a>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
