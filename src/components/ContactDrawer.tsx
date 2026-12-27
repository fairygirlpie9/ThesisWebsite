import { useEffect, useState } from 'react';
import { Check, Copy, Mail, X } from 'lucide-react';
import { CONTACT_EMAIL } from '../data/fieldNotesData';

interface ContactDrawerProps {
  open: boolean;
  initialContext: string;
  onClose: () => void;
}

export function ContactDrawer({ open, initialContext, onClose }: ContactDrawerProps) {
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [copiedNote, setCopiedNote] = useState(false);

  useEffect(() => {
    setCopiedEmail(false);
    setCopiedNote(false);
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

  const mailtoHref = initialContext
    ? `mailto:${CONTACT_EMAIL}?body=${encodeURIComponent(initialContext)}`
    : `mailto:${CONTACT_EMAIL}`;

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 1800);
    } catch {
      setCopiedEmail(false);
    }
  };

  const handleCopyNote = async () => {
    try {
      await navigator.clipboard.writeText(initialContext);
      setCopiedNote(true);
      window.setTimeout(() => setCopiedNote(false), 1800);
    } catch {
      setCopiedNote(false);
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
            <h2
              id="contact-drawer-title"
              className="font-semi-expanded text-2xl font-bold text-[#111111]"
            >
              Get in touch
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

        <div className="mt-6 space-y-6">
          <p className="text-sm leading-relaxed text-[#4F4F4B]">
            Email me directly about doctoral research, sensory prototyping, or advisory conversations.
          </p>

          <div className="border border-[#111111] bg-[#FFFFFF] p-5 space-y-4">
            <a
              href={mailtoHref}
              className="block font-mono text-base font-medium text-[#111111] underline underline-offset-4 hover:text-[#002FA7] transition-colors break-all"
            >
              {CONTACT_EMAIL}
            </a>

            <div className="flex flex-wrap gap-3">
              <a
                href={mailtoHref}
                className="inline-flex items-center gap-2 bg-[#111111] px-4 py-2.5 text-xs font-medium text-[#F7F7F5] hover:bg-[#002FA7] transition-colors"
              >
                <Mail className="h-3.5 w-3.5" />
                Open email app
              </a>
              <button
                type="button"
                onClick={handleCopyEmail}
                className="inline-flex items-center gap-2 border border-[#111111] bg-[#FFFFFF] px-4 py-2.5 text-xs font-medium text-[#111111] hover:bg-[#EAEAE6] transition-colors cursor-pointer"
              >
                {copiedEmail ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#002FA7]" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy email
                  </>
                )}
              </button>
            </div>
          </div>

          {initialContext && (
            <div className="border border-[#D4D4CE] bg-[#FFFFFF] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-[11px] text-[#4F4F4B]">Note to include</p>
                <button
                  type="button"
                  onClick={handleCopyNote}
                  className="inline-flex items-center gap-1 font-mono text-[11px] text-[#4F4F4B] hover:text-[#111111] cursor-pointer"
                >
                  {copiedNote ? (
                    <Check className="h-3.5 w-3.5 text-[#002FA7]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copiedNote ? 'Copied' : 'Copy note'}
                </button>
              </div>
              <p className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-[#4F4F4B]">
                {initialContext}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
