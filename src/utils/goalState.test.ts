import test from 'node:test';
import assert from 'node:assert/strict';
import type { Goal, GoalAllocations, GoalsState } from '../types/goals.ts';
import {
  GOAL_NAME_MAX,
  addGoal,
  assignAllToGoal,
  deleteGoal,
  pruneHoldings,
  setHoldingSplits,
  targetDateFromYears,
  updateGoal,
  validateGoalInput,
  type GoalInput,
} from './goalState.ts';

const TODAY = '2026-11-30';

function goalInput(overrides: Partial<GoalInput> = {}): GoalInput {
  return {
    name: 'House down payment',
    targetAmount: 5_000_000,
    horizonYears: 8,
    risk: 'MEDIUM',
    ...overrides,
  };
}

function goal(overrides: Partial<Goal> = {}): Goal {
  return {
    id: 'g-1',
    name: 'House down payment',
    targetAmount: 5_000_000,
    targetDate: '2034-11-30',
    risk: 'MEDIUM',
    createdAt: '2026-11-30T10:00:00.000Z',
    ...overrides,
  };
}

function state(overrides: {
  goals?: Goal[];
  allocations?: GoalAllocations;
} = {}): GoalsState {
  return {
    version: 1,
    goals: overrides.goals ?? [],
    allocations: overrides.allocations ?? {},
  };
}

test('targetDateFromYears derives date from today plus years', () => {
  assert.equal(targetDateFromYears(TODAY, 8), '2034-11-30');
});

test('targetDateFromYears handles a leap-year span via 365.25 rounding', () => {
  // 2026-11-30 + 4y = 2030-11-30 (+1 day from leap accumulation) — the rule is
  // days = round(years * 365.25), not calendar arithmetic.
  const d = targetDateFromYears(TODAY, 4);
  const days = Math.round((Date.parse(d) - Date.parse(TODAY)) / 86_400_000);
  assert.equal(days, Math.round(4 * 365.25));
});

test('validateGoalInput rejects an empty name', () => {
  const r = validateGoalInput(goalInput({ name: '   ' }));
  assert.equal(r.valid, false);
  if (!r.valid) assert.ok(r.errors.some((e) => e.toLowerCase().includes('name')));
});

test(`validateGoalInput rejects a name over ${GOAL_NAME_MAX} chars`, () => {
  const r = validateGoalInput(goalInput({ name: 'x'.repeat(GOAL_NAME_MAX + 1) }));
  assert.equal(r.valid, false);
});

test('validateGoalInput rejects non-positive or non-finite amounts', () => {
  for (const amount of [0, -1, NaN, Infinity]) {
    const r = validateGoalInput(goalInput({ targetAmount: amount }));
    assert.equal(r.valid, false, `amount ${amount}`);
  }
});

test('validateGoalInput rejects horizon <= 0 or over 60 years', () => {
  for (const years of [0, -2, 61, NaN, Infinity]) {
    const r = validateGoalInput(goalInput({ horizonYears: years }));
    assert.equal(r.valid, false, `years ${years}`);
  }
});

test('validateGoalInput accepts a well-formed goal', () => {
  assert.deepEqual(validateGoalInput(goalInput()), { valid: true });
});

test('addGoal appends with derived targetDate and the given id', () => {
  const next = addGoal(state(), goalInput(), TODAY, 'g-new');
  assert.equal(next.goals.length, 1);
  const g = next.goals[0];
  assert.equal(g.id, 'g-new');
  assert.equal(g.name, 'House down payment');
  assert.equal(g.targetAmount, 5_000_000);
  assert.equal(g.risk, 'MEDIUM');
  assert.equal(g.targetDate, '2034-11-30');
  assert.equal(typeof g.createdAt, 'string');
});

test('addGoal is immutable — the input state is not modified', () => {
  const before = state();
  addGoal(before, goalInput(), TODAY, 'g-new');
  assert.equal(before.goals.length, 0);
});

test('updateGoal re-derives targetDate and keeps identity/createdAt', () => {
  const base = state({ goals: [goal()] });
  const next = updateGoal(base, 'g-1', goalInput({ horizonYears: 3, targetAmount: 100, name: 'Bike' }), '2027-01-15');
  assert.equal(next.goals[0].targetDate, '2030-01-15');
  assert.equal(next.goals[0].createdAt, '2026-11-30T10:00:00.000Z');
  assert.equal(next.goals[0].id, 'g-1');
});

