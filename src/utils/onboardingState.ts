import type { MilestoneId, OnboardingIntent, OnboardingState } from '../types/onboarding';
import type { PortfolioState } from '../types/portfolioWorkspace';
import type { StorageAdapter, StorageResult } from './storageAdapter';
import { tryStorageWrite } from './storageAdapter';

/**
 * Onboarding preferences and setup-checklist progress. Everything is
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
  // Task 7: optional insight-seen fingerprint; tolerate records from before it existed.
  const firstInsightSeenFingerprint =
    typeof rec.firstInsightSeenFingerprint === 'string' ? rec.firstInsightSeenFingerprint : undefined;
  // Goal-based planning: optional shown-flag; tolerate records from before it existed.
  const goalsStepSeen = rec.goalsStepSeen === true ? true : undefined;
  return {
    version: 1,
    intent,
    dismissed: rec.dismissed,
    milestones: rec.milestones,
    ...(firstInsightSeenFingerprint !== undefined ? { firstInsightSeenFingerprint } : {}),
    ...(goalsStepSeen !== undefined ? { goalsStepSeen } : {}),
  };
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

/**
 * Canonical fingerprint of the financial content of a portfolio: holdings and
 * prepayments keyed by ID with their stable financial fields. Detects
 * "the portfolio changed" for milestone validity. Not a security hash — it is
 * a local change detector and is never sent anywhere.
 */
export function portfolioFingerprint(state: PortfolioState): string {
  const holdingPart = state.holdings
    .map((h) =>
      [
        h.id,
        h.name,
        h.category,
        h.investedAmount,
        h.currentValue,
        h.maturityDate ?? '',
        h.purchaseDate,
      ].join('|')
    )
    .sort()
    .join(';');
  const prepayPart = state.prepayments
    .map((p) => [p.id, p.date, p.amountInBase, p.interestSaved, p.monthsSaved].join('|'))
    .sort()
    .join(';');
  return `${state.holdings.length}#${holdingPart}#${state.prepayments.length}#${prepayPart}`;
}

/** Records an explicit milestone completion. 'holdings' is derived, never recorded. */
export function completeMilestone(
  state: OnboardingState,
  id: Exclude<MilestoneId, 'holdings'>,
  fingerprint: string,
  completedAt: string
): OnboardingState {
  // Runtime guard: 'holdings' derives from the ledger; recording it is a bug.
  if ((id as MilestoneId) === 'holdings') return state;
  return {
    ...state,
    milestones: { ...state.milestones, [id]: { completedAt, portfolioFingerprint: fingerprint } },
  };
}

/** Sets checklist dismissal; progress is retained either way. */
export function setChecklistDismissed(state: OnboardingState, dismissed: boolean): OnboardingState {
  return { ...state, dismissed };
}

/** Marks the first insight as shown for a specific portfolio fingerprint. */
export function markFirstInsightSeen(state: OnboardingState, fingerprint: string): OnboardingState {
  return { ...state, firstInsightSeenFingerprint: fingerprint };
}

/** Marks the optional goals onboarding step as shown (never shown again). */
export function markGoalsStepSeen(state: OnboardingState): OnboardingState {
  return { ...state, goalsStepSeen: true };
}

export interface ChecklistStatus {
  holdings: boolean;
  review: boolean;
  insight: boolean;
  backup: boolean;
}

/**
 * Live checklist state. 'holdings' derives from nonempty PERSONAL holdings;
 * every recorded milestone counts only when the portfolio fingerprint still
 * matches (a changed or replaced portfolio invalidates data-dependent
 * progress) and the visitor is in personal mode (sample actions never
 * complete personal milestones).
 */
export function checklistStatus(
  state: OnboardingState,
  portfolio: PortfolioState,
  mode: 'demo' | 'personal'
): ChecklistStatus {
  const personalHoldings = mode === 'personal' && portfolio.holdings.length > 0;
  const currentFp = portfolioFingerprint(portfolio);
  const matchesCurrent = (id: MilestoneId): boolean => {
    if (mode !== 'personal') return false;
    const record = state.milestones[id];
    return record !== undefined && record.portfolioFingerprint === currentFp;
  };
  return {
    holdings: personalHoldings,
    review: matchesCurrent('review'),
    insight: matchesCurrent('insight'),
    backup: matchesCurrent('backup'),
  };
}
