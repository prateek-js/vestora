import test from 'node:test';
import assert from 'node:assert/strict';
import type { OnboardingIntent } from '../types/onboarding.ts';
import { intentTarget } from '../types/onboarding.ts';
import {
  INITIAL_ONBOARDING,
  checklistStatus,
  completeMilestone,
  loadOnboarding,
  markGoalsStepSeen,
  pickIntent,
  saveOnboarding,
  setChecklistDismissed,
  portfolioFingerprint,
} from './onboardingState.ts';
import { memoryStorage, portfolio, storageAlwaysFailing, holding } from './testFixtures.ts';

const KEY = 'vestora.onboarding.v1';

test('every intent routes to its tab; Skip (null) routes to overview', () => {
  assert.equal(intentTarget('track'), 'overview');
  assert.equal(intentTarget('fd'), 'radar');
  assert.equal(intentTarget('loan'), 'rebalance');
  assert.equal(intentTarget('stress'), 'simulator');
  assert.equal(intentTarget(null), 'overview');
});

test('loadOnboarding returns initial state when nothing is saved', () => {
  assert.deepEqual(loadOnboarding(memoryStorage()), INITIAL_ONBOARDING);
});

test('loadOnboarding rejects malformed records with the safe default', () => {
  const bad = memoryStorage([[KEY, '{not json']]);
  assert.deepEqual(loadOnboarding(bad), INITIAL_ONBOARDING);

  const wrongVersion = memoryStorage([
    [KEY, JSON.stringify({ version: 9, intent: 'fd', dismissed: false, milestones: {} })],
  ]);
  assert.deepEqual(loadOnboarding(wrongVersion), INITIAL_ONBOARDING);

  const badIntent = memoryStorage([
    [KEY, JSON.stringify({ version: 1, intent: 'get-rich', dismissed: false, milestones: {} })],
  ]);
  assert.deepEqual(loadOnboarding(badIntent), INITIAL_ONBOARDING);

  const notObject = memoryStorage([[KEY, '"hello"']]);
  assert.deepEqual(loadOnboarding(notObject), INITIAL_ONBOARDING);
});

test('pickIntent records the choice; skipping clears it', () => {
  const withIntent = pickIntent(INITIAL_ONBOARDING, 'fd');
  assert.equal(withIntent.intent, 'fd');
  assert.equal(pickIntent(INITIAL_ONBOARDING, null).intent, null);
  assert.equal(pickIntent(withIntent, null).intent, null);
});

test('saveOnboarding writes and load round-trips', () => {
  const storage = memoryStorage();
  const state = pickIntent(INITIAL_ONBOARDING, 'stress');
  const result = saveOnboarding(storage, state);
  assert.equal(result.ok, true);
  assert.deepEqual(loadOnboarding(storage), state);
});

test('saveOnboarding reports storage failure instead of throwing', () => {
  const result = saveOnboarding(storageAlwaysFailing('quota'), pickIntent(INITIAL_ONBOARDING, 'fd'));
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.reason, 'quota');
});

test('a valid saved state with unknown fields still loads known parts', () => {
  const storage = memoryStorage([
    [KEY, JSON.stringify({ version: 1, intent: 'loan', dismissed: true, milestones: {}, extra: 'ignored' })],
  ]);
  const loaded = loadOnboarding(storage);
  assert.equal(loaded.intent, 'loan');
  assert.equal(loaded.dismissed, true);
  assert.deepEqual(loaded.milestones, {});
});

test('intent type rejects unknown values at runtime via loadOnboarding', () => {
  const intents: (OnboardingIntent | null)[] = ['track', 'fd', 'loan', 'stress', null];
  for (const intent of intents) {
    const storage = memoryStorage([
      [KEY, JSON.stringify({ version: 1, intent, dismissed: false, milestones: {} })],
    ]);
    assert.equal(loadOnboarding(storage).intent, intent);
  }
});

// ---- Task 3: setup checklist ----

test('portfolioFingerprint is stable across calls and changes with financial content', () => {
  const p = portfolio();
  const fp1 = portfolioFingerprint(p);
  const fp2 = portfolioFingerprint(structuredClone(p));
  assert.equal(fp1, fp2, 'deterministic for identical state');

  const changed = portfolio({ holdings: [holding({ currentValue: 999999 })] });
  assert.notEqual(portfolioFingerprint(changed), fp1, 'holding value change alters fingerprint');

  const withPrepay = portfolio({ prepayments: [] });
  assert.notEqual(portfolioFingerprint(withPrepay), fp1, 'prepayment change alters fingerprint');
});

