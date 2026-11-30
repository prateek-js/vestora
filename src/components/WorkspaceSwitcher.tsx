import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, FlaskConical, User } from 'lucide-react';
import type { WorkspaceKind } from '../types/portfolioWorkspace';

interface WorkspaceSwitcherProps {
  active: WorkspaceKind;
  hasPersonal: boolean;
  /** True when the personal slot holds no holdings (scratch state). */
  onSwitch: (target: WorkspaceKind) => void;
  /** Opens the sample-mode explainer (same action as switching to sample). */
}

/**
 * Sample/personal toggle in the app header. Switching to sample never clears
 * personal data (it stays saved); the active slot is labeled everywhere so
 * the visitor always knows which ledger they are editing.
 */
export const WorkspaceSwitcher: React.FC<WorkspaceSwitcherProps> = ({
  active,
  hasPersonal,
  onSwitch,
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const label = active === 'sample' ? 'Sample portfolio' : 'My portfolio';
  const shortLabel = active === 'sample' ? 'Sample' : 'Mine';

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        className={`inline-flex items-center gap-1 sm:gap-1.5 rounded-lg px-2 sm:px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 ${
          active === 'sample'
            ? 'bg-amber-500/15 text-amber-800 border border-amber-500/40 hover:bg-amber-500/25'
            : 'bg-paper text-ink border border-slate-700 hover:border-ink/40'
        }`}
        title={
          active === 'sample'
            ? 'You are viewing the built-in sample. Your own portfolio is safe — switch back anytime.'
            : 'You are editing your own portfolio.'
        }
      >
        {active === 'sample' ? (
          <FlaskConical className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <User className="w-3.5 h-3.5 shrink-0" />
        )}
        <span className="hidden md:inline">{label}</span>
        <span className="md:hidden">{shortLabel}</span>
        <ChevronDown className="w-3 h-3 opacity-60 shrink-0" aria-hidden="true" />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Switch portfolio view"
          className="absolute left-0 sm:left-0 mt-1.5 w-64 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-700 bg-paper shadow-ink/10 shadow-xl p-1.5 z-50"
        >
          <button
            type="button"
            role="menuitemradio"
            aria-checked={active === 'personal'}
            onClick={() => {
              setOpen(false);
              onSwitch('personal');
            }}
            disabled={!hasPersonal}
            className="w-full text-left rounded-lg px-3 py-2 hover:bg-ink/5 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <span className="block text-xs font-bold text-ink">My portfolio</span>
            <span className="block text-2xs text-ink/70 mt-0.5">
              {hasPersonal ? 'Your own investments, saved in this browser' : 'No personal portfolio yet — start one from the sample view'}
            </span>
          </button>
          <button
            type="button"
            role="menuitemradio"
            aria-checked={active === 'sample'}
            onClick={() => {
              setOpen(false);
              onSwitch('sample');
            }}
            className="w-full text-left rounded-lg px-3 py-2 hover:bg-ink/5 transition-colors"
          >
            <span className="block text-xs font-bold text-ink">Sample portfolio</span>
            <span className="block text-2xs text-ink/70 mt-0.5">
              Try tools with demo data — your own numbers stay saved
            </span>
          </button>
        </div>
      )}
    </div>
  );
};
