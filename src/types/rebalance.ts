import type { AssetCategory, CurrencyCode, TaxTag } from './wealth';

/**
 * One destination in a rebalance split. Moved here (Task 9) so scenarios and
 * recorded plans can reference it without importing from a component; the
 * fields are identical to the original definition in RebalanceTab, which
 * re-exports this type for its existing callers.
 */
export interface RebalanceDestination {
  id: string;
  kind: 'MUTUAL_FUND' | 'MARKET_INSTRUMENT' | 'CUSTOM_ASSET' | 'HOME_LOAN';
  title: string;
  subtitle: string;
  category?: AssetCategory;
  institution?: string;
  currency: CurrencyCode;
  allocatedInBase: number;
  expectedRatePct?: number;
  schemeCode?: number;
  navOrPrice?: number;
  gain30dPct?: number;
  tenureDays?: number;
  taxTag?: TaxTag;
  // Home loan specifics
  loanRatePct?: number;
  loanInterestSaved?: number;
  loanMonthsSaved?: number;
}
