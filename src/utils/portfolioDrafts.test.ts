import test from 'node:test';
import assert from 'node:assert/strict';
import type { DraftRecord } from './portfolioDrafts.ts';
import {
  DRAFT_TTL_MS,
  discardDraft,
  draftConflict,
  loadDrafts,
  saveDraft,
  validateDraftPayload,
} from './portfolioDrafts.ts';
import { holding, memoryStorage, portfolio, storageAlwaysFailing } from './testFixtures.ts';
import { portfolioFingerprint } from './onboardingState.ts';

const KEY = 'vestora.drafts.v1';
const NOW = new Date('2026-11-28T12:00:00Z');

function makeDraft(overrides: Partial<DraftRecord> = {}): DraftRecord {
  return {
    version: 1,
    id: 'draft-1',
    workspace: 'personal',
    flow: 'holding-add',
    updatedAt: '2026-11-28T12:00:00.000Z',
    expiresAt: new Date(NOW.getTime() + DRAFT_TTL_MS).toISOString(),
    baselineFingerprint: portfolioFingerprint(portfolio()),
    payload: { name: 'Test entry', investedAmount: '1000' },
    ...overrides,
  };
}

test('saveDraft persists and loadDrafts returns it within TTL', () => {
  const storage = memoryStorage();
  assert.equal(saveDraft(storage, makeDraft(), NOW).ok, true);
  assert.equal(loadDrafts(storage, 'personal', NOW).length, 1);
});

test('expiry boundary: usable at 7 days minus 1ms, expired at exactly 7 days', () => {
  const storage = memoryStorage();
  saveDraft(storage, makeDraft({ id: 'id-1' }), NOW);
  assert.equal(loadDrafts(storage, 'personal', new Date(NOW.getTime() + DRAFT_TTL_MS - 1)).length, 1);
  assert.equal(loadDrafts(storage, 'personal', new Date(NOW.getTime() + DRAFT_TTL_MS)).length, 0);
});

test('loadDrafts filters by workspace', () => {
  const storage = memoryStorage();
  saveDraft(storage, makeDraft({ id: 'a', workspace: 'personal' }), NOW);
  saveDraft(storage, makeDraft({ id: 'b', workspace: 'sample' }), NOW);
  assert.equal(loadDrafts(storage, 'personal', NOW).length, 1);
  assert.equal(loadDrafts(storage, 'personal', NOW)[0].id, 'a');
});

test('malformed records and broken flow payloads are dropped on load', () => {
  const bad = memoryStorage([[KEY, '{nope']]);
  assert.deepEqual(loadDrafts(bad, 'personal', NOW), []);
  const badPayload = memoryStorage([[KEY, JSON.stringify([makeDraft({ flow: 'alien-flow' as DraftRecord['flow'] })])]]);
  assert.deepEqual(loadDrafts(badPayload, 'personal', NOW), []);
  const brokenHoldingEdit = memoryStorage([[KEY, JSON.stringify([
    makeDraft({ flow: 'holding-edit', payload: { noHoldingId: true } }),
  ])]]);
  assert.deepEqual(loadDrafts(brokenHoldingEdit, 'personal', NOW), []);
});

test('saveDraft refuses over-budget records without evicting others', () => {
  const storage = memoryStorage();
  saveDraft(storage, makeDraft({ id: 'keep-me' }), NOW);
  const huge = makeDraft({ id: 'huge', payload: { name: 'Big entry', blob: 'x'.repeat(1024 * 1024 + 10) } });
  const result = saveDraft(storage, huge, NOW);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.reason, 'quota');
  // The small draft survives
  assert.equal(loadDrafts(storage, 'personal', NOW)[0].id, 'keep-me');
});

test('storage failure reports cleanly', () => {
  const result = saveDraft(storageAlwaysFailing('quota'), makeDraft(), NOW);
  assert.equal(result.ok, false);
});

test('discardDraft removes exactly one draft', () => {
  const storage = memoryStorage();
  saveDraft(storage, makeDraft({ id: 'one' }), NOW);
  saveDraft(storage, makeDraft({ id: 'two' }), NOW);
  discardDraft(storage, 'one');
  assert.deepEqual(loadDrafts(storage, 'personal', NOW).map((d) => d.id), ['two']);
});

test('draftConflict: none / portfolio-changed / holding-missing', () => {
  const p = portfolio();
  const fp = portfolioFingerprint(p);

  const matching = makeDraft({ flow: 'holding-add', baselineFingerprint: fp });
  assert.equal(draftConflict(matching, p), 'none');

  const changed = makeDraft({ flow: 'holding-add', baselineFingerprint: 'OLD' });
  assert.equal(draftConflict(changed, p), 'portfolio-changed');

  const editTarget = makeDraft({
    flow: 'holding-edit',
    holdingId: 'h-test',
    baselineFingerprint: fp,
  });
  assert.equal(draftConflict(editTarget, p), 'none');

  const missingTarget = makeDraft({
    flow: 'holding-edit',
    holdingId: 'h-gone',
    baselineFingerprint: fp,
  });
  assert.equal(draftConflict(missingTarget, p), 'holding-missing');
});

test('payload validators: holding-add rejects non-object payloads', () => {
  assert.equal(validateDraftPayload('holding-add', { name: 'x' }), true);
  assert.equal(validateDraftPayload('holding-add', 'string'), false);
  assert.equal(validateDraftPayload('manual-batch', { rows: [] }), true);
  assert.equal(validateDraftPayload('import-review', { rows: [], activeSheet: 'A' }), true);
  assert.equal(validateDraftPayload('holding-edit', { holdingId: 'h1', patch: {} }), true);
});
