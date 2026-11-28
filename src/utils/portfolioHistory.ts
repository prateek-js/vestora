import type { WorkspaceState } from '../types/portfolioWorkspace';
import type { StorageAdapter, StorageResult } from './storageAdapter';
import { tryStorageWrite } from './storageAdapter';

/**
 * Local recovery history (Task 12): full pre-change workspace snapshots with
 * Undo/Redo. Local convenience, not a backup — capped at 20 entries and a
 * 2 MiB UTF-8 byte budget, persisted under `vestora.history.v1`.
 */

export const HISTORY_KEY = 'vestora.history.v1';
export const HISTORY_MAX_ENTRIES = 20;
export const HISTORY_MAX_BYTES = 2 * 1024 * 1024;

export interface HistoryEntry {
  id: string;
  at: string;
  /** Fixed action label — never financial details. */
  label: string;
  snapshot: WorkspaceState;
}

export interface PortfolioHistory {
  version: 1;
  past: HistoryEntry[];
  future: HistoryEntry[];
}

export const EMPTY_HISTORY: PortfolioHistory = { version: 1, past: [], future: [] };

function utf8Bytes(s: string): number {
  return new TextEncoder().encode(s).length;
}

function deepCopy<T>(value: T): T {
  return structuredClone(value);
}

/**
 * Records the pre-change state before dispatching a command. If the full
 * history would exceed the budget, the OLDEST entries are evicted until the
 * newest snapshot fits — never a wholesale wipe. If even the newest snapshot
 * alone exceeds the budget, no entry is recorded (in-memory recovery for the
 * current action still applies via the caller's state transition) and the
 * caller must not claim persistence.
 */
export function recordHistory(
  history: PortfolioHistory,
  previous: WorkspaceState,
  label: string,
  at: string
): PortfolioHistory {
  const snapshot = deepCopy(previous);
  const entry: HistoryEntry = {
    id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    at,
    label,
    snapshot,
  };
  let past = [entry, ...history.past].slice(0, HISTORY_MAX_ENTRIES);
  // Evict oldest until the serialized history fits the budget.
  while (past.length > 0 && utf8Bytes(JSON.stringify({ version: 1, past, future: [] })) > HISTORY_MAX_BYTES) {
    past = past.slice(0, -1);
  }
  if (past.length === 0) {
    // Even the newest snapshot exceeds the budget alone: record nothing.
    return { version: 1, past: [], future: [] };
  }
  return {
    version: 1,
    past,
    future: [], // a new command clears redo
  };
}

/** Restores the most recent snapshot; the current state becomes the redo tip. */
export function undoHistory(
  history: PortfolioHistory,
  current: WorkspaceState
): { history: PortfolioHistory; workspace: WorkspaceState } {
  const [last, ...rest] = history.past;
  if (!last) return { history, workspace: current };
  return {
    history: {
      version: 1,
      past: rest,
      future: [{ id: last.id, at: last.at, label: last.label, snapshot: deepCopy(current) }, ...history.future],
    },
    workspace: deepCopy(last.snapshot),
  };
}

/** Re-applies the most recently undone change. */
export function redoHistory(
  history: PortfolioHistory,
  current: WorkspaceState
): { history: PortfolioHistory; workspace: WorkspaceState } {
  const [next, ...rest] = history.future;
  if (!next) return { history, workspace: current };
  return {
    history: {
      version: 1,
      past: [{ id: next.id, at: next.at, label: next.label, snapshot: deepCopy(current) }, ...history.past].slice(0, HISTORY_MAX_ENTRIES),
      future: rest,
    },
    workspace: deepCopy(next.snapshot),
  };
}

/** True when the serialized history exceeds the persistence budget. */
export function historyOverBudget(history: PortfolioHistory): boolean {
  return utf8Bytes(JSON.stringify(history)) > HISTORY_MAX_BYTES;
}

/** Parses persisted history; malformed or foreign records degrade to empty. */
export function portfolioHistoryFromUnknown(v: unknown): PortfolioHistory {
  if (typeof v !== 'object' || v === null) return EMPTY_HISTORY;
  const rec = v as Record<string, unknown>;
  if (rec.version !== 1) return EMPTY_HISTORY;
  if (!Array.isArray(rec.past) || !Array.isArray(rec.future)) return EMPTY_HISTORY;
  const validEntry = (e: unknown): e is HistoryEntry => {
    if (typeof e !== 'object' || e === null) return false;
    const r = e as Record<string, unknown>;
    return (
      typeof r.id === 'string' &&
      typeof r.at === 'string' &&
      typeof r.label === 'string' &&
      typeof r.snapshot === 'object' && r.snapshot !== null
    );
  };
  return {
    version: 1,
    past: rec.past.filter(validEntry),
    future: rec.future.filter(validEntry),
  };
}

/** Loads persisted history; corrupt or unavailable storage degrades to empty. */
export function loadHistory(storage: StorageAdapter): PortfolioHistory {
  try {
    const raw = storage.getItem(HISTORY_KEY);
    if (raw === null) return EMPTY_HISTORY;
    return portfolioHistoryFromUnknown(JSON.parse(raw));
  } catch {
    return EMPTY_HISTORY;
  }
}

/** Persists history; reports rather than throws on failure. */
export function saveHistory(storage: StorageAdapter, history: PortfolioHistory): StorageResult {
  if (historyOverBudget(history)) return { ok: false, reason: 'quota' };
  return tryStorageWrite(() => {
    storage.setItem(HISTORY_KEY, JSON.stringify(history));
  });
}

/** Clears persisted history (explicit visitor action). */
export function clearHistory(storage: StorageAdapter): StorageResult {
  return tryStorageWrite(() => {
    storage.removeItem(HISTORY_KEY);
  });
}
