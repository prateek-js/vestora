/**
 * Per-workspace persistence for goals under `vestora.goals.v1`. The record is
 * `{ version: 1, sample: GoalsState | null, personal: GoalsState | null }` —
 * sample and personal never share goals. A malformed or unavailable record
 * loads as EMPTY_GOALS and never destroys the stored value on read.
 */
import type { WorkspaceKind } from '../types/portfolioWorkspace.ts';
import type { Goal, GoalAllocations, GoalRisk, GoalsState } from '../types/goals.ts';
import type { StorageAdapter, StorageResult } from './storageAdapter.ts';
import { tryStorageWrite } from './storageAdapter.ts';
import { EMPTY_GOALS } from './goalState.ts';

export const GOALS_KEY = 'vestora.goals.v1';

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null;
}

const RISKS: GoalRisk[] = ['LOW', 'MEDIUM', 'HIGH'];
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function isValidGoal(v: unknown): v is Goal {
  if (!isRecord(v)) return false;
  return (
    typeof v.id === 'string' && v.id.length > 0 &&
    typeof v.name === 'string' && v.name.trim().length > 0 &&
    typeof v.targetAmount === 'number' && Number.isFinite(v.targetAmount) && v.targetAmount > 0 &&
    typeof v.targetDate === 'string' && ISO_DATE.test(v.targetDate) &&
    (v.risk === 'LOW' || v.risk === 'MEDIUM' || v.risk === 'HIGH') &&
    typeof v.createdAt === 'string'
  );
}

function isValidAllocations(v: unknown, goalIds: Set<string>): v is GoalAllocations {
  if (!isRecord(v)) return false;
  for (const splits of Object.values(v)) {
    if (!Array.isArray(splits)) return false;
    for (const sp of splits) {
      if (!isRecord(sp)) return false;
      if (typeof sp.goalId !== 'string' || !goalIds.has(sp.goalId)) return false;
      if (typeof sp.pct !== 'number' || !Number.isFinite(sp.pct) || sp.pct <= 0) return false;
    }
  }
  return true;
}

/** Strict parser, also used by backup restore (Task 7). Returns null when invalid. */
export function parseGoalsState(raw: unknown): GoalsState | null {
  if (!isRecord(raw)) return null;
  if (raw.version !== 1) return null;
  if (!Array.isArray(raw.goals)) return null;
  const goals: Goal[] = [];
  for (const g of raw.goals) {
    if (!isValidGoal(g)) return null;
    goals.push(g);
  }
  const goalIds = new Set(goals.map((g) => g.id));
  if (!isValidAllocations(raw.allocations, goalIds)) return null;
  return { version: 1, goals, allocations: raw.allocations };
}

function isValidGoalsState(v: unknown): v is GoalsState {
  return parseGoalsState(v) !== null;
}

function parseSlot(v: unknown): GoalsState | null {
  return isValidGoalsState(v) ? (v as GoalsState) : null;
}

export function loadGoals(storage: StorageAdapter, workspace: WorkspaceKind): GoalsState {
  let raw: string | null;
  try {
    raw = storage.getItem(GOALS_KEY);
  } catch {
    return EMPTY_GOALS;
  }
  if (raw === null) return EMPTY_GOALS;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return EMPTY_GOALS;
  }
  if (!isRecord(data)) return EMPTY_GOALS;
  const slot = parseSlot(data[workspace]);
  return slot ?? EMPTY_GOALS;
}

export function saveGoals(storage: StorageAdapter, workspace: WorkspaceKind, state: GoalsState): StorageResult {
  let data: unknown = null;
  try {
    const existing = storage.getItem(GOALS_KEY);
    if (existing !== null) data = JSON.parse(existing);
  } catch {
    data = null;
  }
  const record = isRecord(data) && (data as { version?: unknown }).version === 1
    ? data
    : { version: 1, sample: null, personal: null };
  (record as Record<string, unknown>)[workspace] = state;
  return tryStorageWrite(() => storage.setItem(GOALS_KEY, JSON.stringify(record)));
}
