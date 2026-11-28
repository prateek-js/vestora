import test from 'node:test';
import assert from 'node:assert/strict';
import type { WorkspaceState } from '../types/portfolioWorkspace.ts';
import {
  WORKSPACE_KEY,
  loadWorkspace,
  saveWorkspace,
  switchWorkspace,
  updateActivePortfolio,
  loadPersonalPortfolio,
} from './portfolioWorkspace.ts';
import { holding, memoryStorage, portfolio, prepayment, storageAlwaysFailing } from './testFixtures.ts';
import { withDerivedMaturity } from './maturity.ts';

const V1_KEY = 'vestora.portfolio.v1';

// loadPersistedPortfolio reads window.localStorage directly — point it at the
// memory store so legacy-migration tests work in Node.
const backing = new Map<string, string>();
(globalThis as { window?: unknown }).window = {
  localStorage: {
    getItem: (k: string) => (backing.has(k) ? backing.get(k)! : null),
    setItem: (k: string, v: string) => {
      backing.set(k, v);
    },
    removeItem: (k: string) => {
      backing.delete(k);
    },
  },
};

function seedWorkspace(state: WorkspaceState): ReturnType<typeof memoryStorage> {
  return memoryStorage([[WORKSPACE_KEY, JSON.stringify(state)]]);
}

/** Seeds a legacy v1 record visible through both the adapter and window.localStorage. */
function seedLegacy(legacy: unknown): ReturnType<typeof memoryStorage> {
  const raw = JSON.stringify(legacy);
  backing.set(V1_KEY, raw);
  return memoryStorage([[V1_KEY, raw]]);
}

test('loadWorkspace returns null when nothing is saved (first visit)', () => {
  assert.equal(loadWorkspace(memoryStorage()), null);
});

test('loadWorkspace rejects malformed and foreign-version records', () => {
  const cases = [
    '{not json',
    JSON.stringify({ version: 3, active: 'personal', personal: null, sample: null }),
    JSON.stringify({ version: 2, active: 'both', personal: null, sample: null }),
    JSON.stringify({ version: 2, active: 'personal', personal: { profileId: 'x', holdings: 'all', prepayments: [] }, sample: null }),
    '"hello"',
  ];
  for (const [i, raw] of cases.entries()) {
    const storage = memoryStorage([[WORKSPACE_KEY, raw]]);
    assert.equal(loadWorkspace(storage), null, `case ${i} must be rejected`);
  }
});

test('legacy v1 personal record migrates into the personal slot', () => {
  const legacy = {
    profileId: 'custom',
    baseCurrency: 'INR',
    holdings: [holding({ id: 'h-legacy' })],
    mode: 'personal',
    prepayments: [prepayment()],
  };
  const storage = seedLegacy(legacy);
  const ws = loadWorkspace(storage);
  assert.ok(ws);
  assert.equal(ws.active, 'personal');
  assert.equal(ws.personal?.holdings[0].id, 'h-legacy');
  assert.deepEqual(ws.personal?.prepayments, legacy.prepayments);
  assert.equal(ws.sample, null, 'personal v1 must not fabricate a sample slot');
});

test('legacy v1 sample (demo) record migrates into the sample slot with profile id', () => {
  const legacy = {
    profileId: 'profile-nri-tech',
    baseCurrency: 'INR',
    holdings: [holding({ id: 'h-s1' })],
    mode: 'demo',
    prepayments: [],
  };
  const storage = seedLegacy(legacy);
  const ws = loadWorkspace(storage);
  assert.ok(ws);
  assert.equal(ws.active, 'sample');
  assert.equal(ws.sample?.profileId, 'profile-nri-tech');
  assert.equal(ws.personal, null, 'sample v1 must not fabricate a personal slot');
});

test('legacy v1 with a removed profile id still migrates (no data loss on upgrade)', () => {
  const legacy = {
    profileId: 'profile-growth-builder',
    baseCurrency: 'INR',
    holdings: [holding({ id: 'h-g1' })],
    mode: 'personal',
    prepayments: [],
  };
  const storage = seedLegacy(legacy);
  const ws = loadWorkspace(storage);
  assert.ok(ws);
  assert.equal(ws.personal?.holdings[0].id, 'h-g1');
});

