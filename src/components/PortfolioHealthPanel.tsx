import React, { useMemo } from 'react';
import { HeartPulse, AlertTriangle, Info, ChevronDown, ChevronUp } from 'lucide-react';
import type { Holding } from '../types/wealth';
import { checkPortfolioHealth, valuationLabel, type HealthIssue } from '../utils/portfolioHealth';

interface PortfolioHealthPanelProps {
  holdings: Holding[];
  today: string;
  /** Edit navigates to the ledger with the holding highlighted. */
  onFixHolding?: (holdingId: string) => void;
}

const ISSUE_COPY: Record<string, { label: string; hint: string }> = {
  'stale-nav': { label: 'NAV quote is stale', hint: 'The fund value comes from a NAV published more than a week ago — refresh NAVs from the Menu to update it.' },
  'unknown-valuation-date': { label: 'Value date unknown', hint: 'This value has no recorded date. Update it (inline or via NAV refresh) so freshness can be tracked.' },
  'missing-purchase-date': { label: 'No purchase date', hint: 'Adding the purchase date improves tax-holding-period clarity.' },
  'estimated-purchase-date': { label: 'Purchase date estimated', hint: 'The import could not read the purchase date; a placeholder was assumed. Correct it when you can.' },
  'missing-maturity-date': { label: 'No maturity date', hint: 'Deposits and bonds are tracked on the Maturity Radar by their maturity date — adding it keeps reminders working.' },
  'inferred-units': { label: 'Units inferred', hint: 'Units were derived from the value at the first NAV refresh. Enter the exact unit count if you have it.' },
  'missing-scheme-code': { label: 'No AMFI scheme code', hint: 'Without a scheme code, live NAV refresh cannot reach this fund. Map it via Menu → Refresh NAVs.' },
  'estimated-cost-basis': { label: 'Cost basis estimated', hint: 'The invested amount was derived from the current value during import. Enter the actual invested amount for accurate gains.' },
  'unknown-cost-basis': { label: 'Cost basis unknown', hint: 'No invested amount on record for this holding.' },
};

/**
 * Data-health panel (Task 10): actionable provenance issues, warnings first.
 * Never mutates holdings; corrections go through the ledger.
 */
export const PortfolioHealthPanel: React.FC<PortfolioHealthPanelProps> = ({ holdings, today, onFixHolding }) => {
  const [collapsed, setCollapsed] = React.useState(false);
  const issues = useMemo<HealthIssue[]>(() => checkPortfolioHealth(holdings, today), [holdings, today]);

  const warnings = issues.filter((i) => i.severity === 'warning');
  const infos = issues.filter((i) => i.severity === 'info');
  const holdingById = useMemo(() => new Map(holdings.map((h) => [h.id, h])), [holdings]);

  if (issues.length === 0) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-800">
        <HeartPulse className="w-4 h-4 shrink-0" />
        <span>All holdings look complete — every value has provenance and no quote is stale.</span>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-700 bg-paper p-4">
      <button
        type="button"
        onClick={() => setCollapsed((c) => !c)}
        className="flex w-full items-center justify-between gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 rounded-lg"
        aria-expanded={!collapsed}
      >
        <span className="flex items-center gap-2 min-w-0">
          <HeartPulse className="w-4 h-4 text-amber-700 shrink-0" />
          <span className="text-sm font-bold text-ink">
            Data health: {warnings.length} need{warnings.length === 1 ? 's' : ''} attention, {infos.length} note{infos.length === 1 ? '' : 's'}
          </span>
        </span>
        {collapsed ? <ChevronDown className="w-4 h-4 text-ink/60" /> : <ChevronUp className="w-4 h-4 text-ink/60" />}
      </button>

      {!collapsed && (
        <ul className="mt-3 space-y-2">
          {[...warnings, ...infos].map((issue) => {
            const h = holdingById.get(issue.holdingId);
            const copy = ISSUE_COPY[issue.code] ?? { label: issue.code, hint: '' };
            const isWarning = issue.severity === 'warning';
            return (
              <li
                key={issue.id}
                className={`flex items-start gap-2.5 rounded-lg border px-3 py-2 text-xs ${
                  isWarning
                    ? 'border-amber-500/30 bg-amber-500/10'
                    : 'border-slate-700 bg-mist'
                }`}
              >
                {isWarning ? (
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                ) : (
                  <Info className="w-3.5 h-3.5 text-ink/60 shrink-0 mt-0.5" />
                )}
                <span className="min-w-0">
                  <span className="block font-semibold text-ink">
                    {h ? `${h.name}: ` : ''}{copy.label}
                    {h && <span className="ml-1.5 font-normal text-ink/60 font-mono">{valuationLabel(h, today)}</span>}
                  </span>
                  {copy.hint && <span className="block text-2xs text-ink/70 mt-0.5">{copy.hint}</span>}
                </span>
                {onFixHolding && h && (
                  <button
                    type="button"
                    onClick={() => onFixHolding(issue.holdingId)}
                    className="ml-auto shrink-0 text-2xs font-semibold text-emerald-700 hover:text-emerald-800 underline underline-offset-2"
                  >
                    Fix
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
