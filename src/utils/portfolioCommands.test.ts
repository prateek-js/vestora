import test from 'node:test';
import assert from 'node:assert/strict';
import type { WorkspaceState } from '../types/portfolioWorkspace.ts';
import type { PortfolioCommand } from './portfolioCommands.ts';
import { reducePortfolioCommand } from './portfolioCommands.ts';
import { holding, portfolio, prepayment } from './testFixtures.ts';

function ws(active: 'sample' | 'personal' = 'personal'): WorkspaceState {
  return {
    version: 2,
    active,
    personal: portfolio({ profileId: 'custom' }),
    sample: portfolio({ profileId: 'profile-nri-tech', holdings: [holding({ id: 's1' })] }),
  };
}

test('replace-active swaps the active slot only and returns a new state', () => {
  const state = ws();
  const before = structuredClone(state);
  const command: PortfolioCommand = {
    type: 'replace-active',
    next: { profileId: 'custom', holdings: [holding({ id: 'imported' })], prepayments: [prepayment()] },
    reason: 'import',
  };
  const after = reducePortfolioCommand(state, command);
  assert.deepEqual(after.personal?.holdings, [holding({ id: 'imported' })]);
  assert.deepEqual(after.sample, state.sample, 'other slot untouched');
  assert.deepEqual(state, before, 'input state not mutated');
  assert.notEqual(after, state, 'new object returned');
});

test('add-holding prepends to the active slot', () => {
  const state = ws();
  const command: PortfolioCommand = { type: 'add-holding', holding: holding({ id: 'new-1' }), reason: 'manual' };
  const after = reducePortfolioCommand(state, command);
  assert.equal(after.personal?.holdings[0].id, 'new-1');
  assert.equal(after.personal?.holdings.length, 2);
});

test('update-holding replaces by id in the active slot', () => {
  const state = ws();
  const command: PortfolioCommand = { type: 'update-holding', holding: holding({ currentValue: 999 }), reason: 'manual' };
  const after = reducePortfolioCommand(state, command);
  assert.equal(after.personal?.holdings.find((h) => h.id === 'h-test')?.currentValue, 999);
});

test('delete-holding removes by id from the active slot', () => {
  const state = ws();
  const command: PortfolioCommand = { type: 'delete-holding', holdingId: 'h-test', reason: 'manual' };
  const after = reducePortfolioCommand(state, command);
  assert.equal(after.personal?.holdings.length, 0);
});

test('switch-workspace flips active and touches nothing else', () => {
  const state = ws('personal');
  const after = reducePortfolioCommand(state, { type: 'switch-workspace', target: 'sample' });
  assert.equal(after.active, 'sample');
  assert.deepEqual(after.personal, state.personal);
});

test('reset-sample overwrites only the sample slot and activates it', () => {
  const state = ws('personal');
  const fresh = { profileId: 'profile-nri-tech', holdings: [holding({ id: 'fresh-1' })], prepayments: [] };
  const after = reducePortfolioCommand(state, { type: 'reset-sample', sample: fresh });
  assert.equal(after.active, 'sample');
  assert.deepEqual(after.sample?.holdings, [holding({ id: 'fresh-1' })]);
  assert.deepEqual(after.personal, state.personal);
});

test('clear-active empties the active slot holdings and prepayments', () => {
  const state = ws();
  const after = reducePortfolioCommand(state, { type: 'clear-active', profileId: 'custom' });
  assert.deepEqual(after.personal?.holdings, []);
  assert.deepEqual(after.personal?.prepayments, []);
});

test('invalid commands throw (validated reducer)', () => {
  const state = ws();
  assert.throws(() =>
    reducePortfolioCommand(state, { type: 'add-holding', holding: holding({ id: '' }), reason: 'manual' })
  );
  assert.throws(() =>
    // @ts-expect-error deliberately incomplete state to exercise validation
    reducePortfolioCommand(state, { type: 'replace-active', next: null, reason: 'import' })
  );
});