test('updateGoal on an unknown id returns the state unchanged', () => {
  const base = state({ goals: [goal()] });
  assert.equal(updateGoal(base, 'missing', goalInput(), TODAY), base);
});

test('deleteGoal removes the goal and its splits; empty entries are dropped', () => {
  const g1 = goal({ id: 'g-1' });
  const g2 = goal({ id: 'g-2' });
  const base = state({
    goals: [g1, g2],
    allocations: {
      h1: [{ goalId: 'g-1', pct: 60 }, { goalId: 'g-2', pct: 40 }],
      h2: [{ goalId: 'g-1', pct: 100 }],
    },
  });
  const next = deleteGoal(base, 'g-1');
  assert.deepEqual(next.goals.map((x) => x.id), ['g-2']);
  assert.deepEqual(next.allocations.h1, [{ goalId: 'g-2', pct: 40 }]);
  assert.equal('h2' in next.allocations, false);
});

test('deleteGoal on an unknown id returns the state unchanged', () => {
  const base = state({ goals: [goal()] });
  assert.equal(deleteGoal(base, 'missing'), base);
});

test('setHoldingSplits rejects a total over 100', () => {
  const base = state({ goals: [goal()] });
  const r = setHoldingSplits(base, 'h1', [
    { goalId: 'g-1', pct: 60 },
    { goalId: 'g-1', pct: 50 },
  ]);
  assert.equal(r.ok, false);
});

test('setHoldingSplits rejects a split naming an unknown goal', () => {
  const base = state({ goals: [goal({ id: 'g-1' })] });
  const r = setHoldingSplits(base, 'h1', [{ goalId: 'ghost', pct: 100 }]);
  assert.equal(r.ok, false);
});

test('setHoldingSplits rejects duplicate goals in one list', () => {
  const base = state({ goals: [goal()] });
  const r = setHoldingSplits(base, 'h1', [
    { goalId: 'g-1', pct: 60 },
    { goalId: 'g-1', pct: 40 },
  ]);
  assert.equal(r.ok, false);
});

test('setHoldingSplits rejects pct <= 0', () => {
  const base = state({ goals: [goal()] });
  const r = setHoldingSplits(base, 'h1', [{ goalId: 'g-1', pct: 0 }]);
  assert.equal(r.ok, false);
});

test('setHoldingSplits accepts exactly 100 and a 60/40 split', () => {
  const base = state({ goals: [goal({ id: 'g-1' }), goal({ id: 'g-2' })] });
  const r1 = setHoldingSplits(base, 'h1', [{ goalId: 'g-1', pct: 100 }]);
  assert.equal(r1.ok, true);
  if (r1.ok) assert.deepEqual(r1.state.allocations.h1, [{ goalId: 'g-1', pct: 100 }]);
  const r2 = setHoldingSplits(base, 'h1', [
    { goalId: 'g-1', pct: 60 },
    { goalId: 'g-2', pct: 40 },
  ]);
  assert.equal(r2.ok, true);
});

test('setHoldingSplits with an empty list clears the holding entry', () => {
  const base = state({ goals: [goal()], allocations: { h1: [{ goalId: 'g-1', pct: 100 }] } });
  const r = setHoldingSplits(base, 'h1', []);
  assert.equal(r.ok, true);
  if (r.ok) assert.equal('h1' in r.state.allocations, false);
});

test('assignAllToGoal sets 100% for each holding, replacing earlier splits', () => {
  const base = state({
    goals: [goal()],
    allocations: { h2: [{ goalId: 'g-1', pct: 30 }] },
  });
  const next = assignAllToGoal(base, 'g-1', ['h1', 'h2']);
  assert.deepEqual(next.allocations.h1, [{ goalId: 'g-1', pct: 100 }]);
  assert.deepEqual(next.allocations.h2, [{ goalId: 'g-1', pct: 100 }]);
});

test('pruneHoldings drops entries for holding ids not in the live list', () => {
  const base = state({
    goals: [goal()],
    allocations: {
      h1: [{ goalId: 'g-1', pct: 100 }],
      gone: [{ goalId: 'g-1', pct: 100 }],
    },
  });
  const next = pruneHoldings(base, ['h1']);
  assert.deepEqual(Object.keys(next.allocations), ['h1']);
});
