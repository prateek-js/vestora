import type { DebtPrepaymentRecord, Holding } from '../types/wealth';
import type { ImportPreview, ImportReviewRow } from '../types/portfolioImport';
import type { ReconciliationDecision } from './importReconciliation';
import { validateHolding, dedupeHoldingIds } from './holdingValidation';
import { withDerivedMaturity, todayIso } from './maturity';

/**
 * Editable import review (Task 14): staged rows with raw provenance,
 * field-level edits, include/exclude, and validation. Cancel touches only
 * staged data; commit happens through the normal apply path once every
 * included row is valid.
 */

export interface ImportReview {
  rows: ImportReviewRow[];
  sourceFormat: ImportPreview['sourceFormat'];
  activeSheet?: string;
  decisions: ReconciliationDecision[];
  prepayments?: DebtPrepaymentRecord[];
}

let rowIdCounter = 0;
function nextRowId(): string {
  rowIdCounter += 1;
  return `rv-${Date.now().toString(36)}-${rowIdCounter}`;
}

/** Canonical field order for raw provenance maps. */
const RAW_FIELDS = [
  'Instrument Name',
  'Category',
  'Institution',
  'Account / Folio',
  'Invested Amount',
  'Current Value',
  'Purchase Date',
  'Maturity Date',
];

/** Builds an editable review from parsed holdings (all included). */
export function buildReviewFromHoldings(
  holdings: Holding[],
  sourceFormat: ImportPreview['sourceFormat'],
  prepayments?: DebtPrepaymentRecord[]
): ImportReview {
  return {
    rows: holdings.map((h, i) => ({
      id: nextRowId(),
      sourceRow: i + 2,
      raw: {
        'Instrument Name': h.name,
        Category: h.category,
        Institution: h.institution,
        'Invested Amount': String(h.investedAmount),
        'Current Value': String(h.currentValue),
        'Purchase Date': h.purchaseDate,
        ...(h.maturityDate ? { 'Maturity Date': h.maturityDate } : {}),
      },
      holding: { ...h },
      included: true,
      errors: {},
    })),
    sourceFormat,
    decisions: [],
    ...(prepayments ? { prepayments } : {}),
  };
}

/** Builds an editable review from a parse preview, honoring reviewRows. */
export function buildReviewFromParsed(
  preview: ImportPreview,
  sourceFormat: ImportPreview['sourceFormat'],
  activeSheet?: string
): ImportReview {
  if (preview.reviewRows && preview.reviewRows.length > 0) {
    return {
      rows: preview.reviewRows.map((r) => ({ ...r, holding: { ...r.holding } })),
      sourceFormat,
      activeSheet,
      decisions: [],
    };
  }
  return buildReviewFromHoldings(preview.holdings, sourceFormat);
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Field-level validation for one editable row. */
function rowErrors(h: Partial<Holding>): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!h.name || h.name.trim().length === 0) errors.name = 'Enter a name.';
  const inv = h.investedAmount;
  if (inv === undefined || !Number.isFinite(inv) || inv <= 0) errors.investedAmount = 'Invested amount must be greater than 0.';
  const val = h.currentValue;
  if (val === undefined || !Number.isFinite(val) || val < 0) errors.currentValue = 'Current value must be 0 or greater.';
  if (h.maturityDate !== undefined && h.maturityDate !== '' && !ISO_DATE.test(h.maturityDate)) {
    errors.maturityDate = 'Use YYYY-MM-DD.';
  }
  if (h.purchaseDate !== undefined && h.purchaseDate !== '' && !ISO_DATE.test(h.purchaseDate)) {
    errors.purchaseDate = 'Use YYYY-MM-DD.';
  }
  return errors;
}

/** Recomputes derived fields (gains) after a value edit. */
function withDerived(h: Partial<Holding>): Partial<Holding> {
  const inv = typeof h.investedAmount === 'number' ? h.investedAmount : undefined;
  const val = typeof h.currentValue === 'number' ? h.currentValue : undefined;
  if (inv === undefined || val === undefined || inv <= 0) return h;
  const gain = Number((val - inv).toFixed(2));
  const gainPct = Number(((gain / inv) * 100).toFixed(2));
  return { ...h, unrealizedGain: gain, unrealizedGainPct: gainPct };
}

