import test from 'node:test';
import assert from 'node:assert/strict';
import type { RebalanceScenario, SavedScenario } from '../types/portfolioScenario.ts';
import {
  loadScenarios,
  saveScenario,
  deleteScenario,
  validateScenario,
  scenarioStatus,
} from './portfolioScenarios.ts';
import { portfolioFingerprint } from './onboardingState.ts';
import { memoryStorage, portfolio, holding } from './testFixtures.ts';

const KEY = 'vestora.scenarios.v1';
const FP = portfolioFingerprint(portfolio());

function rebalanceScenario(overrides: Partial<RebalanceScenario> = {}): RebalanceScenario {
  return {
    id: 'sc-1',
    name: 'Move FD to index fund',
    workspace: 'personal',
    createdAt: '2026-11-28T10:00:00.000Z',
    portfolioFingerprint: FP,
    kind: 'rebalance',
    sourceHoldingId: 'h-test',
    sourceHoldingName: 'Test Holding',
    moveAmountInBase: 50000,
    destinations: [],
    ...overrides,
  };
}

test('saveScenario persists, update-by-id works, deleteScenario removes', () => {
  const storage = memoryStorage();
  const s = rebalanceScenario();
  assert.equal(saveScenario(storage, s).ok, true);
  assert.deepEqual(loadScenarios(storage), [s]);

  const renamed = { ...s, name: 'Shift to index' };
  saveScenario(storage, renamed);
  assert.equal(loadScenarios(storage).find((x) => x.id === s.id)?.name, 'Shift to index');

  deleteScenario(storage, s.id);
  assert.deepEqual(loadScenarios(storage), []);
});

test('workspace scoping is stored on each record', () => {
  const storage = memoryStorage();
  saveScenario(storage, rebalanceScenario({ id: 'a', workspace: 'personal' }));
  saveScenario(storage, rebalanceScenario({ id: 'b', workspace: 'sample' }));
  const all = loadScenarios(storage);
  assert.equal(all.length, 2);
  assert.equal(all.find((x) => x.id === 'b')?.workspace, 'sample');
});

test('loadScenarios rejects malformed records and lists with broken entries', () => {
  assert.deepEqual(loadScenarios(memoryStorage([[KEY, '{bad']])), []);
  assert.deepEqual(loadScenarios(memoryStorage([[KEY, '"str"']])), []);
  assert.deepEqual(loadScenarios(memoryStorage([[KEY, JSON.stringify([{ nope: 1 }])]])), []);
  // One good + one broken keeps the good one
  const good = rebalanceScenario();
  const mixed = memoryStorage([[KEY, JSON.stringify([good, { garbage: true }])]]);
  assert.deepEqual(loadScenarios(mixed), [good]);
});

test('validateScenario accepts macro and rebalance shapes, rejects unknown kinds', () => {
  const macro: SavedScenario = {
    id: 'm1', name: 'Stress 8%', workspace: 'personal', createdAt: '2026-11-28T10:00:00.000Z',
    portfolioFingerprint: 'fp', kind: 'macro',
    factors: { inflationRatePct: 8, interestRateHikeBps: 100, geopoliticalShockIndex: 3, equityMarketShockPct: -15, projectionHorizonYears: 5 },
    allocation: { equities: 50, fixedIncome: 30, goldCommodity: 10, retirementPensions: 5, liquidCash: 5 },
  };
  assert.ok(validateScenario(macro));
  assert.ok(validateScenario(rebalanceScenario()));
  assert.equal(validateScenario({ ...rebalanceScenario(), kind: 'mystery' }), null);
  assert.equal(validateScenario({ ...rebalanceScenario(), name: '' }), null);
  assert.equal(validateScenario({ ...rebalanceScenario(), name: 'x'.repeat(81) }), null);
});

test('scenarioStatus: current when fingerprint matches and source exists with sane allocations', () => {
  const s = rebalanceScenario({ moveAmountInBase: 50000, destinations: [] });
  const p = portfolio();
  assert.equal(scenarioStatus(s, p), 'current');
});

test('scenarioStatus: changed when the fingerprint differs', () => {
  const s = rebalanceScenario({ portfolioFingerprint: 'OLD' });
  assert.equal(scenarioStatus(s, portfolio()), 'changed');
});

test('scenarioStatus: missing-source when the source holding is gone', () => {
  const s = rebalanceScenario({ portfolioFingerprint: 'MATCH', sourceHoldingId: 'h-gone' });
  assert.equal(scenarioStatus(s, portfolio()), 'missing-source');
});

test('scenarioStatus: overdrawn when allocations exceed the source value or are negative', () => {
  const bigDest = {
    id: 'd1', kind: 'MUTUAL_FUND' as const, title: 'Index', subtitle: '',
    currency: 'INR' as const, allocatedInBase: 999999,
  };
  const s = rebalanceScenario({
    portfolioFingerprint: 'MATCH',
    moveAmountInBase: 50000,
    destinations: [bigDest],
  });
  assert.equal(scenarioStatus(s, portfolio()), 'overdrawn');

  const negative = rebalanceScenario({
    portfolioFingerprint: 'MATCH',
    destinations: [{ ...bigDest, allocatedInBase: -5 }],
  });
  assert.equal(scenarioStatus(negative, portfolio()), 'overdrawn');
});
