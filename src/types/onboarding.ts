import type { AppTab } from '../utils/tabRouting';

/** What the visitor came to do. Drives guidance only — never data. */
export type OnboardingIntent = 'track' | 'fd' | 'loan' | 'stress';

/** All paths off the welcome screen, including the Task-1 import/restore. */
export type WelcomeAction = 'sample' | 'scratch' | 'import' | 'restore';

export type MilestoneId = 'holdings' | 'review' | 'insight' | 'backup';

export interface MilestoneRecord {
  completedAt: string;
  portfolioFingerprint: string;
}

export interface OnboardingState {
  version: 1;
  intent: OnboardingIntent | null;
  /** Checklist dismissed by the visitor; progress is retained. */
  dismissed: boolean;
  /** Task 3 populates these; the shape is fixed now so storage is stable. */
  milestones: Partial<Record<MilestoneId, MilestoneRecord>>;
  /** Task 7: fingerprint of the portfolio whose first insight was shown. */
  firstInsightSeenFingerprint?: string;
  /** Goal-based planning: the optional goals onboarding step was shown once. */
  goalsStepSeen?: boolean;
}

/** Where each intent lands in the app. null (Skip) means Overview. */
export function intentTarget(intent: OnboardingIntent | null): AppTab {
  switch (intent) {
    case 'fd':
      return 'radar';
    case 'loan':
      return 'rebalance';
    case 'stress':
      return 'simulator';
    default:
      return 'overview';
  }
}
