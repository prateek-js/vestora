import test from 'node:test';
import assert from 'node:assert/strict';
import type { Goal, GoalAllocations, GoalsState } from '../types/goals.ts';
import type { Holding } from '../types/wealth.ts';
import {
  DEFAULT_PROJECTION_YEARS,
  MAX_PORTFOLIO_PROJECTION_YEARS,
  portfolioProjectionInputs,
  projectSeries,
} from './goalProjection.ts';
import { expectedReturnPct } from './goalPlanning.ts';
import { TARGET_MIX_BY_GOAL } from './smartDiversification.ts';

const TODAY = '2026-11-30';

function goal(overrides: Partial<Goal> = {}): Goal {
  return {
    id: 'g-1',
    name: 'House',
    targetAmount: 2_000_000,
    targetDate: '2036-11-30', // 10y
    risk: 'MEDIUM',
    createdAt: '2026-11-30T10:00:00.000Z',
    ...overrides,
  };
}

function holding(overrides: Partial<Holding> = {}): Holding {
  return {
    id: 'h-1',
    name: 'Nifty 50 Index Fund',
    category: 'MUTUAL_FUND',
    institution: 'AMC',
    investedAmount: 100_000,
    currentValue: 200_000,
    currency: 'INR',
    purchaseDate: '2024-01-15',
    unrealizedGain: 100_000,
    unrealizedGainPct: 100,
    taxTag: 'LTCG_EQUITY',
    ...overrides,
  };
}

test('projectSeries: year 0 equals baseValue on both lines', () => {
  const pts = projectSeries({ baseValue: 100, costBase: 80, asIsReturnPct: 10, afterReturnPct: 12, years: 5 });
  assert.equal(pts[0].year, 0);
  assert.equal(pts[0].asIsValue, 100);
  assert.equal(pts[0].afterValue, 100);
});

test('projectSeries: year 1 compounds at the given rates', () => {
  const pts = projectSeries({ baseValue: 100, costBase: 80, asIsReturnPct: 10, afterReturnPct: 12, years: 5 });
  assert.ok(Math.abs(pts[1].asIsValue - 110) < 1e-9);
  assert.ok(Math.abs(pts[1].afterValue - 112) < 1e-9);
});

test('projectSeries: return % is relative to costBase', () => {
  const pts = projectSeries({ baseValue: 100, costBase: 80, asIsReturnPct: 10, afterReturnPct: 10, years: 3 });
  assert.equal(pts[0].asIsReturnPct, 25); // (100-80)/80*100
});

test('projectSeries with costBase 0 stays finite', () => {
  const pts = projectSeries({ baseValue: 100, costBase: 0, asIsReturnPct: 10, afterReturnPct: 12, years: 2 });
  for (const p of pts) {
    assert.ok(Number.isFinite(p.asIsReturnPct) && Number.isFinite(p.afterReturnPct));
  }
  assert.equal(pts[0].asIsReturnPct, 0);
});

test('projectSeries with years 0 returns the single year-0 point', () => {
  const pts = projectSeries({ baseValue: 100, costBase: 90, asIsReturnPct: 10, afterReturnPct: 12, years: 0 });
  assert.equal(pts.length, 1);
  assert.equal(pts[0].year, 0);
});

test('projectSeries with a fractional horizon covers ceil(years)', () => {
  const pts = projectSeries({ baseValue: 100, costBase: 90, asIsReturnPct: 10, afterReturnPct: 12, years: 2.4 });
  assert.equal(pts.length, 4); // years 0,1,2,3
  assert.equal(pts[3].year, 3);
});

test('portfolioProjectionInputs with no goals uses the 5-year default and the preset', () => {
  const inputs = portfolioProjectionInputs([holding()], { version: 1, goals: [], allocations: {} }, TODAY, 'GROWTH');
  assert.equal(inputs.years, DEFAULT_PROJECTION_YEARS);
  assert.equal(inputs.baseValue, 200_000);
  assert.equal(inputs.costBase, 100_000);
  // Whole portfolio is 100% equity MF → 12.5%.
  assert.equal(inputs.asIsReturnPct, 12.5);
  assert.equal(inputs.afterReturnPct, expectedReturnPct(TARGET_MIX_BY_GOAL.GROWTH.weights));
  assert.equal(inputs.costBasisReliable, true);
});

test('portfolioProjectionInputs blends goal target mixes and unassigned preset, weighted by value', () => {
  const g1 = goal({ id: 'g-1', targetDate: '2036-11-30' }); // 10y, MEDIUM → BALANCED 50/30/10/10
  const g2 = goal({ id: 'g-2', targetDate: '2029-11-30', risk: 'HIGH', name: 'Car' }); // 3y HIGH
  const holdings = [
    holding({ id: 'h-1', currentValue: 300_000 }),
    holding({ id: 'h-2', name: 'SBI FD', category: 'FIXED_DEPOSIT', currentValue: 100_000, investedAmount: 95_000, unrealizedGain: 5_000, unrealizedGainPct: 5.3 }),
  ];
  const allocations: GoalAllocations = {
    'h-1': [{ goalId: 'g-1', pct: 50 }, { goalId: 'g-2', pct: 50 }],
    // h-2 unassigned
  };
  const state: GoalsState = { version: 1, goals: [g1, g2], allocations };
  const inputs = portfolioProjectionInputs(holdings, state, TODAY, 'BALANCED');
  // g-1 slice = 150000, g-2 slice = 150000, unassigned = 100000 → total 400000
  assert.equal(inputs.baseValue, 400_000);
  // years = longest active goal = ceil(10.0014) = 11 (target date is 10y + 1 day out)
  assert.equal(Math.round(inputs.years), 11);
  assert.ok(inputs.years <= MAX_PORTFOLIO_PROJECTION_YEARS);
  // Weighted after-return: w(g1)=150/400, w(g2)=150/400, w(unassigned)=100/400
  const rBal = expectedReturnPct(TARGET_MIX_BY_GOAL.BALANCED.weights);
  const glideHigh = expectedReturnPct({
    equity: 42, debt: 36, gold: 10, cash: 12,
  });
  const expectedAfter = (150_000 * rBal + 150_000 * glideHigh + 100_000 * rBal) / 400_000;
  assert.ok(Math.abs(inputs.afterReturnPct - expectedAfter) < 0.01);
});

test('portfolioProjectionInputs caps years at 30', () => {
  const g = goal({ targetDate: '2076-11-30' }); // 50y
  const holdings = [holding()];
  const state: GoalsState = { version: 1, goals: [g], allocations: { 'h-1': [{ goalId: 'g-1', pct: 100 }] } };
  const inputs = portfolioProjectionInputs(holdings, state, TODAY, 'BALANCED');
  assert.equal(inputs.years, MAX_PORTFOLIO_PROJECTION_YEARS);
});

test('costBasisReliable is false only for unknown cost basis or non-positive invested amount', () => {
  const unknown = holding({ id: 'h-1', meta: { costBasis: 'unknown' } });
  const zero = holding({ id: 'h-2', investedAmount: 0 });
  const legacy = holding({ id: 'h-3' }); // no meta → reliable
  const reported = holding({ id: 'h-4', meta: { costBasis: 'reported' } });
  const mk = (hs: Holding[]) => portfolioProjectionInputs(hs, { version: 1, goals: [], allocations: {} }, TODAY, 'BALANCED');
  assert.equal(mk([unknown]).costBasisReliable, false);
  assert.equal(mk([zero]).costBasisReliable, false);
  assert.equal(mk([legacy]).costBasisReliable, true);
  assert.equal(mk([reported, legacy]).costBasisReliable, true);
});
