import test from 'node:test';
import assert from 'node:assert/strict';
import type { GoalsState } from '../types/goals.ts';
import { EMPTY_GOALS, addGoal } from './goalState.ts';
import { GOALS_KEY, loadGoals, saveGoals } from './goalStorage.ts';
import { memoryStorage, storageAlwaysFailing } from './testFixtures.ts';

const TODAY = '2026-11-30';

function goalsState(): GoalsState {
  return addGoal(EMPTY_GOALS, { name: 'House', targetAmount: 5_000_000, horizonYears: 8, risk: 'MEDIUM' }, TODAY, 'g-1');
}

function raw(dump: [string, string][]): string | null {
  const hit = dump.find((d) => d[0] === GOALS_KEY);
  return hit ? hit[1] : null;
}

test('empty storage loads EMPTY_GOALS', () => {
  const store = memoryStorage();
  assert.deepEqual(loadGoals(store, 'personal'), EMPTY_GOALS);
});

test('save then load round-trips per workspace; the other slot is unaffected', () => {
  const store = memoryStorage();
  const g = goalsState();
  assert.deepEqual(saveGoals(store, 'personal', g), { ok: true });
  assert.deepEqual(loadGoals(store, 'personal'), g);
  assert.deepEqual(loadGoals(store, 'sample'), EMPTY_GOALS);
});

test('saving personal preserves a valid sample slot', () => {
  const store = memoryStorage();
  const gs = goalsState();
  const sample = addGoal(EMPTY_GOALS, { name: 'Sample goal', targetAmount: 1, horizonYears: 1, risk: 'LOW' }, TODAY, 'g-s');
  saveGoals(store, 'sample', sample);
  saveGoals(store, 'personal', gs);
  assert.deepEqual(loadGoals(store, 'sample'), sample);
  assert.deepEqual(loadGoals(store, 'personal'), gs);
});

test('invalid JSON loads EMPTY_GOALS without writing', () => {
  const store = memoryStorage([[GOALS_KEY, '{not json']]);
  const before = store.dump();
  assert.deepEqual(loadGoals(store, 'personal'), EMPTY_GOALS);
  assert.deepEqual(store.dump(), before);
});

test('a wrong version loads EMPTY_GOALS without writing', () => {
  const store = memoryStorage([[GOALS_KEY, JSON.stringify({ version: 2, sample: null, personal: null })]]);
  const before = store.dump();
  assert.deepEqual(loadGoals(store, 'personal'), EMPTY_GOALS);
  assert.deepEqual(store.dump(), before);
});
test('a malformed slot (bad risk) loads EMPTY_GOALS without writing', () => {
  const bad: GoalsState = { ...goalsState(), goals: [{ ...goalsState().goals[0], risk: 'EXTREME' as never }] };
  const store = memoryStorage([[GOALS_KEY, JSON.stringify({ version: 1, sample: null, personal: bad })]]);
  const before = store.dump();
  assert.deepEqual(loadGoals(store, 'personal'), EMPTY_GOALS);
  assert.deepEqual(store.dump(), before);
});

test('a split referencing an unknown goal makes the slot malformed', () => {
  const bad = goalsState();
  bad.allocations = { h1: [{ goalId: 'ghost', pct: 100 }] };
  const store = memoryStorage([[GOALS_KEY, JSON.stringify({ version: 1, sample: null, personal: bad })]]);
  assert.deepEqual(loadGoals(store, 'personal'), EMPTY_GOALS);
});

test('a non-finite target amount makes the slot malformed', () => {
  const bad = goalsState();
  (bad.goals[0] as { targetAmount: number }).targetAmount = NaN;
  const store = memoryStorage([[GOALS_KEY, JSON.stringify({ version: 1, sample: null, personal: bad })]]);
  // NaN serializes to null in JSON, so the parsed record carries null — also malformed.
  assert.deepEqual(loadGoals(store, 'personal'), EMPTY_GOALS);
});

test('a bad date makes the slot malformed', () => {
  const bad = goalsState();
  (bad.goals[0] as { targetDate: string }).targetDate = '2034/11/30';
  const store = memoryStorage([[GOALS_KEY, JSON.stringify({ version: 1, sample: null, personal: bad })]]);
  assert.deepEqual(loadGoals(store, 'personal'), EMPTY_GOALS);
});

test('storage failure on save returns the failure result', () => {
  const store = storageAlwaysFailing('quota');
  const r = saveGoals(store, 'personal', goalsState());
  assert.deepEqual(r, { ok: false, reason: 'quota' });
});

test('the stored record contains both slots after one save', () => {
  const store = memoryStorage();
  saveGoals(store, 'personal', goalsState());
  const value = raw(store.dump());
  assert.ok(value);
  const parsed = JSON.parse(value ?? '{}') as { version: number; sample: unknown; personal: unknown };
  assert.equal(parsed.version, 1);
  assert.equal(parsed.sample, null);
  assert.ok(parsed.personal);
});
