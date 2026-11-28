import test from 'node:test';
import assert from 'node:assert/strict';
import type { OnboardingIntent } from '../types/onboarding.ts';
import { intentTarget } from '../types/onboarding.ts';
import {
  INITIAL_ONBOARDING,
  loadOnboarding,
  pickIntent,
  saveOnboarding,
} from './onboardingState.ts';
import { memoryStorage, storageAlwaysFailing } from './testFixtures.ts';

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
  // Pick and skip produce valid states both ways.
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
  // Milestones shape enforced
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
