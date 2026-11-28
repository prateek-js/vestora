import type { OnboardingIntent, OnboardingState } from '../types/onboarding';
import type { StorageAdapter, StorageResult } from './storageAdapter';
import { tryStorageWrite } from './storageAdapter';

/**
 * Onboarding preferences and (from Task 3) milestone progress. Everything is
 * browser-local under `vestora.onboarding.v1`. A malformed, foreign-version,
 * or unavailable record degrades to INITIAL_ONBOARDING — never a crash, and
 * never a destructive rewrite of data we failed to read.
 */

export const ONBOARDING_KEY = 'vestora.onboarding.v1';

export const INITIAL_ONBOARDING: OnboardingState = {
  version: 1,
  intent: null,
  dismissed: false,
  milestones: {},
};

const VALID_INTENTS = new Set<OnboardingIntent>(['track', 'fd', 'loan', 'stress']);

function isMilestonesShape(v: unknown): v is OnboardingState['milestones'] {
  if (typeof v !== 'object' || v === null) return false;
  return Object.values(v as Record<string, unknown>).every(
    (m) =>
      m === undefined ||
      (typeof m === 'object' &&
        m !== null &&
        typeof (m as Record<string, unknown>).completedAt === 'string' &&
        typeof (m as Record<string, unknown>).portfolioFingerprint === 'string')
  );
}

/** Parses and validates a persisted onboarding record; null when unusable. */
function parseOnboarding(raw: string | null): OnboardingState | null {
  if (raw === null) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null) return null;
  const rec = data as Record<string, unknown>;
  if (rec.version !== 1) return null;
  const intent =
    (typeof rec.intent === 'string' && VALID_INTENTS.has(rec.intent as OnboardingIntent))
      ? (rec.intent as OnboardingIntent)
      : null;
  if (typeof rec.intent === 'string' && !VALID_INTENTS.has(rec.intent as OnboardingIntent)) {
    return null; // unknown intent value — treat the record as foreign
  }
  if (typeof rec.dismissed !== 'boolean') return null;
  if (!isMilestonesShape(rec.milestones)) return null;
  return { version: 1, intent, dismissed: rec.dismissed, milestones: rec.milestones };
}

/** Loads onboarding state; returns INITIAL_ONBOARDING when absent or invalid. */
export function loadOnboarding(storage: StorageAdapter): OnboardingState {
  try {
    return parseOnboarding(storage.getItem(ONBOARDING_KEY)) ?? INITIAL_ONBOARDING;
  } catch {
    return INITIAL_ONBOARDING;
  }
}

/** Persists onboarding state; reports rather than throws on failure. */
export function saveOnboarding(storage: StorageAdapter, state: OnboardingState): StorageResult {
  return tryStorageWrite(() => {
    storage.setItem(ONBOARDING_KEY, JSON.stringify(state));
  });
}

/** Returns the state with the visitor's intent choice (null = Skip). */
export function pickIntent(state: OnboardingState, intent: OnboardingIntent | null): OnboardingState {
  return { ...state, intent };
}
