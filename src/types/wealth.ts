export type CurrencyCode = 'INR';

export type AssetCategory =
  | 'MUTUAL_FUND'
  | 'EQUITY_STOCK'
  | 'FIXED_DEPOSIT'
  | 'RECURRING_DEPOSIT'
  | 'SOVEREIGN_GOLD_BOND'
  | 'GOVT_BOND'
  | 'CORP_BOND'
  | 'EPF'
  | 'PPF'
  | 'NPS'
  | 'SAVINGS_CASH';

export type RiskProfile = 'GUARANTEED' | 'LOW' | 'MODERATE' | 'HIGH';

export type TaxTag = '80C' | '80CCD' | 'LTCG_EQUITY' | 'STCG' | 'TAX_EXEMPT_EEE' | 'SLAB_INCOME';

export interface Holding {
  id: string;
  name: string;
  category: AssetCategory;
  institution: string;
  accountNumberMask?: string;
  investedAmount: number;
  currentValue: number;
  currency: CurrencyCode;
  /** Where the instrument is listed — FOREIGN holdings are excluded from Indian benchmark comparisons. */
  listedVenue?: 'INDIA' | 'FOREIGN';
  interestRatePct?: number; // e.g. 7.4% for FD, 8.25% for EPF
  units?: number;
  /** AMFI scheme code — enables live NAV refresh via mfapi.in. */
  schemeCode?: number;
  navOrPrice?: number;
  purchaseDate: string; // YYYY-MM-DD
  maturityDate?: string; // YYYY-MM-DD (null for perpetual stocks/MF)
  isMatured?: boolean;
  daysToMaturity?: number;
  unrealizedGain: number;
  unrealizedGainPct: number;
  /** Trailing 30-day percentage gain (optional; derived automatically for holdings purchased within 30 days). */
  gain30dPct?: number;
  taxTag: TaxTag;
  notes?: string;
  /**
   * Optional provenance metadata (Task 10). Missing meta means "unknown",
   * never "verified" — legacy holdings load without it and health checks
   * surface that honestly.
   */
  meta?: HoldingMeta;
}

export interface HoldingMeta {
  /** Where the record came from. */
  origin?: 'manual' | 'import' | 'demo' | 'recorded';
  /** Cost-basis quality: 'reported' = visitor-entered, 'estimated' = parser fallback, 'unknown' = no data. */
  costBasis?: 'reported' | 'estimated' | 'unknown';
  /** Purchase-date quality; 'unknown' covers an explicitly unknown date. */
  purchaseDateQuality?: 'reported' | 'estimated' | 'unknown';
  /** Whether units were reported by the visitor/import or inferred (e.g. adopted on first NAV refresh). */
  unitsKind?: 'reported' | 'inferred';
  /** Current-value provenance and freshness. */
  valuation?: {
    source: 'manual' | 'import' | 'nav' | 'simulation';
    /** Date the value refers to (e.g. NAV publication date) — YYYY-MM-DD when known. */
    asOf?: string;
    /** When this value was last written locally — ISO timestamp. */
    updatedAt?: string;
  };
}

export interface ReinvestmentSolution {
  id: string;
  solutionName: string;
  riskTier: RiskProfile;
  instrumentType: string;
  expectedAnnualYieldPct: number;
  recommendedAllocationPct: number;
  lockInPeriod: string;
  taxImplication: string;
  liquidity: 'HIGH' | 'MODERATE' | 'LOCKED';
  whyRecommended: string;
  suitability: string;
  actionTag: string;
}

export interface MacroParameters {
  inflationRatePct: number; // e.g. 5.5%
  interestRateHikeBps: number; // e.g. +100 bps
  geopoliticalShockIndex: number; // 0 (Peaceful) to 10 (War/Oil Embargo)
  equityMarketShockPct: number; // -30% to +20%
  projectionHorizonYears: number; // 1 to 10 years
}

export interface PortfolioAllocation {
  equities: number; // percentage
  fixedIncome: number;
  goldCommodity: number;
  retirementPensions: number;
  liquidCash: number;
}

export interface UserProfile {
  id: string;
  name: string;
  personaTitle: string;
  description: string;
  baseCurrency: CurrencyCode;
  riskProfile: RiskProfile;
  holdings: Holding[];
}

export interface DebtPrepaymentRecord {
  id: string;
  date: string;
  sourceName: string;
  loanLabel: string;
  amountInBase: number;
  currency: CurrencyCode;
  loanRatePct: number;
  interestSaved: number;
  monthsSaved: number;
}
