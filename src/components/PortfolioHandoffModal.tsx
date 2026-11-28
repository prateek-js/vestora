import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Coins, Layers, AlertTriangle } from 'lucide-react';
import type { Holding } from '../types/wealth';
import type { HandoffRecord } from '../utils/portfolioHandoff';
import { useDialogA11y } from '../utils/dialogA11y';
import { formatCurrency } from '../utils/currency';

interface PortfolioHandoffModalProps {
  record: HandoffRecord;
  /** Current personal ledger in the app (may be empty). */
  existingHoldings: Holding[];
  onApply: (holdings: Holding[], strategy: 'replace' | 'append') => void;
  onCancel: () => void;
}

function total(holdings: Holding[]): number {
  return holdings.reduce((acc, h) => acc + h.currentValue, 0);
}

/**
 * Confirmation screen for a demo-to-app handoff. Shows incoming vs existing
 * counts and values; Replace/Add/Cancel are all explicit. Add warns that
 * duplicate rows are not resolved yet. Nothing is committed until Apply.
 */
export const PortfolioHandoffModal: React.FC<PortfolioHandoffModalProps> = ({
  record,
  existingHoldings,
  onApply,
  onCancel,
}) => {
  const [strategy, setStrategy] = useState<'replace' | 'append'>(
    existingHoldings.length === 0 ? 'replace' : 'append'
  );
  const dialogRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const restoreFocusRef = useRef<HTMLElement>(null);
  const [applied, setApplied] = useState(false);

  useDialogA11y({
    open: true,
    dialogRef,
    restoreFocusRef,
    initialFocusRef: headingRef,
    onEscape: () => onCancel(),
  });

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const incomingTotal = useMemo(() => total(record.holdings), [record.holdings]);
  const existingTotal = useMemo(() => total(existingHoldings), [existingHoldings]);

  const apply = () => {
    if (applied) return; // double-click guard: apply once
    setApplied(true);
    onApply(record.holdings, strategy);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="handoff-heading"
    >
      <div
        ref={dialogRef}
        className="bg-paper border border-slate-700 rounded-xl w-full max-w-lg shadow-ink/10 shadow-2xl p-6"
      >
        <h2
          id="handoff-heading"
          ref={headingRef}
          tabIndex={-1}
          className="text-lg font-bold text-ink tracking-tight outline-none"
        >
          Continue your demo investments in the full app?
        </h2>
        <p className="mt-1.5 text-xs text-ink/70 leading-relaxed">
          You staged {record.holdings.length} holding{record.holdings.length === 1 ? '' : 's'} from the guided tour.
          Nothing is saved until you choose below — the tour page stays untouched.
        </p>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-lg border border-slate-700 bg-mist p-3">
            <div className="flex items-center gap-1.5 text-2xs font-mono uppercase tracking-wider text-ink/70">
              <Layers className="w-3.5 h-3.5" /> Incoming from demo
            </div>
            <div className="mt-1 text-lg font-bold font-mono tabular-nums text-ink">
              {formatCurrency(incomingTotal, { compact: true })}
            </div>
            <div className="text-2xs text-ink/70">{record.holdings.length} holdings</div>
          </div>
          <div className="rounded-lg border border-slate-700 bg-mist p-3">
            <div className="flex items-center gap-1.5 text-2xs font-mono uppercase tracking-wider text-ink/70">
              <Coins className="w-3.5 h-3.5" /> Your app portfolio
            </div>
            <div className="mt-1 text-lg font-bold font-mono tabular-nums text-ink">
              {existingHoldings.length > 0 ? formatCurrency(existingTotal, { compact: true }) : 'Empty'}
            </div>
            <div className="text-2xs text-ink/70">
              {existingHoldings.length} holding{existingHoldings.length === 1 ? '' : 's'}
            </div>
          </div>
        </div>

        {existingHoldings.length > 0 && (
          <div className="mt-3 flex items-center gap-2 text-xs" role="radiogroup" aria-label="How to combine the staged holdings">
            <span className="text-ink/70">Action:</span>
            <div className="flex items-center bg-mist border border-slate-700 rounded-lg p-0.5">
              <button
                type="button"
                role="radio"
                aria-checked={strategy === 'append'}
                onClick={() => setStrategy('append')}
                className={`px-3 py-1.5 text-2xs font-medium rounded transition-colors ${
                  strategy === 'append' ? 'bg-ink text-paper' : 'text-ink/70 hover:text-ink'
                }`}
              >
                Add to existing
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={strategy === 'replace'}
                onClick={() => setStrategy('replace')}
                className={`px-3 py-1.5 text-2xs font-medium rounded transition-colors ${
                  strategy === 'replace' ? 'bg-ink text-paper' : 'text-ink/70 hover:text-ink'
                }`}
              >
                Replace all
              </button>
            </div>
          </div>
        )}

        {strategy === 'append' && existingHoldings.length > 0 && (
          <div className="mt-3 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-start gap-2 text-2xs text-amber-700">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>
              Overlapping investments are not detected yet — adding may create duplicate rows. Replace avoids that.
            </span>
          </div>
        )}

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-xs font-medium text-ink/70 hover:text-ink transition-colors rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={apply}
            disabled={applied}
            className="px-4 py-2 text-xs font-semibold text-paper bg-ink hover:bg-ink/90 disabled:opacity-50 rounded-lg transition-colors inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
          >
            <span>{strategy === 'replace' ? 'Replace with demo holdings' : `Add ${record.holdings.length} holdings`}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
