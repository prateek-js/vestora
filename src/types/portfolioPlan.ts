import type { WorkspaceKind } from './portfolioWorkspace';
import type { RebalanceDestination } from './rebalance';

/**
 * A financial plan (Task 18): an explored change saved against the ledger —
 * distinct from the tracked holdings it proposes to alter. Status lifecycle:
 * draft (saved, unreviewed) → reviewed (explicitly confirmed against the
 * current portfolio) → recorded (a completed change, applied once).
 */
export interface FinancialPlan {
  id: string;
  workspace: WorkspaceKind;
  kind: 'rebalance' | 'reinvest';
  createdAt: string;
  status: 'draft' | 'reviewed' | 'recorded';
  /** Portfolio fingerprint when the plan was last reviewed/saved. */
  baselineFingerprint: string;
  sourceHoldingId: string;
  moveAmount: number;
  destinations: RebalanceDestination[];
  recordedAt?: string;
}

/** The visitor's declaration of what actually happened. */
export interface PlanRecordInput {
  completedDate: string;
  actualMoveAmount: number;
  actualDestinations: RebalanceDestination[];
}
