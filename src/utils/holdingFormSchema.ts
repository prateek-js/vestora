import type { AssetCategory, Holding, TaxTag } from '../types/wealth';
import { validateHolding } from './holdingValidation';
import { withDerivedMaturity } from './maturity';

/**
 * Shared asset-specific form schema (Task 17): one source of truth for
 * which fields each category shows, used by the app's AddHoldingModal and
 * the demo's HoldingForm. Common required fields are always present;
 * instrument-specific fields surface as primary or under "More details".
 */

export type HoldingField =
  | 'name'
  | 'investedAmount'
  | 'currentValue'
  | 'institution'
  | 'purchaseDate'
  | 'maturityDate'
  | 'interestRatePct'
  | 'units'
  | 'navOrPrice'
  | 'schemeCode'
  | 'accountNumberMask'
  | 'taxTag'
  | 'notes';

export interface CategorySchema {
  primary: HoldingField[];
  advanced: HoldingField[];
  suggestedTaxTag: TaxTag;
}

/** Fields every category requires. */
const COMMON_PRIMARY: HoldingField[] = ['name', 'investedAmount', 'currentValue', 'purchaseDate'];

/** Optional fields tucked under "More details" for every category. */
const COMMON_ADVANCED: HoldingField[] = ['accountNumberMask', 'taxTag', 'notes'];

/**
 * Which fields are incompatible when CHANGING INTO a category — changing to
 * FIXED_DEPOSIT from a fund drops units/NAV/scheme; changing to a fund from
 * an FD drops rate/maturity. Name, amounts, purchase date, institution
 * survive any transition.
 */
const CATEGORY_EXCLUSIVE: Partial<Record<AssetCategory, HoldingField[]>> = {
  MUTUAL_FUND: ['units', 'navOrPrice', 'schemeCode'],
  EQUITY_STOCK: ['units', 'navOrPrice', 'schemeCode'],
  FIXED_DEPOSIT: ['units', 'navOrPrice', 'schemeCode', 'maturityDate', 'interestRatePct'],
  RECURRING_DEPOSIT: ['units', 'navOrPrice', 'schemeCode', 'maturityDate', 'interestRatePct'],
  SOVEREIGN_GOLD_BOND: ['units', 'navOrPrice', 'schemeCode'],
  GOVT_BOND: ['units', 'navOrPrice', 'schemeCode', 'maturityDate', 'interestRatePct'],
  CORP_BOND: ['units', 'navOrPrice', 'schemeCode', 'maturityDate', 'interestRatePct'],
  EPF: ['units', 'navOrPrice', 'schemeCode', 'maturityDate'],
  PPF: ['units', 'navOrPrice', 'schemeCode', 'maturityDate'],
  NPS: ['units', 'navOrPrice', 'schemeCode', 'maturityDate'],
  SAVINGS_CASH: ['units', 'navOrPrice', 'schemeCode', 'maturityDate', 'interestRatePct'],
};

export function fieldsForCategory(category: AssetCategory): CategorySchema {
  switch (category) {
    case 'MUTUAL_FUND':
      return {
        primary: [...COMMON_PRIMARY, 'institution'],
        advanced: [...COMMON_ADVANCED, 'units', 'navOrPrice', 'schemeCode'],
        suggestedTaxTag: 'LTCG_EQUITY',
      };
    case 'EQUITY_STOCK':
      return {
        primary: [...COMMON_PRIMARY, 'institution'],
        advanced: [...COMMON_ADVANCED, 'units', 'navOrPrice'],
        suggestedTaxTag: 'LTCG_EQUITY',
      };
    case 'FIXED_DEPOSIT':
    case 'RECURRING_DEPOSIT':
      return {
        primary: [...COMMON_PRIMARY, 'institution', 'interestRatePct', 'maturityDate'],
        advanced: [...COMMON_ADVANCED],
        suggestedTaxTag: 'SLAB_INCOME',
      };
    case 'SOVEREIGN_GOLD_BOND':
      return {
        primary: [...COMMON_PRIMARY, 'institution', 'interestRatePct', 'maturityDate'],
        advanced: [...COMMON_ADVANCED, 'units', 'navOrPrice'],
        suggestedTaxTag: 'TAX_EXEMPT_EEE',
      };
    case 'GOVT_BOND':
    case 'CORP_BOND':
      return {
        primary: [...COMMON_PRIMARY, 'institution', 'interestRatePct', 'maturityDate'],
        advanced: [...COMMON_ADVANCED],
        suggestedTaxTag: 'SLAB_INCOME',
      };
    case 'EPF':
    case 'PPF':
      return {
        primary: [...COMMON_PRIMARY, 'institution', 'interestRatePct'],
        advanced: [...COMMON_ADVANCED],
        suggestedTaxTag: 'TAX_EXEMPT_EEE',
      };
    case 'NPS':
      return {
        primary: [...COMMON_PRIMARY, 'institution'],
        advanced: [...COMMON_ADVANCED, 'interestRatePct'],
        suggestedTaxTag: '80CCD',
      };
    case 'SAVINGS_CASH':
      return {
        primary: [...COMMON_PRIMARY, 'institution', 'interestRatePct'],
        advanced: [...COMMON_ADVANCED],
        suggestedTaxTag: 'SLAB_INCOME',
      };
    default: {
      const exhaustive: never = category;
      void exhaustive;
      return {
        primary: [...COMMON_PRIMARY],
        advanced: [...COMMON_ADVANCED],
        suggestedTaxTag: 'SLAB_INCOME',
      };
    }
  }
}

