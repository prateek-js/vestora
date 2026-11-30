/**
 * Pure operations on the goal state. Immutable: every operation returns a
 * new GoalsState and never mutates its input. No storage, no UI, no clock —
 * callers pass `today`.
 */
import type { Goal, GoalAllocations, GoalRisk, GoalSplit, GoalsState } from '../types/goals.ts';

export const GOAL_NAME_MAX = 80;

export const EMPTY_GOALS: GoalsState = { version: 1, goals: [], allocations: {} };

export interface GoalInput {
  name: string;
  targetAmount: number;
  horizonYears: number;
  risk: GoalRisk;
}

const MAX_HORIZON_YEARS = 60;
const DAY_MS = 86_400_000;

/**
 * Derives the target date from a horizon in years: today plus
 * round(years * 365.25) days. Deliberately day-arithmetic, not calendar
 * arithmetic, so the horizon counts down linearly.
 */
export function targetDateFromYears(today: string, years: number): string {
  const days = Math.round(years * 365.25);
  return new Date(Date.parse(today + 'T00:00:00.000Z') + days * DAY_MS)
    .toISOString()
    .slice(0, 10);
}

export type GoalInputValidation = { valid: true } | { valid: false; errors: string[] };

export function validateGoalInput(i: GoalInput): GoalInputValidation {
  const errors: string[] = [];
  const name = typeof i.name === 'string' ? i.name.trim() : '';
  if (name.length === 0) errors.push('Enter a goal name.');
  if (name.length > GOAL_NAME_MAX) errors.push(`Goal name must be at most ${GOAL_NAME_MAX} characters.`);
  if (!Number.isFinite(i.targetAmount) || i.targetAmount <= 0) {
    errors.push('Target amount must be a positive amount.');
  }
  if (!Number.isFinite(i.horizonYears) || i.horizonYears <= 0 || i.horizonYears > MAX_HORIZON_YEARS) {
    errors.push(`Years must be between 1 and ${MAX_HORIZON_YEARS}.`);
  }
  return errors.length === 0 ? { valid: true } : { valid: false, errors };
}

export function addGoal(s: GoalsState, input: GoalInput, today: string, id: string): GoalsState {
  const goal: Goal = {
    id,
    name: input.name.trim(),
    targetAmount: input.targetAmount,
    targetDate: targetDateFromYears(today, input.horizonYears),
    risk: input.risk,
    createdAt: new Date().toISOString(),
  };
  return { ...s, goals: [...s.goals, goal] };
}

export function updateGoal(s: GoalsState, goalId: string, input: GoalInput, today: string): GoalsState {
  const exists = s.goals.some((g) => g.id === goalId);
  if (!exists) return s;
  return {
    ...s,
    goals: s.goals.map((g) =>
      g.id === goalId
        ? {
            ...g,
            name: input.name.trim(),
            targetAmount: input.targetAmount,
            targetDate: targetDateFromYears(today, input.horizonYears),
            risk: input.risk,
          }
        : g
    ),
  };
}

export function deleteGoal(s: GoalsState, goalId: string): GoalsState {
  if (!s.goals.some((g) => g.id === goalId)) return s;
  const allocations: GoalAllocations = {};
  for (const [holdingId, splits] of Object.entries(s.allocations)) {
    const kept = splits.filter((sp) => sp.goalId !== goalId);
    if (kept.length > 0) allocations[holdingId] = kept;
  }
  return { ...s, goals: s.goals.filter((g) => g.id !== goalId), allocations };
}

/**
 * Sets one holding's goal splits. Rejects: a total over 100, a split naming
 * an unknown goal, a duplicate goal in the list, or any pct <= 0. An empty
 * list clears the holding's entry. Each accepted pct is stored as given
 * (integer percents from the UI); the remainder stays unassigned.
 */
export function setHoldingSplits(
  s: GoalsState,
  holdingId: string,
  splits: GoalSplit[]
): { ok: true; state: GoalsState } | { ok: false; error: string } {
  const total = splits.reduce((sum, sp) => sum + sp.pct, 0);
  if (total > 100) return { ok: false, error: 'Splits total more than 100%.' };
  const seen = new Set<string>();
  for (const sp of splits) {
    if (!Number.isFinite(sp.pct) || sp.pct <= 0) {
      return { ok: false, error: 'Each split must be a positive percent.' };
    }
    if (seen.has(sp.goalId)) return { ok: false, error: 'Each goal can appear only once.' };
    seen.add(sp.goalId);
    if (!s.goals.some((g) => g.id === sp.goalId)) {
      return { ok: false, error: 'Unknown goal.' };
    }
  }
  const allocations: GoalAllocations = { ...s.allocations };
  if (splits.length === 0) {
    delete allocations[holdingId];
  } else {
    allocations[holdingId] = splits.map((sp) => ({ goalId: sp.goalId, pct: sp.pct }));
  }
  return { ok: true, state: { ...s, allocations } };
}

/** Assigns whole holdings (100%) to one goal, replacing any earlier splits. */
export function assignAllToGoal(s: GoalsState, goalId: string, holdingIds: string[]): GoalsState {
  if (!s.goals.some((g) => g.id === goalId)) return s;
  const allocations: GoalAllocations = { ...s.allocations };
  for (const holdingId of holdingIds) {
    allocations[holdingId] = [{ goalId, pct: 100 }];
  }
  return { ...s, allocations };
}

/** Drops allocation entries for holding ids that no longer exist. */
export function pruneHoldings(s: GoalsState, liveHoldingIds: string[]): GoalsState {
  const live = new Set(liveHoldingIds);
  const allocations: GoalAllocations = {};
  let changed = false;
  for (const [holdingId, splits] of Object.entries(s.allocations)) {
    if (live.has(holdingId)) {
      allocations[holdingId] = splits;
    } else {
      changed = true;
    }
  }
  return changed ? { ...s, allocations } : s;
}
