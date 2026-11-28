import type { PortfolioState, WorkspaceKind, WorkspaceState } from '../types/portfolioWorkspace';
import type { StorageAdapter, StorageResult } from './storageAdapter';
import { tryStorageWrite } from './storageAdapter';
import { DEMO_PROFILES } from '../data/mockData';
import { loadPersistedPortfolio, sampleHoldingsFor } from './portfolioStorage';
import { withDerivedMaturity } from './maturity';

/**
 * Workspace persistence (v2): separate sample and personal slots under
 * `vestora.workspace.v2`. The two slots never mix — sample edits cannot
 * touch personal data and vice versa.
 *
 * Migration: a browser with only the legacy v1 record
 * (`vestora.portfolio.v1`) migrates that record into the slot its `mode`
 * names. The v1 record stays on disk until a valid v2 write succeeds, so a
 * failed write never loses data. A corrupt v2 record with a valid v1 behind
 * it recovers from v1.
 */

export const WORKSPACE_KEY = 'vestora.workspace.v2';

function isValidPortfolio(v: unknown): v is PortfolioState {
  if (typeof v !== 'object' || v === null) return false;
  const rec = v as Record<string, unknown>;
  if (typeof rec.profileId !== 'string') return false;
  if (!Array.isArray(rec.holdings) || !Array.isArray(rec.prepayments)) return false;
  // Final-review fix: shallow Array.isArray let shape-valid corrupt records
  // load and crash the UI. Every holding must carry the core field types.
  for (const h of rec.holdings) {
    if (typeof h !== 'object' || h === null) return false;
    const hr = h as Record<string, unknown>;
    if (typeof hr.id !== 'string' || typeof hr.name !== 'string' || typeof hr.category !== 'string') {
      return false;
    }
    if (typeof hr.investedAmount !== 'number' || typeof hr.currentValue !== 'number') {
      return false;
    }
    if (typeof hr.purchaseDate !== 'string') return false;
  }
  for (const p of rec.prepayments) {
    if (typeof p !== 'object' || p === null) return false;
    const pr = p as Record<string, unknown>;
    if (typeof pr.id !== 'string' || typeof pr.amountInBase !== 'number') return false;
  }
  return true;
}

function parseWorkspace(raw: string | null): WorkspaceState | null {
  if (raw === null) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null) return null;
  const rec = data as Record<string, unknown>;
  if (rec.version !== 2) return null;
  if (rec.active !== 'sample' && rec.active !== 'personal') return null;
  if (!isValidPortfolio(rec.personal) && rec.personal !== null) return null;
  if (!isValidPortfolio(rec.sample) && rec.sample !== null) return null;
  // Final-review fix: recompute maturity countdowns on load so a v2 workspace
  // reopened days later reflects the calendar, not the save date (same rule
  // as the v1 path).
  const rederive = (slot: PortfolioState | null): PortfolioState | null =>
    slot ? { ...slot, holdings: slot.holdings.map(withDerivedMaturity) } : null;
  return {
    version: 2,
    active: rec.active,
    personal: rederive(rec.personal as PortfolioState | null),
    sample: rederive(rec.sample as PortfolioState | null),
  };
}

/**
 * Loads the workspace. Priority: valid v2 → legacy v1 migration → null.
 * Returns null (never a fabricated empty portfolio) when nothing usable is
 * stored — first visit keeps its welcome flow.
 */
export function loadWorkspace(storage: StorageAdapter): WorkspaceState | null {
  try {
    const parsed = parseWorkspace(storage.getItem(WORKSPACE_KEY));
    if (parsed) return parsed;
  } catch {
    // fall through to legacy migration
  }

  const legacy = loadPersistedPortfolio();
  if (!legacy) return null;
  const migrated: PortfolioState = {
    profileId: legacy.profileId,
    holdings: legacy.holdings,
    prepayments: legacy.prepayments ?? [],
  };
  return legacy.mode === 'personal'
    ? { version: 2, active: 'personal', personal: migrated, sample: null }
    : { version: 2, active: 'sample', personal: null, sample: migrated };
}

/** Persists the workspace; reports rather than throws on failure. */
export function saveWorkspace(storage: StorageAdapter, state: WorkspaceState): StorageResult {
  return tryStorageWrite(() => {
    storage.setItem(WORKSPACE_KEY, JSON.stringify(state));
  });
}

/** Returns the state with the other slot active; data untouched. */
export function switchWorkspace(state: WorkspaceState, target: WorkspaceKind): WorkspaceState {
  return { ...state, active: target };
}

/**
 * Applies an update to the ACTIVE slot only; the other slot's data is
 * preserved untouched. The update function must be pure (returns a new
 * PortfolioState).
 */
export function updateActivePortfolio(
  state: WorkspaceState,
  update: (p: PortfolioState) => PortfolioState
): WorkspaceState {
  if (state.active === 'personal') {
    return { ...state, personal: update(state.personal ?? { profileId: 'custom', holdings: [], prepayments: [] }) };
  }
  return { ...state, sample: update(state.sample ?? emptySample()) };
}

/** Fresh sample slot from the built-in demo profile. */
function emptySample(): PortfolioState {
  const profile = DEMO_PROFILES[0];
  return {
    profileId: profile.id,
    holdings: sampleHoldingsFor(profile),
    prepayments: [],
  };
}

/**
 * Demo's saved-portfolio read path: the personal slot only, null when absent
 * (the demo then offers sample/saved choices as today). Read-only — the demo
 * never writes either slot.
 */
export function loadPersonalPortfolio(storage: StorageAdapter): PortfolioState | null {
  const ws = loadWorkspace(storage);
  return ws?.personal ?? null;
}
