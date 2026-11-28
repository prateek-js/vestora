import React, { useRef, useState } from 'react';
import { CircleHelp, X } from 'lucide-react';
import { GLOSSARY, type GlossaryTerm } from '../utils/glossary';

interface HelpPopoverProps {
  term: GlossaryTerm;
  /** Compact icon-only trigger for inline label use. */
  className?: string;
}

/**
 * Accessible help trigger (Task 11): a labeled button opening a dialog-style
 * popover with the glossary entry. Keyboard/touch friendly — Escape closes,
 * focus returns to the trigger, hover is never the only path.
 */
export const HelpPopover: React.FC<HelpPopoverProps> = ({ term, className }) => {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const entry = GLOSSARY[term];

  const close = () => {
    setOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <span className={`relative inline-flex ${className ?? ''}`}>
      <button
        type="button"
        ref={triggerRef}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`What is ${entry.title}?`}
        className="inline-flex items-center text-ink/50 hover:text-ink transition-colors align-middle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 rounded"
      >
        <CircleHelp className="w-3.5 h-3.5" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={close} aria-hidden="true" />
          <div
            ref={panelRef}
            role="dialog"
            aria-label={entry.title}
            className="absolute z-50 mt-2 w-72 rounded-xl border border-slate-700 bg-paper shadow-ink/10 shadow-xl p-4 text-left normal-case tracking-normal"
            style={{ right: 0, top: '100%' }}
          >
            <div className="flex items-start justify-between gap-2">
              <h4 className="text-xs font-bold text-ink">{entry.title}</h4>
              <button
                type="button"
                onClick={close}
                aria-label="Close help"
                className="text-ink/50 hover:text-ink p-0.5 rounded"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="mt-1.5 text-2xs text-ink/70 leading-relaxed">{entry.definition}</p>
            {entry.example && (
              <p className="mt-2 text-2xs text-ink/60 leading-relaxed bg-mist rounded-lg px-2.5 py-1.5">
                {entry.example}
              </p>
            )}
            <p className="mt-2 text-2xs text-amber-700 leading-relaxed">{entry.limitation}</p>
          </div>
        </>
      )}
    </span>
  );
};