/**
 * Applies a field patch to one row, refreshing errors and derived gains.
 * Identity fields (schemeCode, accountNumberMask) clear that row's
 * reconciliation decision — a changed identity cannot inherit the old one.
 */
export function updateImportRow(
  review: ImportReview,
  rowId: string,
  patch: Partial<Holding>
): ImportReview {
  const IDENTITY_FIELDS: (keyof Holding)[] = ['schemeCode', 'accountNumberMask', 'name'];
  const changesIdentity = Object.keys(patch).some((k) =>
    IDENTITY_FIELDS.includes(k as keyof Holding)
  );
  return {
    ...review,
    rows: review.rows.map((r) => {
      if (r.id !== rowId) return r;
      const holding = withDerived({ ...r.holding, ...patch });
      return {
        ...r,
        holding,
        raw: { ...r.raw, ...patchToRaw(patch) },
        errors: rowErrors(holding),
      };
    }),
    decisions: changesIdentity
      ? review.decisions.filter((d) => d.incomingId !== rowId)
      : review.decisions,
  };
}

function patchToRaw(patch: Partial<Holding>): Record<string, string> {
  const raw: Record<string, string> = {};
  if (patch.name !== undefined) raw['Instrument Name'] = patch.name;
  if (patch.institution !== undefined) raw['Institution'] = patch.institution;
  if (patch.investedAmount !== undefined) raw['Invested Amount'] = String(patch.investedAmount);
  if (patch.currentValue !== undefined) raw['Current Value'] = String(patch.currentValue);
  if (patch.purchaseDate !== undefined) raw['Purchase Date'] = patch.purchaseDate;
  if (patch.maturityDate !== undefined) raw['Maturity Date'] = patch.maturityDate;
  return raw;
}

/** Includes or excludes a row from the commit set. */
export function setRowIncluded(review: ImportReview, rowId: string, included: boolean): ImportReview {
  return {
    ...review,
    rows: review.rows.map((r) => (r.id === rowId ? { ...r, included } : r)),
  };
}

/**
 * Validates the review. All INCLUDED rows must be structurally valid and
 * have unique IDs; valid holdings are returned fully built with derived
 * maturity state.
 */
export function validateImportReview(review: ImportReview): {
  valid: boolean;
  rows: ImportReviewRow[];
  holdings: Holding[];
} {
  const rows = review.rows.map((r) => ({ ...r, errors: rowErrors(r.holding) }));
  const included = rows.filter((r) => r.included);
  const valid = included.every((r) => Object.keys(r.errors).length === 0);
  const holdings = valid
    ? dedupeHoldingIds(
        included.map((r) =>
          withDerivedMaturity({
            id: (r.holding.id as string) ?? `h-review-${r.id}`,
            name: r.holding.name ?? '',
            category: r.holding.category ?? 'MUTUAL_FUND',
            institution: r.holding.institution ?? 'Imported',
            // Final-review fix: optional identity/venue fields from the parsed
            // holding survive the review (folio refs, 30d gain, venue marker).
            accountNumberMask: r.holding.accountNumberMask,
            listedVenue: r.holding.listedVenue,
            gain30dPct: r.holding.gain30dPct,
            investedAmount: r.holding.investedAmount ?? 0,
            currentValue: r.holding.currentValue ?? 0,
            currency: 'INR',
            interestRatePct: r.holding.interestRatePct,
            units: r.holding.units,
            schemeCode: r.holding.schemeCode,
            navOrPrice: r.holding.navOrPrice,
            // A repaired row without a purchase date keeps TODAY as an
            // ESTIMATED placeholder — flagged in meta, never claimed reported.
            purchaseDate: r.holding.purchaseDate || todayIso(),
            maturityDate: r.holding.maturityDate || undefined,
            unrealizedGain: r.holding.unrealizedGain ?? 0,
            unrealizedGainPct: r.holding.unrealizedGainPct ?? 0,
            taxTag: r.holding.taxTag ?? 'SLAB_INCOME',
            notes: r.holding.notes,
            meta: {
              ...r.holding.meta,
              origin: r.holding.meta?.origin ?? 'import',
              ...(r.holding.purchaseDate
                ? {}
                : { purchaseDateQuality: 'estimated' as const }),
            },
          })
        )
      )
    : [];
  return { valid, rows, holdings };
}
