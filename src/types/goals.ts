/**
 * Goal-based planning (spec: docs/superpowers/specs/2026-11-30-goal-based-planning-design.md).
 * A goal is an optional declaration of what money is for. Goals are INPUTS:
 * derived figures (status, projections) are always recomputed, never stored.
 */

export type GoalRisk = 'LOW' | 'MEDIUM' | 'HIGH';

/** ISO date, YYYY-MM-DD. The horizon counts down from this date. */
export type IsoDate = string;

export interface Goal {
  id: string;
  name: string;
  /** Target amount in INR, in today's rupees (not inflation-adjusted). */
  targetAmount: number;
  /** Date the money is needed — today + the years the user entered. */
  targetDate: IsoDate;
  risk: GoalRisk;
  createdAt: string;
}

/**
 * One holding's share for one goal, as a percent of that holding's value.
 * Percentages across one holding's splits sum to at most 100; the remainder
 * is "general portfolio" (unassigned).
 */
export interface GoalSplit {
  goalId: string;
  pct: number;
}

/** Holding id → its goal splits. Holdings with no entry are unassigned. */
export type GoalAllocations = Record<string, GoalSplit[]>;

export interface GoalsState {
  version: 1;
  goals: Goal[];
  allocations: GoalAllocations;
}
