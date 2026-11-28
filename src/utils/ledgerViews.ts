import type { Holding } from '../types/wealth';
import type { LedgerSort, LedgerView } from '../types/ledger';
import type { StorageAdapter, StorageResult } from './storageAdapter';
import { tryStorageWrite } from './storageAdapter';

/**
 * Ledger sorting and saved views (Task 8). Sorting returns a copy — the
 * holdings ledger's canonical order is never mutated. Unknown maturity dates
 * sort last in either direction; ties break deterministically by holding ID.
 * Saved views persist under `vestora.ledgerViews.v1` and never store
 * holdings or edit drafts — only the filter recipe.
 */

export const VIEWS_KEY = 'vestora.ledgerViews.v1';
export const VIEW_NAME_MAX = 80;

/** Trailing 30-day gain accessor (kept here so sort logic and UI agree). */
export function get30dGain(h: Holding): number | undefined {
  return h.gain30dPct;
}

function compareStrings(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

/** Sorts a copy of the holdings; the input array is untouched. */
export function sortHoldings(holdings: Holding[], sort: LedgerSort): Holding[] {
  const copy = [...holdings];
  const dir = sort.direction === 'asc' ? 1 : -1;
  const byId = (a: Holding, b: Holding) => compareStrings(a.id, b.id);

  copy.sort((a, b) => {
    switch (sort.key) {
      case 'name': {
        const cmp = compareStrings(a.name.toLowerCase(), b.name.toLowerCase());
        return cmp !== 0 ? cmp * dir : byId(a, b);
      }
      case 'value': {
        const cmp = a.currentValue - b.currentValue;
        return cmp !== 0 ? cmp * dir : byId(a, b);
      }
      case 'gain': {
        const ga = a.investedAmount > 0 ? ((a.currentValue - a.investedAmount) / a.investedAmount) * 100 : 0;
        const gb = b.investedAmount > 0 ? ((b.currentValue - b.investedAmount) / b.investedAmount) * 100 : 0;
        const cmp = ga - gb;
        return cmp !== 0 ? cmp * dir : byId(a, b);
      }
      case 'maturity': {
        // Unknown maturity always last regardless of direction.
        if (!a.maturityDate && !b.maturityDate) return byId(a, b);
        if (!a.maturityDate) return 1;
        if (!b.maturityDate) return -1;
        const cmp = compareStrings(a.maturityDate, b.maturityDate);
        return cmp !== 0 ? cmp * dir : byId(a, b);
      }
      default:
        return byId(a, b);
    }
  });
  return copy;
}

/**
 * Returns the holding with an updated current value; recomputes gain and
 * gain percentage. Throws on invalid values — callers surface the error as
 * field-level feedback, never silently clamp.
 */
export function withCurrentValue(h: Holding, value: number): Holding {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new Error('Current value must be a non-negative number.');
  }
  const gain = Number((value - h.investedAmount).toFixed(2));
  const gainPct = h.investedAmount > 0 ? Number(((gain / h.investedAmount) * 100).toFixed(2)) : 0;
  return {
    ...h,
    currentValue: value,
    unrealizedGain: gain,
    unrealizedGainPct: gainPct,
    // Task 10: a manual edit is the value's provenance. No as-of date is
    // invented — only the moment of the update is recorded.
    meta: {
      ...h.meta,
      valuation: {
        ...(h.meta?.valuation ?? {}),
        source: 'manual',
        asOf: undefined,
        updatedAt: new Date().toISOString(),
      },
    },
  };
}

/** Trims and validates a view name; null when unusable. */
export function validateViewName(raw: string): string | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0 || trimmed.length > VIEW_NAME_MAX) return null;
  return trimmed;
}

const VALID_SORT_KEYS = new Set<LedgerSort['key']>(['name', 'value', 'maturity', 'gain']);
const VALID_DIRECTIONS = new Set<LedgerSort['direction']>(['asc', 'desc']);

function isLedgerView(v: unknown): v is LedgerView {
  if (typeof v !== 'object' || v === null) return false;
  const rec = v as Record<string, unknown>;
  if (typeof rec.id !== 'string' || rec.id.length === 0) return false;
  if (typeof rec.name !== 'string' || rec.name.length === 0) return false;
  if (rec.workspace !== 'personal' && rec.workspace !== 'sample') return false;
  if (typeof rec.query !== 'string' || typeof rec.category !== 'string') return false;
  const sort = rec.sort as Record<string, unknown> | undefined;
  if (typeof sort !== 'object' || sort === null) return false;
  if (!VALID_SORT_KEYS.has(sort.key as LedgerSort['key'])) return false;
  if (!VALID_DIRECTIONS.has(sort.direction as LedgerSort['direction'])) return false;
  return true;
}

/** Loads saved views; malformed or foreign records degrade to []. */
export function loadViews(storage: StorageAdapter): LedgerView[] {
  try {
    const raw = storage.getItem(VIEWS_KEY);
    if (raw === null) return [];
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data.filter(isLedgerView);
  } catch {
    return [];
  }
}

/** Saves (insert or update) a view; invalid names and storage failures report cleanly. */
export function saveView(storage: StorageAdapter, view: LedgerView): StorageResult {
  if (validateViewName(view.name) === null) return { ok: false, reason: 'invalid' };
  if (!isLedgerView(view)) return { ok: false, reason: 'invalid' };
  return tryStorageWrite(() => {
    const views = loadViews(storage).filter((v) => v.id !== view.id);
    views.push(view);
    storage.setItem(VIEWS_KEY, JSON.stringify(views));
  });
}

export function deleteView(storage: StorageAdapter, id: string): StorageResult {
  return tryStorageWrite(() => {
    const views = loadViews(storage).filter((v) => v.id !== id);
    storage.setItem(VIEWS_KEY, JSON.stringify(views));
  });
}
