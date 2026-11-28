import type { Holding } from '../types/wealth';
import type { AppTab } from './tabRouting';
import { daysBetween } from './maturity';

/**
 * The single most useful thing to look at right after a portfolio review.
 * One insight, factual, no promises: matured → maturing within 30 days →
 * concentration → missing detail → neutral summary. Empty data means "show
 * setup guidance", never a zero-value insight.
 *
 * Pure selection: dismissal/seen state lives in onboarding (fingerprint-
 * bound), not here.
 */

export interface FirstInsight {
  id: string;
  kind: 'matured' | 'maturing' | 'concentration' | 'missing-detail' | 'summary';
  holdingId?: string;
  target: AppTab;
  title: string;
  description: string;
}

const CONCENTRATION_THRESHOLD_PCT = 20;

function daysUntil(h: Holding, today: string): number | null {
  if (!h.maturityDate) return null;
  return daysBetween(today, h.maturityDate);
}

function withDerivedGains(holdings: Holding[]): Holding[] {
  return holdings.map((h) => ({
    ...h,
    unrealizedGain: Number((h.currentValue - h.investedAmount).toFixed(2)),
  }));
}

export function selectFirstInsight(holdings: Holding[], today: string): FirstInsight | null {
  if (holdings.length === 0) return null;

  // 1. Matured: the most urgent — idle capital earning nothing.
  const matured = holdings
    .filter((h) => {
      const d = daysUntil(h, today);
      return (h.isMatured || (d !== null && d <= 0));
    })
    .sort((a, b) => {
      const da = a.maturityDate ?? '';
      const db = b.maturityDate ?? '';
      if (da !== db) return da < db ? -1 : 1;
      return a.id < b.id ? -1 : 1;
    });
  if (matured.length > 0) {
    const h = matured[0];
    const total = matured.reduce((acc, x) => acc + x.currentValue, 0);
    return {
      id: 'ins-first-matured',
      kind: 'matured',
      holdingId: h.id,
      target: 'radar',
      title:
        matured.length === 1
          ? `${h.name} has matured`
          : `${matured.length} deposits have matured`,
      description:
        matured.length === 1
          ? 'It finished its term and is sitting idle. Compare reinvestment options on the Maturity Radar.'
          : `₹${Math.round(total).toLocaleString('en-IN')} across these deposits is idle. Compare reinvestment options on the Maturity Radar.`,
    };
  }

  // 2. Maturing within 30 days: pre-plan the deployment.
  const upcoming = holdings
    .filter((h) => {
      const d = daysUntil(h, today);
      return d !== null && d > 0 && d <= 30;
    })
    .sort((a, b) => (daysUntil(a, today) ?? 0) - (daysUntil(b, today) ?? 0));
  if (upcoming.length > 0) {
    const h = upcoming[0];
    const d = daysUntil(h, today) ?? 0;
    return {
      id: 'ins-first-maturing',
      kind: 'maturing',
      holdingId: h.id,
      target: 'radar',
      title: `${h.name} matures in ${d} day${d === 1 ? '' : 's'}`,
      description:
        'Pre-plan where this money goes — compare Guaranteed, Low, Moderate, and High-growth alternatives on the Maturity Radar.',
    };
  }

  // 3. Concentration: one holding dominating the ledger.
  const totalValue = holdings.reduce((acc, h) => acc + h.currentValue, 0);
  if (holdings.length >= 2 && totalValue > 0) {
    const top = [...holdings].sort((a, b) => b.currentValue - a.currentValue)[0];
    const pct = (top.currentValue / totalValue) * 100;
    if (pct > CONCENTRATION_THRESHOLD_PCT + 30) {
      // Materially dominant (top >50%): flag it. The plain >20% check would
      // fire on ordinary two-holding ledgers; the first insight should point
      // at an actual imbalance.
      return {
        id: 'ins-first-concentration',
        kind: 'concentration',
        holdingId: top.id,
        target: 'tax',
        title: `${top.name} is ${Math.round(pct)}% of your portfolio`,
        description:
          'A single holding this large moves your whole portfolio with it. The Tax & Insights tab shows concentration details and diversification levers.',
      };
    }
  }

  // 4. Missing detail: a dated instrument without a maturity date.
  const incomplete = holdings.find(
    (h) =>
      (h.category === 'FIXED_DEPOSIT' || h.category === 'RECURRING_DEPOSIT' || h.category === 'CORP_BOND' || h.category === 'GOVT_BOND') &&
      !h.maturityDate
  );
  if (incomplete) {
    return {
      id: 'ins-first-missing-detail',
      kind: 'missing-detail',
      holdingId: incomplete.id,
      target: 'overview',
      title: `Add a maturity date to ${incomplete.name}`,
      description:
        'Deposits and bonds are tracked on the Maturity Radar by their maturity date — adding it lets Vestora warn you before the money sits idle.',
    };
  }

  // 5. Neutral summary: everything looked at, nothing urgent.
  const gains = withDerivedGains(holdings);
  const invested = gains.reduce((acc, h) => acc + h.investedAmount, 0);
  const current = gains.reduce((acc, h) => acc + h.currentValue, 0);
  const pct = invested > 0 ? Math.round(((current - invested) / invested) * 100) : 0;
  const direction = pct >= 0 ? 'up' : 'down';
  return {
    id: 'ins-first-summary',
    kind: 'summary',
    target: 'overview',
    title: `${holdings.length} holdings, ${Math.abs(pct)}% ${direction} overall`,
    description:
      'That is the shape of your portfolio today. Rebalance, stress-test, or review taxes from the tabs above — everything stays on this device.',
  };
}
