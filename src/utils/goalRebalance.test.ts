import test from 'node:test';
import assert from 'node:assert/strict';
import type { Goal, GoalAllocations } from '../types/goals.ts';
import type { Holding } from '../types/wealth.ts';
import type { SmartDiversificationPreferences } from './smartDiversification.ts';
import { findMoveConflicts, goalRebalance } from './goalRebalance.ts';

const TODAY = '2026-11-30';

function goal(overrides: Partial<Goal> = {}): Goal {
  return {
    id: 'g-1',
    name: 'House',
    targetAmount: 2_000_000,
    targetDate: '2036-11-30',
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

function prefs(): Omit<SmartDiversificationPreferences, 'goal' | 'targetMix' | 'targetLabel'> {
  return {
    taxSlabPct: 20,
    hasHomeLoan: false,
    homeLoanRatePct: 0,
    homeLoanPrincipal: 0,
    homeLoanYearsLeft: 0,
  };
}

test('goalRebalance runs on the goal slice with the goal target mix', () => {
  // Cash-heavy slice: savings account fully assigned to a MEDIUM 10y goal.
  const holdings = [
    holding({ id: 'h-cash', name: 'HDFC Savings', category: 'SAVINGS_CASH', currentValue: 500_000, investedAmount: 500_000, unrealizedGain: 0, unrealizedGainPct: 0 }),
  ];
  const allocations: GoalAllocations = { 'h-cash': [{ goalId: 'g-1', pct: 100 }] };
  const g = goal();
  const result = goalRebalance(g, holdings, allocations, TODAY, prefs(), null);
  // MEDIUM 10y target = BALANCED 50/30/10/10
  assert.deepEqual(result.analysis.targetPct, { equity: 50, debt: 30, gold: 10, cash: 10 });
  assert.ok(result.plans.length >= 1, 'expected at least one plan');
  assert.ok(result.plans.some((p) => p.sourceHolding.id === 'h-cash'));
});

test('goalRebalance move amounts never exceed the goal slice value', () => {
  const holdings = [
    holding({ id: 'h-cash', name: 'HDFC Savings', category: 'SAVINGS_CASH', currentValue: 500_000, investedAmount: 500_000, unrealizedGain: 0, unrealizedGainPct: 0 }),
  ];
  const allocations: GoalAllocations = { 'h-cash': [{ goalId: 'g-1', pct: 40 }] }; // slice = 200000
  const result = goalRebalance(goal(), holdings, allocations, TODAY, prefs(), null);
  for (const plan of result.plans) {
    if (plan.sourceHolding.id === 'h-cash') {
      assert.ok(plan.moveAmountInBase <= 200_000 + 1, `${plan.moveAmountInBase}`);
    }
  }
});

test('goalRebalance for an unfunded goal returns no plans and does not throw', () => {
  const holdings = [holding()];
  const result = goalRebalance(goal(), holdings, {}, TODAY, prefs(), null);
  assert.deepEqual(result.plans, []);
  assert.ok(Number.isFinite(result.analysis.totalValuation));
});

test('findMoveConflicts flags a shared holding one goal sells while another wants', () => {
  // h-x split 50/50 across g-a (equity-heavy, sells equity) and g-b (underweight equity).
  const hX = holding({ id: 'h-x', currentValue: 400_000, name: 'Nifty Index Fund' });
  const gA = goal({ id: 'g-a', name: 'House', risk: 'LOW', targetDate: '2036-11-30' }); // CONSERVATIVE: equity target 25, current 100
  const gB = goal({ id: 'g-b', name: 'Retirement', risk: 'HIGH', targetDate: '2056-11-30' }); // GROWTH: equity target 70
  const holdings = [
    hX,
    holding({ id: 'h-bond', name: 'Corporate Bond Fund', category: 'MUTUAL_FUND', currentValue: 100_000, investedAmount: 90_000, unrealizedGain: 10_000, unrealizedGainPct: 11.1, purchaseDate: '2023-01-10' }),
  ];
  const allocations: GoalAllocations = {
    'h-x': [{ goalId: 'g-a', pct: 50 }, { goalId: 'g-b', pct: 50 }],
    'h-bond': [{ goalId: 'g-b', pct: 100 }],
  };
  const results = {
    'g-a': goalRebalance(gA, holdings, allocations, TODAY, prefs(), null),
    'g-b': goalRebalance(gB, holdings, allocations, TODAY, prefs(), null),
  };
  const conflicts = findMoveConflicts([gA, gB], allocations, results);
  // gA (CONSERVATIVE, 100% equity slice) sells from h-x; gB (GROWTH, 30% equity)
  // is underweight equity (gap +3) — the pinned conflict from the plan.
  assert.deepEqual(
    conflicts.filter((c) => c.holdingId === 'h-x' && c.sellingGoalId === 'g-a'),
    [{ holdingId: 'h-x', sellingGoalId: 'g-a', wantingGoalId: 'g-b' }]
  );
  // Every conflict names two goals that share the holding.
  for (const c of conflicts) {
    const splits = allocations[c.holdingId];
    assert.ok(splits?.some((sp) => sp.goalId === c.sellingGoalId));
    assert.ok(splits?.some((sp) => sp.goalId === c.wantingGoalId));
  }
});

test('findMoveConflicts returns nothing for goals that do not share holdings', () => {
  const gA = goal({ id: 'g-a' });
  const gB = goal({ id: 'g-b', name: 'Car' });
  const holdings = [holding({ id: 'h-1' })];
  const allocations: GoalAllocations = { 'h-1': [{ goalId: 'g-a', pct: 100 }] };
  const results = {
    'g-a': goalRebalance(gA, holdings, allocations, TODAY, prefs(), null),
    'g-b': goalRebalance(gB, holdings, allocations, TODAY, prefs(), null),
  };
  assert.deepEqual(findMoveConflicts([gA, gB], allocations, results), []);
});
