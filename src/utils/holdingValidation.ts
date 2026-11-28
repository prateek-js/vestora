import type { Holding } from '../types/wealth';

/**
 * Runtime validation for holdings crossing a trust boundary (imports,
 * restores, staged handoffs, persisted state). Deliberately broader than
 * form validation: it accepts any well-shaped Holding the app itself would
 * produce, and rejects structurally broken data before it reaches the ledger.
 *
 * Legacy migration (currency renormalisation, maturity recompute) happens
 * BEFORE this check — validateHolding sees post-migration records.
 */

const KNOWN_CATEGORIES = new Set([
  'MUTUAL_FUND',
  'EQUITY_STOCK',
  'FIXED_DEPOSIT',
  'RECURRING_DEPOSIT',
  'SOVEREIGN_GOLD_BOND',
  'GOVT_BOND',
  'CORP_BOND',
  'EPF',
  'PPF',
  'NPS',
  'SAVINGS_CASH',
]);

const KNOWN_TAX_TAGS = new Set(['80C', '80CCD', 'LTCG_EQUITY', 'STCG', 'TAX_EXEMPT_EEE', 'SLAB_INCOME']);

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export interface HoldingValidation {
  valid: boolean;
  errors: string[];
}

function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function isOptionalFiniteNumber(v: unknown): boolean {
  return v === undefined || isFiniteNumber(v);
}

function isOptionalIsoDate(v: unknown): boolean {
  return v === undefined || v === null || (typeof v === 'string' && ISO_DATE.test(v));
}

/** Validates one holding; never throws, never mutates. */
export function validateHolding(h: unknown): HoldingValidation {
  const errors: string[] = [];
  if (typeof h !== 'object' || h === null) {
    return { valid: false, errors: ['Not a holding object'] };
  }
  const rec = h as Record<string, unknown>;

  if (typeof rec.id !== 'string' || rec.id.length === 0) errors.push('id');
  if (typeof rec.name !== 'string' || rec.name.trim().length === 0) errors.push('name');
  if (typeof rec.category !== 'string' || !KNOWN_CATEGORIES.has(rec.category)) errors.push('category');
  if (typeof rec.institution !== 'string') errors.push('institution');
  if (rec.currency !== 'INR') errors.push('currency');
  if (!isFiniteNumber(rec.investedAmount)) errors.push('investedAmount');
  else if (rec.investedAmount <= 0) errors.push('investedAmount>0');
  if (!isFiniteNumber(rec.currentValue)) errors.push('currentValue');
  else if (rec.currentValue < 0) errors.push('currentValue>=0');
  if (!isFiniteNumber(rec.unrealizedGain)) errors.push('unrealizedGain');
  if (!isFiniteNumber(rec.unrealizedGainPct)) errors.push('unrealizedGainPct');
  // An explicitly UNKNOWN purchase date (meta flag) is legitimate data, not
  // a broken record — Task 17. Everything else must be an ISO date.
  const unknownDateDeclared =
    typeof (rec.meta as Record<string, unknown> | undefined)?.purchaseDateQuality === 'string' &&
    (rec.meta as { purchaseDateQuality?: string }).purchaseDateQuality === 'unknown';
  if (unknownDateDeclared) {
    if (typeof rec.purchaseDate !== 'string') errors.push('purchaseDate');
  } else if (typeof rec.purchaseDate !== 'string' || !ISO_DATE.test(rec.purchaseDate)) {
    errors.push('purchaseDate');
  }
  if (!isOptionalIsoDate(rec.maturityDate)) errors.push('maturityDate');
  if (!isOptionalFiniteNumber(rec.interestRatePct)) errors.push('interestRatePct');
  if (!isOptionalFiniteNumber(rec.units)) errors.push('units');
  if (!isOptionalFiniteNumber(rec.navOrPrice)) errors.push('navOrPrice');
  if (!isOptionalFiniteNumber(rec.gain30dPct)) errors.push('gain30dPct');
  if (!isOptionalFiniteNumber(rec.daysToMaturity)) errors.push('daysToMaturity');
  if (typeof rec.taxTag !== 'string' || !KNOWN_TAX_TAGS.has(rec.taxTag)) errors.push('taxTag');

  return { valid: errors.length === 0, errors };
}

/** Assigns collision-free IDs to holdings whose IDs are missing or duplicated. */
export function dedupeHoldingIds(holdings: Holding[]): Holding[] {
  const seen = new Set<string>();
  return holdings.map((h, i) => {
    if (h.id && !seen.has(h.id)) {
      seen.add(h.id);
      return h;
    }
    let candidate = `${h.id || 'h-import'}-${i}`;
    while (seen.has(candidate)) candidate = `${candidate}-x`;
    seen.add(candidate);
    return { ...h, id: candidate };
  });
}
