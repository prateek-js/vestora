import test from 'node:test';
import assert from 'node:assert/strict';
import type { Goal, GoalAllocations } from '../types/goals.ts';
import type { Holding } from '../types/wealth.ts';
import { expectedReturnPct } from './goalPlanning.ts';
import { goalSlice, summarizeGoal, unassignedSlice } from './goalSummary.ts';

const TODAY = '2026-11-30';

function goal(overrides: Partial<Goal> = {}): Goal {
  return {
    id: 'g-1',
    name: 'House',
    targetAmount: 2_000_000,
    targetDate: '2036-11-30', // 10 years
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
    institution: 'Test AMC',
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

test('goalSlice scales a 60/40 split and unassignedSlice completes it', () => {
  const holdings = [holding({ id: 'h-1', currentValue: 200_000, investedAmount: 100_000, units: 100 })];
  const allocations: GoalAllocations = {
    'h-1': [
      { goalId: 'g-1', pct: 60 },
      { goalId: 'g-2', pct: 40 },
    ],
  };
  const s60 = goalSlice(holdings, allocations, 'g-1');
  assert.equal(s60.length, 1);
  assert.equal(s60[0].currentValue, 120_000);
  assert.equal(s60[0].investedAmount, 60_000);
  assert.equal(s60[0].id, 'h-1');
  assert.equal(s60[0].units, 60);
  const s40 = goalSlice(holdings, allocations, 'g-2');
  assert.equal(s40[0].currentValue, 80_000);
  const rest = unassignedSlice(holdings, allocations);
  assert.equal(rest.length, 0); // 60 + 40 = 100, nothing unassigned
  // Slices + unassigned sum back to the original.
  const total =
    s60[0].currentValue + s40[0].currentValue + rest.reduce((s, h) => s + h.currentValue, 0);
  assert.equal(total, 200_000);
});

test('unassignedSlice carries the remainder of a partial split', () => {
  const holdings = [holding({ id: 'h-1', currentValue: 200_000 })];
  const allocations: GoalAllocations = { 'h-1': [{ goalId: 'g-1', pct: 30 }] };
  const rest = unassignedSlice(holdings, allocations);
  assert.equal(rest.length, 1);
  assert.equal(rest[0].currentValue, 140_000);
});

test('summarizeGoal: funded halfway to target in 10 years', () => {
  const holdings = [holding({ id: 'h-1', currentValue: 1_000_000, investedAmount: 800_000 })];
  const allocations: GoalAllocations = { 'h-1': [{ goalId: 'g-1', pct: 100 }] };
  const s = summarizeGoal(goal(), holdings, allocations, TODAY);
  assert.equal(s.state, 'ACTIVE');
  assert.equal(s.fundedPct, 50);
  assert.ok(s.requiredReturnPct !== null);
  assert.ok(s.currentStatus !== null);
  assert.ok(s.afterStatus !== null);
  assert.ok(Math.abs(s.afterReturnPct - expectedReturnPct(s.targetMix)) < 0.01);
  assert.ok(s.valueNow === 1_000_000);
});

test('summarizeGoal with no linked holdings is UNFUNDED with null figures', () => {
  const s = summarizeGoal(goal(), [holding()], {}, TODAY);
  assert.equal(s.state, 'UNFUNDED');
  assert.equal(s.requiredReturnPct, null);
  assert.equal(s.currentStatus, null);
  assert.equal(s.afterStatus, null);
  for (const n of [s.valueNow, s.fundedPct, s.yearsLeft, s.currentReturnPct, s.afterReturnPct]) {
    assert.ok(Number.isFinite(n), String(n));
  }
});

test('summarizeGoal past the target date is DATE_REACHED even with no holdings', () => {
  const s = summarizeGoal(goal({ targetDate: '2020-01-01' }), [], {}, TODAY);
  assert.equal(s.state, 'DATE_REACHED');
  assert.equal(s.fundedPct, 0);
  assert.equal(s.currentStatus, null);
  assert.equal(s.afterStatus, null);
});

test('summarizeGoal with value above target is ON_TRACK at 0% required', () => {
  const holdings = [holding({ id: 'h-1', currentValue: 2_500_000 })];
  const allocations: GoalAllocations = { 'h-1': [{ goalId: 'g-1', pct: 100 }] };
  const s = summarizeGoal(goal(), holdings, allocations, TODAY);
  assert.equal(s.state, 'ACTIVE');
  assert.equal(s.requiredReturnPct, 0);
  assert.ok(s.fundedPct > 100);
  assert.equal(s.currentStatus, 'ON_TRACK');
  assert.equal(s.afterStatus, 'ON_TRACK');
});

test('summarizeGoal treats a zero-value linked holding as unfunded', () => {
  const holdings = [holding({ id: 'h-1', currentValue: 0, investedAmount: 50_000 })];
  const allocations: GoalAllocations = { 'h-1': [{ goalId: 'g-1', pct: 100 }] };
  const s = summarizeGoal(goal(), holdings, allocations, TODAY);
  assert.equal(s.state, 'UNFUNDED');
});
