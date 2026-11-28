/**
 * Central glossary (Task 11): one definition, example, and limitation per
 * term, reused by the app and the demo. Limitations exist to keep the
 * product honest — illustrative assumptions, never advice or guarantees.
 */

export type GlossaryTerm =
  | 'nav'
  | 'units'
  | 'invested-value'
  | 'current-value'
  | 'maturity'
  | 'tax-tag'
  | 'risk-score'
  | 'nominal-value'
  | 'real-value'
  | 'assumed-return';

export interface GlossaryEntry {
  title: string;
  definition: string;
  example?: string;
  limitation: string;
}

export const GLOSSARY_TERMS: GlossaryTerm[] = [
  'nav',
  'units',
  'invested-value',
  'current-value',
  'maturity',
  'tax-tag',
  'risk-score',
  'nominal-value',
  'real-value',
  'assumed-return',
];

export const GLOSSARY: Record<GlossaryTerm, GlossaryEntry> = {
  nav: {
    title: 'NAV (Net Asset Value)',
    definition:
      'The per-unit price of a mutual fund, published by the fund house after markets close each business day. Value = units × NAV.',
    example: '100 units × ₹52.40 NAV = ₹5,240 value.',
    limitation:
      'NAV is published with a delay — it reflects the previous business day, not an intraday price. Weekend and holiday refreshes return the last published NAV.',
  },
  units: {
    title: 'Units',
    definition:
      'Your share of a fund. Buying ₹10,000 at a ₹50 NAV adds 200 units; the value moves with the NAV, not the unit count.',
    example: '200 units at ₹52.40 = ₹10,480; if the NAV rises to ₹55, still 200 units = ₹11,000.',
    limitation:
      'Units adopted automatically from a value (for example at the first NAV refresh) are inferred, not reported — enter the exact count from your statement for accuracy.',
  },
  'invested-value': {
    title: 'Invested amount',
    definition:
      'What you put in: purchase price plus, for deposits, the principal. Gains are measured against this number.',
    example: 'Bought at ₹1,00,000, now ₹1,12,000 → ₹12,000 gain.',
    limitation:
      'Imported or derived invested amounts are estimates until you confirm them; estimated cost bases make the gain figures indicative rather than exact.',
  },
  'current-value': {
    title: 'Current value',
    definition:
      'What the holding is worth as of its last update — from a NAV, an import, or a manual entry. Every value shows where it came from and when.',
    limitation:
      'A value is only as fresh as its source: manual entries age until you update them, and NAV-based values track the published date, which can lag today by days.',
  },
  maturity: {
    title: 'Maturity date',
    definition:
      'The day a deposit or bond repays its principal. Vestora counts down to it and flags matured money sitting idle.',
    example: 'An FD maturing 15 Jun 2027 moves from "upcoming" to "matured" on that date.',
    limitation:
      'Only dated instruments (FDs, RDs, bonds, SGBs) have maturities. Open-ended funds and stocks do not — a missing maturity date there is normal, not a data gap.',
  },
  'tax-tag': {
    title: 'Tax tag',
    definition:
      'A broad label for how an instrument is usually taxed — for example SLAB_INCOME (interest at your slab) or LTCG_EQUITY (capital-gains rules for listed equity).',
    example: 'Bank FD interest is tagged SLAB_INCOME; an equity mutual fund is tagged LTCG_EQUITY.',
    limitation:
      'Tags are editable assumptions, not tax advice: actual treatment depends on the financial year, the tax regime you choose, and your own transactions. A tag on a balance describes how its returns are taxed — it does not assert that any contribution qualifies for a deduction (such as 80C), which depends on the instrument and the year.',
  },
  'risk-score': {
    title: 'Portfolio risk score',
    definition:
      'A 1–100 indicator modeled from your asset-class mix — equity-heavy portfolios score higher than deposit-heavy ones.',
    example: '100% fixed deposits scores conservative; 80% equity scores aggressive.',
    limitation:
      'The score describes allocation only. It is not a suitability assessment for you, does not predict losses, and ignores instrument-level risk inside each class.',
  },
  'nominal-value': {
    title: 'Nominal value',
    definition:
      'A future value expressed in today’s rupees without adjusting for inflation — the straightforward arithmetic of growth rates applied to your portfolio.',
    example: '₹10,00,000 growing 10% for 5 years ≈ ₹16,10,510 nominal.',
    limitation:
      'Nominal numbers overstate future purchasing power; compare them with the real (inflation-adjusted) figure before drawing conclusions.',
  },
  'real-value': {
    title: 'Real value (inflation-adjusted)',
    definition:
      'A future value restated in today’s purchasing power by removing the assumed inflation over the period.',
    example: '₹16,10,510 after 5 years at 6% inflation ≈ ₹12,03,000 in today’s money.',
    limitation:
      'Real values move with the assumed inflation rate — small changes in the assumption change the answer materially. Actual inflation will differ.',
  },
  'assumed-return': {
    title: 'Assumed return',
    definition:
      'The growth rate applied to a projection or reinvestment comparison — either a historical figure or a rate you set.',
    example: 'Comparing an 8% deposit against a 12% expected-equity assumption over the same horizon.',
    limitation:
      'Assumed returns are inputs, not forecasts; there is no guarantee any instrument achieves them, and sequences of returns can make real outcomes differ from the average.',
  },
};
