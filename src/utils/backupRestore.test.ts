import test from 'node:test';
import assert from 'node:assert/strict';
import type { GoalsState } from '../types/goals.ts';
import { EMPTY_GOALS, addGoal } from './goalState.ts';
import { parsePortfolioExport } from './backupRestore.ts';
import { jsonExportFile } from './testFixtures.ts';
import { portfolio, holding } from './testFixtures.ts';

const TODAY = '2026-11-30';

function goalsState(): GoalsState {
  const s = addGoal(EMPTY_GOALS, { name: 'House', targetAmount: 5_000_000, horizonYears: 8, risk: 'MEDIUM' }, TODAY, 'g-1');
  s.allocations = { 'h-test': [{ goalId: 'g-1', pct: 100 }] };
  return s;
}

test('an export built with goals restores the same goals', () => {
  const goals = goalsState();
  const exportData = {
    app: 'vestora' as const,
    version: 2,
    exportedAt: '2026-11-30T12:00:00.000Z',
    profileId: 'p-1',
    holdings: [holding()],
    goals,
  };
  const result = parsePortfolioExport(JSON.stringify(exportData));
  assert.ok(result.goals);
  assert.deepEqual(result.goals.goals, goals.goals);
  assert.deepEqual(result.goals.allocations, goals.allocations);
});

test('an export with no goals has no goals key after restore', () => {
  const result = parsePortfolioExport(JSON.stringify({
    app: 'vestora',
    version: 2,
    exportedAt: '2026-11-30T12:00:00.000Z',
    profileId: 'p-1',
    holdings: [holding()],
  }));
  assert.equal(result.goals, undefined);
});

test('a malformed goals field still restores holdings', () => {
  const result = parsePortfolioExport(JSON.stringify({
    app: 'vestora',
    version: 2,
    exportedAt: '2026-11-30T12:00:00.000Z',
    profileId: 'p-1',
    holdings: [holding()],
    goals: { version: 1, goals: 'not-an-array', allocations: {} },
  }));
  assert.equal(result.goals, undefined);
  assert.equal(result.holdings.length, 1);
});

test('goal splits naming absent holding ids are dropped on restore', () => {
  const goals = goalsState();
  goals.allocations = { 'h-test': [{ goalId: 'g-1', pct: 100 }], 'h-vanished': [{ goalId: 'g-1', pct: 100 }] };
  const exportData = {
    app: 'vestora' as const,
    version: 2,
    exportedAt: '2026-11-30T12:00:00.000Z',
    profileId: 'p-1',
    holdings: [holding()],
    goals,
  };
  const result = parsePortfolioExport(JSON.stringify(exportData));
  assert.ok(result.goals);
  assert.deepEqual(Object.keys(result.goals.allocations), ['h-test']);
});

void jsonExportFile;
void portfolio;