test('completeMilestone records completedAt and fingerprint; derived holdings stays derived', () => {
  const p = portfolio();
  const fp = portfolioFingerprint(p);
  const state = completeMilestone(INITIAL_ONBOARDING, 'review', fp, '2026-11-28T12:00:00Z');
  assert.deepEqual(state.milestones.review, { completedAt: '2026-11-28T12:00:00Z', portfolioFingerprint: fp });

  // 'holdings' is derived, not recorded — attempting it (typed as a milestone
  // id via cast to exercise the runtime guard) must not write a record.
  const attempted = completeMilestone(state, 'holdings' as 'review', fp, '2026-11-28T12:01:00Z');
  assert.equal(attempted.milestones.holdings, undefined);
  assert.deepEqual(attempted.milestones.review, state.milestones.review);
});

test('checklistStatus: holdings milestone derives from nonempty personal holdings', () => {
  const p = portfolio();
  assert.equal(checklistStatus(INITIAL_ONBOARDING, p, 'personal').holdings, true);
  const empty = portfolio({ holdings: [], prepayments: [] });
  assert.equal(checklistStatus(INITIAL_ONBOARDING, empty, 'personal').holdings, false);
});

test('checklistStatus: data-dependent milestones invalidate when portfolio changes', () => {
  const p = portfolio();
  const fp = portfolioFingerprint(p);
  const state = completeMilestone(completeMilestone(completeMilestone(
    INITIAL_ONBOARDING, 'review', fp, 'T0'
  ), 'insight', fp, 'T0'), 'backup', fp, 'T0');

  assert.equal(checklistStatus(state, p, 'personal').review, true);
  assert.equal(checklistStatus(state, p, 'personal').insight, true);
  assert.equal(checklistStatus(state, p, 'personal').backup, true);

  // Sample mode never completes personal milestones.
  assert.equal(checklistStatus(state, p, 'demo').review, false);
  assert.equal(checklistStatus(state, p, 'demo').insight, false);
  assert.equal(checklistStatus(state, p, 'demo').backup, false);

  // Changed portfolio invalidates all recorded (data-dependent) milestones.
  const changed = portfolio({ holdings: [holding({ currentValue: 5 })] });
  assert.equal(checklistStatus(state, changed, 'personal').review, false);
  assert.equal(checklistStatus(state, changed, 'personal').insight, false);
  assert.equal(checklistStatus(state, changed, 'personal').backup, false);
});

test('checklistStatus: dismissed and milestone progress coexist', () => {
  const p = portfolio();
  const fp = portfolioFingerprint(p);
  const done = completeMilestone(INITIAL_ONBOARDING, 'review', fp, 'T0');
  const dismissed = setChecklistDismissed(done, true);
  assert.equal(dismissed.dismissed, true);
  assert.equal(checklistStatus(dismissed, p, 'personal').review, true, 'progress retained through dismissal');
  const reopened = setChecklistDismissed(dismissed, false);
  assert.equal(reopened.dismissed, false);
  assert.equal(checklistStatus(reopened, p, 'personal').review, true);
});

test('milestone progress survives a save/load round-trip', () => {
  const storage = memoryStorage();
  const p = portfolio();
  const fp = portfolioFingerprint(p);
  const state = completeMilestone(pickIntent(INITIAL_ONBOARDING, 'track'), 'backup', fp, '2026-11-28T13:00:00Z');
  assert.equal(saveOnboarding(storage, state).ok, true);
  const loaded = loadOnboarding(storage);
  assert.deepEqual(loaded.milestones, state.milestones);
  assert.equal(checklistStatus(loaded, p, 'personal').backup, true);
});

test('storage failure on milestone save reports failure without crashing', () => {
  const state = completeMilestone(INITIAL_ONBOARDING, 'review', 'fp', 'T0');
  const result = saveOnboarding(storageAlwaysFailing('quota'), state);
  assert.equal(result.ok, false);
});

test('markGoalsStepSeen sets the flag and keeps the other fields', () => {
  const state = pickIntent(INITIAL_ONBOARDING, 'track');
  const next = markGoalsStepSeen(state);
  assert.equal(next.goalsStepSeen, true);
  assert.equal(next.intent, 'track');
});

test('a stored record without goalsStepSeen still loads', () => {
  const storage = memoryStorage();
  const legacy = { version: 1, intent: null, dismissed: false, milestones: {} };
  storage.setItem(KEY, JSON.stringify(legacy));
  const loaded = loadOnboarding(storage);
  assert.equal(loaded.goalsStepSeen, undefined);
});

test('goalsStepSeen round-trips through storage', () => {
  const storage = memoryStorage();
  const state = markGoalsStepSeen(INITIAL_ONBOARDING);
  saveOnboarding(storage, state);
  assert.equal(loadOnboarding(storage).goalsStepSeen, true);
});
