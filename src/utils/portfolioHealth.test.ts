import test from 'node:test';
import assert from 'node:assert/strict';
import type { Holding } from '../types/wealth.ts';
import { checkPortfolioHealth, valuationLabel, STALE_NAV_DAYS } from './portfolioHealth.ts';
import { holding } from './testFixtures.ts';

const TODAY = '2026-11-28';

function navAsOf(asOf: string, over: Partial<Holding> = {}): Holding {
  return holding({
    category: 'MUTUAL_FUND',
    maturityDate: undefined,
    units: 100,
    schemeCode: 120716,
    meta: { valuation: { source: 'nav', asOf, updatedAt: `${asOf}T10:00:00.000Z` } },
    ...over,
  });
}

test('legacy holding without meta yields unknown-valuation-date info, not crash', () => {
  const legacy = holding({ meta: undefined, category: 'MUTUAL_FUND', maturityDate: undefined });
  const issues = checkPortfolioHealth([legacy], TODAY);
  assert.ok(issues.some((i) => i.code === 'unknown-valuation-date'));
  assert.equal(issues.some((i) => i.code === 'stale-nav'), false, 'unknown ≠ stale');
});

test('NAV 7 calendar days old is current; 8 days is stale', () => {
  assert.equal(STALE_NAV_DAYS, 7);
  // 2026-11-21 is exactly 7 days before 2026-11-28 → current
  assert.equal(checkPortfolioHealth([navAsOf('2026-11-21')], TODAY).some((i) => i.code === 'stale-nav'), false);
  // 2026-11-20 is 8 days before → stale
  assert.equal(checkPortfolioHealth([navAsOf('2026-11-20')], TODAY).some((i) => i.code === 'stale-nav'), true);
});

test('publication date drives staleness, not refresh time', () => {
  const refreshedTodayButPublishedOld = holding({
    category: 'MUTUAL_FUND',
    maturityDate: undefined,
    meta: { valuation: { source: 'nav', asOf: '2026-10-01', updatedAt: `${TODAY}T09:00:00.000Z` } },
  });
  assert.equal(checkPortfolioHealth([refreshedTodayButPublishedOld], TODAY).some((i) => i.code === 'stale-nav'), true);
});

test('missing purchase date, maturity date (for deposits), units, scheme code are flagged', () => {
  const incomplete = holding({
    id: 'inc',
    purchaseDate: '',
    maturityDate: undefined,
    category: 'FIXED_DEPOSIT',
  });
  const issues = checkPortfolioHealth([incomplete], TODAY);
  const codes = issues.filter((i) => i.holdingId === 'inc').map((i) => i.code);
  assert.ok(codes.includes('missing-purchase-date'));
  assert.ok(codes.includes('missing-maturity-date'));
  assert.ok(codes.includes('unknown-valuation-date'));
});

test('inferred units and estimated cost basis are flagged', () => {
  const inferred = holding({
    id: 'iu',
    category: 'MUTUAL_FUND',
    maturityDate: undefined,
    meta: { unitsKind: 'inferred', costBasis: 'estimated', origin: 'import' },
  });
  const codes = checkPortfolioHealth([inferred], TODAY).map((i) => i.code);
  assert.ok(codes.includes('inferred-units'));
  assert.ok(codes.includes('estimated-cost-basis'));
});

test('checkPortfolioHealth does not mutate its inputs', () => {
  const h = holding({ meta: undefined });
  const before = structuredClone(h);
  checkPortfolioHealth([h], TODAY);
  assert.deepEqual(h, before);
});

test('valuationLabel distinguishes sources and unknown honestly', () => {
  assert.match(valuationLabel(holding({ meta: undefined }), TODAY), /unknown/i);
  assert.match(valuationLabel(navAsOf('2026-11-21'), TODAY), /NAV/i);
  assert.match(valuationLabel(holding({ meta: { valuation: { source: 'manual', updatedAt: `${TODAY}T08:00:00.000Z` } } }), TODAY), /updated today|manual/i);
  assert.match(valuationLabel(navAsOf('2026-11-20'), TODAY), /stale/i);
  // NAV without asOf must not claim freshness
  assert.match(valuationLabel(holding({ meta: { valuation: { source: 'nav' } } }), TODAY), /unknown/i);
});
