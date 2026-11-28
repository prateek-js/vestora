import type { Holding } from '../types/wealth';
import type { StorageAdapter, StorageResult } from './storageAdapter';
import { tryStorageWrite } from './storageAdapter';
import { validateHolding } from './holdingValidation';

/**
 * Demo-to-app handoff: the demo stages a visitor's personal holdings in
 * same-origin sessionStorage under `vestora.handoff.v1` (30-minute TTL), then
 * navigates to the full app, which previews and confirms before anything is
 * committed. No financial data ever travels in the URL.
 *
 * The staged record is session-scoped: closing the tab discards it, and
 * refreshing at the confirmation screen re-reads the same staged record
 * without re-applying (consume removes it exactly once, only after the
 * visitor's explicit Apply succeeded).
 */

export const HANDOFF_KEY = 'vestora.handoff.v1';
export const HANDOFF_TTL_MS = 30 * 60 * 1000;

export interface HandoffRecord {
  version: 1;
  id: string;
  createdAt: string;
  expiresAt: string;
  holdings: Holding[];
}

/** Injectable ID factory (crypto.randomUUID in the app). */
type IdFactory = () => string;

function defaultIdFactory(): string {
  try {
    if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  } catch {
    // fall through
  }
  return `handoff-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Parses and validates a staged record; null when absent, malformed, or expired. */
function parseHandoff(raw: string | null, now: Date): HandoffRecord | null {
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
  if (typeof rec.id !== 'string' || rec.id.length === 0) return null;
  if (typeof rec.createdAt !== 'string' || Number.isNaN(Date.parse(rec.createdAt))) return null;
  if (typeof rec.expiresAt !== 'string' || Number.isNaN(Date.parse(rec.expiresAt))) return null;
  if (!Array.isArray(rec.holdings) || rec.holdings.length === 0) return null;
  const holdings = rec.holdings.filter((h) => validateHolding(h).valid);
  if (holdings.length === 0) return null;
  const expiresAt = Date.parse(rec.expiresAt);
  if (expiresAt <= now.getTime()) return null;
  return {
    version: 1,
    id: rec.id,
    createdAt: rec.createdAt,
    expiresAt: rec.expiresAt,
    holdings: holdings as Holding[],
  };
}

/** Reads the staged handoff without consuming it (refresh-safe preview). */
export function readHandoff(storage: StorageAdapter, now: Date): HandoffRecord | null {
  try {
    return parseHandoff(storage.getItem(HANDOFF_KEY), now);
  } catch {
    return null;
  }
}

/**
 * Atomically reads and removes the staged handoff. Returns null when absent,
 * expired, malformed, or when removal fails (a surviving staged marker plus
 * an applied portfolio would risk a double-apply after refresh — refuse
 * instead).
 */
export function consumeHandoff(storage: StorageAdapter, now: Date): HandoffRecord | null {
  try {
    const record = parseHandoff(storage.getItem(HANDOFF_KEY), now);
    if (!record) return null;
    storage.removeItem(HANDOFF_KEY);
    return record;
  } catch {
    return null;
  }
}

/** Explicitly discards a staged handoff (visitor cancelled at the prompt). */
export function discardHandoff(storage: StorageAdapter): StorageResult {
  return tryStorageWrite(() => {
    storage.removeItem(HANDOFF_KEY);
  });
}

/**
 * Stages the demo visitor's personal holdings for the full app. Writes
 * sessionStorage; a failed write tells the demo to stay put and offer the
 * file-export fallback.
 */
export function stageHandoff(
  storage: StorageAdapter,
  holdings: Holding[],
  now: Date,
  idFactory: IdFactory = defaultIdFactory
): StorageResult {
  if (holdings.length === 0) return { ok: false, reason: 'invalid' };
  const valid = holdings.filter((h) => validateHolding(h).valid);
  if (valid.length === 0) return { ok: false, reason: 'invalid' };

  const record: HandoffRecord = {
    version: 1,
    id: idFactory(),
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + HANDOFF_TTL_MS).toISOString(),
    holdings: valid,
  };
  return tryStorageWrite(() => {
    storage.setItem(HANDOFF_KEY, JSON.stringify(record));
  });
}
