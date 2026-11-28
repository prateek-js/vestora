import type { Holding } from '../types/wealth';

/**
 * Portfolio data health (Task 10): provenance-aware checks that surface
 * which numbers are reported, estimated, inferred, or outdated — without
 * changing any financial or tax calculation. Checks are non-mutating.
 *
 * "Stale" applies only to NAV-sourced values whose PUBLICATION date (asOf)
 * is more than STALE_NAV_DAYS calendar days before today. Unknown dates are
 * flagged as unknown, never silently treated as fresh or stale.
 */

export const STALE_NAV_DAYS = 7;

export type HealthField =
  | 'purchaseDate'
  | 'maturityDate'
  | 'units'
  | 'schemeCode'
  | 'costBasis'
  | 'valuation';

export interface HealthIssue {
  id: string;
  holdingId: string;
  field: HealthField;
  severity: 'warning' | 'info';
  code: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function daysBetween(fromIso: string, toIso: string): number {
  const from = new Date(`${fromIso}T00:00:00Z`).getTime();
  const to = new Date(`${toIso}T00:00:00Z`).getTime();
  return Math.round((to - from) / DAY_MS);
}

const DATED_CATEGORIES = new Set(['FIXED_DEPOSIT', 'RECURRING_DEPOSIT', 'CORP_BOND', 'GOVT_BOND', 'SOVEREIGN_GOLD_BOND']);
const FUND_CATEGORIES = new Set(['MUTUAL_FUND']);

/** Runs all health checks; returns issues sorted by holding order. */
export function checkPortfolioHealth(holdings: Holding[], today: string): HealthIssue[] {
  const issues: HealthIssue[] = [];

  for (const h of holdings) {
    const push = (field: HealthField, severity: HealthIssue['severity'], code: string) => {
      issues.push({ id: `${h.id}:${code}`, holdingId: h.id, field, severity, code });
    };

    // Valuation provenance
    const valuation = h.meta?.valuation;
    if (!valuation) {
      push('valuation', 'info', 'unknown-valuation-date');
    } else if (valuation.source === 'nav') {
      if (!valuation.asOf) {
        push('valuation', 'info', 'unknown-valuation-date');
      } else {
        const age = daysBetween(valuation.asOf, today);
        if (age > STALE_NAV_DAYS) {
          push('valuation', 'warning', 'stale-nav');
        }
      }
    }

    // Purchase date
    if (!h.purchaseDate || h.meta?.purchaseDateQuality === 'unknown') {
      push('purchaseDate', 'info', 'missing-purchase-date');
    } else if (h.meta?.purchaseDateQuality === 'estimated') {
      push('purchaseDate', 'info', 'estimated-purchase-date');
    }

    // Maturity date: only meaningful for dated instruments
    if (DATED_CATEGORIES.has(h.category) && !h.maturityDate) {
      push('maturityDate', 'warning', 'missing-maturity-date');
    }

    // Mutual-fund specifics
    if (FUND_CATEGORIES.has(h.category)) {
      if (h.meta?.unitsKind === 'inferred') {
        push('units', 'info', 'inferred-units');
      }
      if (!h.schemeCode) {
        push('schemeCode', 'info', 'missing-scheme-code');
      }
    }

    // Cost basis quality
    if (h.meta?.costBasis === 'estimated') {
      push('costBasis', 'info', 'estimated-cost-basis');
    } else if (h.meta?.costBasis === 'unknown') {
      push('costBasis', 'info', 'unknown-cost-basis');
    }
  }

  return issues;
}

/**
 * A short, honest label for where a holding's current value came from and
 * how fresh it is. Never claims "live": manual values say when they were
 * updated, NAV values say the publication date, unknown stays unknown.
 */
export function valuationLabel(h: Holding, today: string): string {
  const valuation = h.meta?.valuation;
  if (!valuation) return 'Value provenance unknown';
  switch (valuation.source) {
    case 'manual': {
      if (!valuation.updatedAt) return 'Manual value (no date)';
      const asOfDate = valuation.updatedAt.slice(0, 10);
      const age = daysBetween(asOfDate, today);
      return age <= 0 ? 'Updated today' : `Manual update ${age} day${age === 1 ? '' : 's'} ago`;
    }
    case 'nav': {
      if (!valuation.asOf) return 'NAV value (date unknown)';
      const age = daysBetween(valuation.asOf, today);
      if (age > STALE_NAV_DAYS) return `NAV from ${valuation.asOf} (stale)`;
      return age === 0 ? `NAV as of today (${valuation.asOf})` : `NAV published ${age} day${age === 1 ? '' : 's'} ago`;
    }
    case 'import':
      return 'Value from imported file';
    case 'simulation':
      return 'Simulated value';
    default:
      return 'Value provenance unknown';
  }
}
