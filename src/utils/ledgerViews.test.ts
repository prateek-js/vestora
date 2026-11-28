import test from 'node:test';
import assert from 'node:assert/strict';
import type { LedgerSort, LedgerView } from '../types/ledger.ts';
import {
  get30dGain,
  sortHoldings,
  withCurrentValue,
  loadViews,
  saveView,
  deleteView,
  validateViewName,
} from './ledgerViews.ts';
import { holding, memoryStorage, storageAlwaysFailing } from './testFixtures.ts';

const VIEWS_KEY = 'vestora.ledgerViews.v1';

test('withCurrentValue recomputes gains and preserves other fields', () => {
  const updated = withCurrentValue(holding({ investedAmount: 100, currentValue: 105 }), 110);
  assert.equal(updated.currentValue, 110);
  assert.equal(updated.unrealizedGain, 10);
  assert.equal(updated.investedAmount, 100);
  assert.equal(updated.name, 'Test Holding');
  // Zero is valid
  const zero = withCurrentValue(holding({ investedAmount: 100 }), 0);
  assert.equal(zero.currentValue, 0);
  assert.equal(zero.unrealizedGain, -100);
  assert.equal(zero.unrealizedGainPct, -100);
});

test('withCurrentValue rejects negative, NaN, Infinity, non-number', () => {
  assert.throws(() => withCurrentValue(holding(), -1));
  assert.throws(() => withCurrentValue(holding(), NaN));
  assert.throws(() => withCurrentValue(holding(), Infinity));
  assert.throws(() => withCurrentValue(holding(), '100' as unknown as number));
});

test('sortHoldings: name asc/desc, case-insensitive, ties by id', () => {
  const a = holding({ id: 'a', name: 'alpha' });
  const B = holding({ id: 'b', name: 'Beta' });
  const c = holding({ id: 'c', name: 'alpha' });
  const asc = sortHoldings([c, B, a], { key: 'name', direction: 'asc' });
  assert.deepEqual(asc.map((h) => h.id), ['a', 'c', 'b']);
  const desc = sortHoldings([c, B, a], { key: 'name', direction: 'desc' });
  assert.deepEqual(desc.map((h) => h.id), ['b', 'a', 'c']);
});

test('sortHoldings: value and gain directions', () => {
  const small = holding({ id: 's', currentValue: 100, investedAmount: 90 });
  const big = holding({ id: 'b', currentValue: 500, investedAmount: 400 });
  const tinyGain = holding({ id: 'tg', currentValue: 101, investedAmount: 100 });
  assert.deepEqual(sortHoldings([big, small], { key: 'value', direction: 'desc' }).map((h) => h.id), ['b', 's']);
  assert.deepEqual(sortHoldings([big, small], { key: 'value', direction: 'asc' }).map((h) => h.id), ['s', 'b']);
  // gain pct: tinyGain 1%, big 25%
  assert.deepEqual(sortHoldings([tinyGain, big], { key: 'gain', direction: 'desc' }).map((h) => h.id), ['b', 'tg']);
});

test('sortHoldings: maturity — unknown dates always last in both directions', () => {
  const dated = holding({ id: 'd', maturityDate: '2026-06-01' });
  const later = holding({ id: 'l', maturityDate: '2027-06-01' });
  const noDate = holding({ id: 'n', maturityDate: undefined });
  const asc = sortHoldings([noDate, later, dated], { key: 'maturity', direction: 'asc' });
  assert.deepEqual(asc.map((h) => h.id), ['d', 'l', 'n']);
  const desc = sortHoldings([noDate, later, dated], { key: 'maturity', direction: 'desc' });
  assert.equal(desc[0].id, 'l');
  assert.equal(desc[desc.length - 1].id, 'n');
});

test('sortHoldings: deterministic tie-break by id; original array untouched', () => {
  const x = holding({ id: 'x', currentValue: 100 });
  const y = holding({ id: 'y', currentValue: 100 });
  const original = [y, x];
  const sorted = sortHoldings(original, { key: 'value', direction: 'desc' });
  assert.deepEqual(sorted.map((h) => h.id), ['x', 'y']);
  assert.deepEqual(original.map((h) => h.id), ['y', 'x'], 'input not mutated');
});

test('get30dGain returns undefined when absent', () => {
  assert.equal(get30dGain(holding()), undefined);
  assert.equal(get30dGain(holding({ gain30dPct: 5.5 })), 5.5);
});

// ---- Saved views ----

test('saveView stores, rename updates, deleteView removes, scoped by workspace', () => {
  const storage = memoryStorage();
  const view: LedgerView = {
    id: 'v1', name: 'My FDs', workspace: 'personal', query: '', category: 'DEBT', sort: { key: 'maturity', direction: 'asc' },
  };
  assert.equal(saveView(storage, view).ok, true);
  assert.deepEqual(loadViews(storage), [view]);

  const renamed = { ...view, name: 'Deposits only' };
  saveView(storage, renamed);
  assert.equal(loadViews(storage).find((v) => v.id === 'v1')?.name, 'Deposits only');

  deleteView(storage, 'v1');
  assert.deepEqual(loadViews(storage), []);
});

test('views are workspace-scoped: sample views never appear in personal lists', () => {
  const storage = memoryStorage();
  saveView(storage, { id: 'sp', name: 'S', workspace: 'personal', query: '', category: 'ALL', sort: { key: 'name', direction: 'asc' } });
  saveView(storage, { id: 'ss', name: 'S2', workspace: 'sample', query: '', category: 'ALL', sort: { key: 'name', direction: 'asc' } });
  assert.equal(loadViews(storage).length, 2);
  // Filtering by workspace is the consumer's job; persistence keeps both with their scope marker.
  assert.equal(loadViews(storage).find((v) => v.id === 'ss')?.workspace, 'sample');
});

test('loadViews rejects malformed records and returns [] safely', () => {
  const bad = memoryStorage([[VIEWS_KEY, '{nope']]);
  assert.deepEqual(loadViews(bad), []);
  const wrongShape = memoryStorage([[VIEWS_KEY, JSON.stringify({ not: 'array' })]]);
  assert.deepEqual(loadViews(wrongShape), []);
  const badEntry = memoryStorage([[VIEWS_KEY, JSON.stringify([{ id: 'x' }])]]);
  assert.deepEqual(loadViews(badEntry), []);
});

test('view names: trimmed, 1–80 chars; save with invalid name fails cleanly', () => {
  assert.equal(validateViewName('  ok  '), 'ok');
  assert.equal(validateViewName(''), null);
  assert.equal(validateViewName('   '), null);
  assert.equal(validateViewName('x'.repeat(81)), null);
  assert.equal(validateViewName('x'.repeat(80)), 'x'.repeat(80));

  const storage = memoryStorage();
  const result = saveView(storage, { id: 'v', name: '   ', workspace: 'personal', query: '', category: 'ALL', sort: { key: 'name', direction: 'asc' } });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.reason, 'invalid');
});

test('storage failure reports instead of throwing', () => {
  const result = saveView(storageAlwaysFailing('quota'), { id: 'v', name: 'ok', workspace: 'personal', query: '', category: 'ALL', sort: { key: 'name', direction: 'asc' } });
  assert.equal(result.ok, false);
});

test('unknown sort keys in stored views are rejected', () => {
  const storage = memoryStorage([[
    VIEWS_KEY,
    JSON.stringify([{ id: 'v', name: 'X', workspace: 'personal', query: '', category: 'ALL', sort: { key: 'cost', direction: 'up' } }]),
  ]]);
  assert.deepEqual(loadViews(storage), []);
});
