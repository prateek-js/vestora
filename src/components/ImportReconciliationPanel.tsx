import React, { useEffect, useMemo, useState, type MutableRefObject } from 'react';
import { AlertTriangle, GitCompareArrows } from 'lucide-react';
import type { Holding } from '../types/wealth';
import type { ImportPreview } from '../types/portfolioImport';
import type { ReconciliationDecision } from '../utils/importReconciliation';
import {
  defaultDecisions,
  findImportMatches,
  reconcileImport,
} from '../utils/importReconciliation';
import { formatCurrency } from '../utils/currency';

interface ImportReconciliationPanelProps {
  existing: Holding[];
  incoming: Holding[];
  sourceFormat: ImportPreview['sourceFormat'];
  /** Reports readiness (all matches decided) and a summary line upward. */
  onDecided: (ready: boolean, summary: string) => void;
  /** The parent reads the final decisions from here on Apply. */
  summaryRef: MutableRefObject<(() => ReconciliationDecision[]) | null>;
}

const CONFIDENCE_COPY: Record<string, string> = {
  'exact-id': 'Same Vestora backup ID',
  'strong-reference': 'Same fund/scheme and institution',
  'possible-name': 'Similar name — verify before updating',
};

/**
 * Per-row reconciliation review (Task 13). Shown inside the assistant's
 * review step when appending: each match gets Update / Keep both / Skip.
 * Ambiguous matches block Apply rather than guess.
 */
export const ImportReconciliationPanel: React.FC<ImportReconciliationPanelProps> = ({
  existing,
  incoming,
  sourceFormat,
  onDecided,
  summaryRef,
}) => {
  const matches = useMemo(() => findImportMatches(existing, incoming, sourceFormat), [existing, incoming, sourceFormat]);
  const [decisions, setDecisions] = useState<ReconciliationDecision[]>(() => defaultDecisions(existing, incoming, sourceFormat));

  // Re-derive defaults when the incoming set changes identity.
  useEffect(() => {
    setDecisions(defaultDecisions(existing, incoming, sourceFormat));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incoming]);

  const decisionFor = (incomingId: string): ReconciliationDecision | undefined =>
    decisions.find((d) => d.incomingId === incomingId);

  const setDecision = (incomingId: string, action: ReconciliationDecision['action'], targetId?: string) => {
    setDecisions((prev) => {
      const next = prev.filter((d) => d.incomingId !== incomingId);
      next.push({ incomingId, action, ...(action === 'update' ? { targetId } : {}) });
      return next;
    });
  };

  const pending = matches.filter((m) => !decisionFor(m.incomingId));
  const ready = pending.length === 0;

  // Compute totals and expose decisions upward.
  const totals = useMemo(() => {
    if (!ready) return null;
    try {
      return reconcileImport(existing, incoming, decisions, () => `h-merged-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
    } catch {
      return null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, decisions, existing, incoming]);

  useEffect(() => {
    summaryRef.current = ready
      ? () => decisions
      : null;
    if (ready) {
      onDecided(true, totals ? `${totals.added} added · ${totals.updated} updated · ${totals.skipped} skipped` : 'Some decisions conflict — resolve them before applying.');
    } else {
      onDecided(false, `${pending.length} row${pending.length === 1 ? '' : 's'} need a decision`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, totals?.added, totals?.updated, totals?.skipped, pending.length]);

  if (matches.length === 0) {
    return (
      <div className="flex items-center gap-2 rounded-lg bg-mist border border-slate-700 px-3 py-2 text-2xs text-ink/70">
        <GitCompareArrows className="w-3.5 h-3.5 shrink-0" />
        <span>No overlaps detected with your existing holdings — all rows will be added.</span>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-slate-700 bg-mist p-3 space-y-2">
      <div className="flex items-center gap-1.5 text-2xs font-mono uppercase tracking-wider text-ink/70">
        <GitCompareArrows className="w-3.5 h-3.5" />
        Overlaps with existing holdings
      </div>

      {matches.map((m) => {
        const incomingRow = incoming.find((i) => i.id === m.incomingId);
        const decision = decisionFor(m.incomingId);
        return (
          <div key={m.incomingId} className="rounded-lg border border-slate-700 bg-paper p-2.5 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="font-semibold text-ink truncate">{incomingRow?.name}</div>
                <div className="text-2xs text-ink/70 mt-0.5">
                  {CONFIDENCE_COPY[m.confidence]}
                  {m.withinFile && ' · duplicated within this file'}
                  {m.existingIds.length > 0 && (() => {
                    const target = existing.find((e) => e.id === decision?.targetId) ?? existing.find((e) => e.id === m.existingIds[0]);
                    return target ? ` · matches ${target.name} (${formatCurrency(target.currentValue, { compact: true })})` : '';
                  })()}
                </div>
              </div>
            </div>

            {m.confidence !== 'exact-id' && m.existingIds.length > 0 && (
              <div className="mt-1.5 flex items-center gap-1.5" role="radiogroup" aria-label={`Decision for ${incomingRow?.name}`}>
                {(['update', 'keep-both', 'skip'] as const).map((action) => (
                  <button
                    key={action}
                    type="button"
                    role="radio"
                    aria-checked={decision?.action === action}
                    onClick={() => setDecision(m.incomingId, action, m.existingIds[0])}
                    className={`px-2 py-1 text-2xs font-medium rounded transition-colors ${
                      decision?.action === action ? 'bg-ink text-paper' : 'text-ink/70 bg-mist border border-slate-700 hover:border-ink/40'
                    }`}
                  >
                    {action === 'update' ? 'Update existing' : action === 'keep-both' ? 'Keep both' : 'Skip row'}
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      })}

      {pending.length > 0 && (
        <div className="flex items-start gap-2 text-2xs text-amber-700 bg-amber-500/10 border border-amber-500/30 rounded-lg px-2.5 py-2">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{pending.length} row{pending.length === 1 ? '' : 's'} still need a decision before applying.</span>
        </div>
      )}

      {ready && totals && (
        <div className="text-2xs text-emerald-800 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-2.5 py-2 font-medium">
          Result: {totals.added} added · {totals.updated} updated · {totals.skipped} skipped
        </div>
      )}
    </div>
  );
};