/**
 * Category switch for a draft. When the new category is incompatible with
 * fields the draft already carries, `requiresConfirmation` is true and the
 * draft is unchanged; with `confirmed` the incompatible fields drop and
 * common fields survive.
 */
export function changeDraftCategory(
  draft: Partial<Holding>,
  next: AssetCategory,
  confirmed: boolean
): { draft: Partial<Holding>; requiresConfirmation: boolean } {
  const exclusive = CATEGORY_EXCLUSIVE[next] ?? [];
  const lost = exclusive.filter((f) => draft[f] !== undefined && draft[f] !== '');
  if (lost.length > 0 && !confirmed) {
    return { draft, requiresConfirmation: true };
  }
  const cleaned: Partial<Holding> = { ...draft };
  for (const field of lost) {
    delete cleaned[field];
  }
  return { draft: { ...cleaned, category: next }, requiresConfirmation: false };
}

/**
 * Builds a validated Holding from form values. Unknown purchase dates stay
 * empty and are marked meta.purchaseDateQuality='unknown' — never silently
 * substituted with today as a reported fact. Existing records keep their
 * id, notes, and metadata unless the draft explicitly changes them.
 */
export function holdingFromForm(draft: Partial<Holding>, existing?: Holding): Holding {
  const name = (draft.name ?? '').trim();
  if (!name) throw new Error('Please provide a name for the investment.');

  const investedAmount = draft.investedAmount;
  const currentValue = draft.currentValue;
  if (typeof investedAmount !== 'number' || !Number.isFinite(investedAmount) || investedAmount <= 0) {
    throw new Error('Please enter a valid invested amount.');
  }
  if (typeof currentValue !== 'number' || !Number.isFinite(currentValue) || currentValue < 0) {
    throw new Error('Please enter a valid current valuation.');
  }

  const schema = fieldsForCategory(draft.category ?? 'MUTUAL_FUND');
  const purchaseDate = (draft.purchaseDate ?? '').trim();
  const unknownDate = purchaseDate === '';

  const gain = Number((currentValue - investedAmount).toFixed(2));
  const gainPct = investedAmount > 0 ? Number(((gain / investedAmount) * 100).toFixed(2)) : 0;

  const taxTag: TaxTag = draft.taxTag ?? schema.suggestedTaxTag;

  const built: Holding = {
    ...(existing ?? {}),
    id: existing?.id ?? `h-custom-${Date.now()}`,
    name,
    category: draft.category ?? 'MUTUAL_FUND',
    institution: (draft.institution ?? '').trim() || existing?.institution || 'Direct Account',
    accountNumberMask: draft.accountNumberMask?.trim() || existing?.accountNumberMask,
    investedAmount,
    currentValue,
    currency: 'INR',
    interestRatePct: draft.interestRatePct,
    units: draft.units ?? existing?.units,
    navOrPrice: draft.navOrPrice ?? existing?.navOrPrice,
    schemeCode: draft.schemeCode ?? existing?.schemeCode,
    purchaseDate: unknownDate ? '' : purchaseDate,
    maturityDate: draft.maturityDate || existing?.maturityDate,
    unrealizedGain: gain,
    unrealizedGainPct: gainPct,
    taxTag,
    notes: draft.notes?.trim() || existing?.notes,
    meta: {
      ...existing?.meta,
      ...draft.meta,
      purchaseDateQuality: unknownDate ? 'unknown' : (draft.meta?.purchaseDateQuality ?? 'reported'),
    },
  };
  // Final-review fix: derived maturity fields must reflect the values just
  // built, never stale countdowns spread from an existing record.
  delete (built as Partial<Holding>).daysToMaturity;
  delete (built as Partial<Holding>).isMatured;
  const derived = withDerivedMaturity(built);
  Object.assign(built, {
    ...(derived.daysToMaturity !== undefined ? { daysToMaturity: derived.daysToMaturity } : {}),
    ...(derived.isMatured !== undefined ? { isMatured: derived.isMatured } : {}),
  });

  const validation = validateHolding(built);
  if (!validation.valid) {
    throw new Error(`Holding failed validation: ${validation.errors.join(', ')}`);
  }
  return built;
}
