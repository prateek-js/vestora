import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HANDOFF_KEY,
  consumeHandoff,
  discardHandoff,
  readHandoff,
  stageHandoff,
} from './portfolioHandoff.ts';
import { holding, memoryStorage, storageAlwaysFailing } from './testFixtures.ts';

const NOW = new Date('2026-11-28T12:00:00Z');

test('stageHandoff writes a versioned record with a 30-minute expiry', () => {
  const storage = memoryStorage();
  const result = stageHandoff(storage, [holding({ id: 'h-1' })], NOW, () => 'handoff-id-1');
  assert.equal(result.ok, true);

  const raw = JSON.parse(storage.getItem(HANDOFF_KEY)!);
  assert.equal(raw.version, 1);
  assert.equal(raw.id, 'handoff-id-1');
  assert.equal(raw.createdAt, '2026-11-28T12:00:00.000Z');
  assert.equal(raw.expiresAt, '2026-11-28T12:30:00.000Z');
  assert.equal(raw.holdings.length, 1);
});

test('readHandoff accepts just before expiry and rejects at/after expiry', () => {
  const storage = memoryStorage();
  stageHandoff(storage, [holding()], NOW, () => 'id-1');

  assert.ok(readHandoff(storage, new Date('2026-11-28T12:29:59Z')));
  assert.equal(readHandoff(storage, new Date('2026-11-28T12:30:00Z')), null);
  assert.equal(readHandoff(storage, new Date('2026-11-28T13:30:00Z')), null);
});

test('readHandoff rejects malformed, foreign-version, and structurally broken records', () => {
  const cases = [
    '{not json',
    JSON.stringify({ version: 2, id: 'x', createdAt: NOW.toISOString(), expiresAt: NOW.toISOString(), holdings: [] }),
    JSON.stringify({ version: 1, id: 'x', createdAt: 'nope', expiresAt: 'nope', holdings: 'all' }),
    JSON.stringify({ version: 1, id: '', createdAt: NOW.toISOString(), expiresAt: '2026-11-28T12:30:00.000Z', holdings: [] }),
    JSON.stringify({ version: 1, id: 'x', createdAt: NOW.toISOString(), expiresAt: '2026-11-28T12:30:00.000Z', holdings: [{ garbage: true }] }),
  ];
  for (const [i, raw] of cases.entries()) {
    const storage = memoryStorage([[HANDOFF_KEY, raw]]);
    assert.equal(readHandoff(storage, NOW), null, `case ${i} must be rejected`);
  }
});

test('stageHandoff with zero holdings is invalid and writes nothing', () => {
  const storage = memoryStorage();
  const result = stageHandoff(storage, [], NOW, () => 'id');
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.reason, 'invalid');
  assert.equal(storage.getItem(HANDOFF_KEY), null);
});

test('discardHandoff removes the record', () => {
  const storage = memoryStorage();
  stageHandoff(storage, [holding()], NOW, () => 'id-1');
  discardHandoff(storage);
  assert.equal(storage.getItem(HANDOFF_KEY), null);
  assert.equal(readHandoff(storage, NOW), null);
});

test('consumeHandoff marks the record consumed: a second read returns null (exactly-once)', () => {
  const storage = memoryStorage();
  stageHandoff(storage, [holding()], NOW, () => 'id-1');
  const first = consumeHandoff(storage, NOW);
  assert.ok(first, 'first consume succeeds');
  assert.equal(consumeHandoff(storage, NOW), null, 'second consume is a no-op');
  assert.equal(storage.getItem(HANDOFF_KEY), null, 'record removed after consumption');
});

test('storage failure at stage time reports failure (demo stays, offers file export)', () => {
  const result = stageHandoff(storageAlwaysFailing('quota'), [holding()], NOW, () => 'id');
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.reason, 'quota');
});

test('failed consume (storage removal error) does not return the record as consumed', () => {
  // Read succeeds but removal fails: consume must refuse so the app never
  // applies while the staged marker survives a refresh (double-apply risk).
  const failingRemove = {
    getItem: () => JSON.stringify({ version: 1, id: 'id-1', createdAt: NOW.toISOString(), expiresAt: '2026-11-28T12:30:00.000Z', holdings: [holding()] }),
    setItem: () => {
      throw new DOMException('blocked', 'SecurityError');
    },
    removeItem: () => {
      throw new DOMException('blocked', 'SecurityError');
    },
  };
  assert.equal(consumeHandoff(failingRemove, NOW), null);
});