test('invalid v2 with a valid v1 behind it recovers from v1 (no data loss)', () => {
  const legacy = {
    profileId: 'custom',
    baseCurrency: 'INR',
    holdings: [holding({ id: 'h-keep' })],
    mode: 'personal',
    prepayments: [],
  };
  backing.set(V1_KEY, JSON.stringify(legacy));
  const storage = memoryStorage([
    [WORKSPACE_KEY, '{corrupt'],
    [V1_KEY, JSON.stringify(legacy)],
  ]);
  const ws = loadWorkspace(storage);
  assert.ok(ws, 'falls back to v1');
  assert.equal(ws.personal?.holdings[0].id, 'h-keep');
});

test('saveWorkspace round-trips and quota failure preserves prior serialized data', () => {
  const ws: WorkspaceState = {
    version: 2,
    active: 'personal',
    personal: portfolio(),
    sample: null,
  };
  const storage = memoryStorage();
  assert.equal(saveWorkspace(storage, ws).ok, true);
  const loaded = loadWorkspace(storage);
  // Final-review fix: load recomputes maturity countdowns, so compare against
  // the expected derived state (the fixture FD matured relative to today).
  const expectedHoldings = ws.personal!.holdings.map(withDerivedMaturity);
  assert.deepEqual(loaded?.personal?.holdings, expectedHoldings);
  assert.equal(loaded?.active, 'personal');

  // Quota failure: the previously-written record must survive untouched.
  const failing = storageAlwaysFailing('quota');
  const prior = storage.getItem(WORKSPACE_KEY);
  const result = saveWorkspace(failing, ws);
  assert.equal(result.ok, false);
  assert.equal(storage.getItem(WORKSPACE_KEY), prior, 'prior record preserved');
});

test('switchWorkspace to sample and back preserves personal exactly', () => {
  const workspace: WorkspaceState = {
    version: 2,
    active: 'personal',
    personal: portfolio(),
    sample: null,
  };
  const before = structuredClone(workspace.personal);
  const sampleWorkspace = switchWorkspace(workspace, 'sample');
  const edited = updateActivePortfolio(sampleWorkspace, (p) => ({ ...p, holdings: [] }));
  assert.deepEqual(edited.personal, before, 'sample edits never touch personal');
  assert.deepEqual(switchWorkspace(edited, 'personal').personal, before, 'returning restores exact personal');
});

test('updateActivePortfolio operates on the active slot only', () => {
  const workspace: WorkspaceState = {
    version: 2,
    active: 'sample',
    personal: portfolio({ profileId: 'p-1' }),
    sample: portfolio({ profileId: 's-1', holdings: [holding({ id: 's-h' })] }),
  };
  const edited = updateActivePortfolio(workspace, (p) => ({
    ...p,
    holdings: [...p.holdings, holding({ id: 'new-h' })],
  }));
  assert.equal(edited.sample?.holdings.length, 2);
  assert.equal(edited.personal?.holdings.length, 1, 'personal untouched');
  assert.equal(edited.active, 'sample');
});

test('loadPersonalPortfolio returns only the personal slot (demo read path)', () => {
  const ws: WorkspaceState = {
    version: 2,
    active: 'sample',
    personal: portfolio({ profileId: 'mine' }),
    sample: portfolio({ profileId: 'sample' }),
  };
  const storage = seedWorkspace(ws);
  const personal = loadPersonalPortfolio(storage);
  assert.ok(personal);
  assert.equal(personal.profileId, 'mine');

  const noPersonal = seedWorkspace({ version: 2, active: 'sample', personal: null, sample: portfolio() });
  assert.equal(loadPersonalPortfolio(noPersonal), null);
});

test('demo read path still works through v1 migration', () => {
  const legacy = {
    profileId: 'custom',
    baseCurrency: 'INR',
    holdings: [holding({ id: 'h-demo' })],
    mode: 'personal',
    prepayments: [],
  };
  const storage = seedLegacy(legacy);
  const personal = loadPersonalPortfolio(storage);
  assert.ok(personal);
  assert.equal(personal.holdings[0].id, 'h-demo');
});

test('corrupt storage never yields a fabricated empty portfolio', () => {
  backing.clear(); // remove any v1 record earlier tests seeded
  const storage = memoryStorage([[WORKSPACE_KEY, 'garbage']]);
  assert.equal(loadWorkspace(storage), null);
  assert.equal(loadPersonalPortfolio(storage), null);
});
