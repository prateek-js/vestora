import type { WorkspaceKind } from '../types/portfolioWorkspace';
import type { PortfolioState } from '../types/portfolioWorkspace';
import type { StorageAdapter, StorageResult } from './storageAdapter';
import { tryStorageWrite } from './storageAdapter';

/**
 * Local draft recovery (Task 16): unfinished form and import-review work
 * survives reload. Browser-local convenience — never a backup, never a raw
 * file store. Records normalize payloads (no File objects, no workbook
 * buffers); a 1 MiB total budget refuses oversized saves rather than
 * silently evicting valid drafts; records expire after 7 days.
 */

export const DRAFTS_KEY = 'vestora.drafts.v1';
export const DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const DRAFTS_BUDGET_BYTES = 1024 * 1024;

export type DraftFlow = 'holding-add' | 'holding-edit' | 'manual-batch' | 'import-review';

export interface DraftRecord {
  version: 1;
  id: string;
  workspace: WorkspaceKind;
  flow: DraftFlow;
  updatedAt: string;
  expiresAt: string;
  /** Portfolio fingerprint when the draft was created. */
  baselineFingerprint: string;
  /** Edit target for holding-edit drafts. */
  holdingId?: string;
  payload: Record<string, unknown>;
}

/** Flow-specific payload validation — no blind casting to Holding. */
export function validateDraftPayload(flow: DraftFlow, payload: unknown): boolean {
  if (typeof payload !== 'object' || payload === null) return false;
  const rec = payload as Record<string, unknown>;
  switch (flow) {
    case 'holding-add':
      return typeof rec.name === 'string';
    case 'holding-edit':
      return typeof rec.holdingId === 'string' && typeof rec.patch === 'object' && rec.patch !== null;
    case 'manual-batch':
      return Array.isArray(rec.rows);
    case 'import-review':
      return Array.isArray(rec.rows) && (rec.activeSheet === undefined || typeof rec.activeSheet === 'string');
    default:
      return false;
  }
}

function isDraftRecord(v: unknown): v is DraftRecord {
  if (typeof v !== 'object' || v === null) return false;
  const rec = v as Record<string, unknown>;
  if (rec.version !== 1) return false;
  if (typeof rec.id !== 'string' || rec.id.length === 0) return false;
  if (rec.workspace !== 'personal' && rec.workspace !== 'sample') return false;
  const flow = rec.flow;
  if (flow !== 'holding-add' && flow !== 'holding-edit' && flow !== 'manual-batch' && flow !== 'import-review') return false;
  if (typeof rec.updatedAt !== 'string' || typeof rec.expiresAt !== 'string') return false;
  if (typeof rec.baselineFingerprint !== 'string') return false;
  if (!validateDraftPayload(flow, rec.payload)) return false;
  return true;
}

function utf8Bytes(s: string): number {
  return new TextEncoder().encode(s).length;
}

/** Persists one draft (replacing by id+workspace+flow); refuses over-budget. */
export function saveDraft(
  storage: StorageAdapter,
  draft: DraftRecord,
  now: Date = new Date()
): StorageResult {
  const record: DraftRecord = {
    ...draft,
    version: 1,
    updatedAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + DRAFT_TTL_MS).toISOString(),
  };
  if (!isDraftRecord(record)) return { ok: false, reason: 'invalid' };

  const others = loadAllDrafts(storage).filter(
    (d) => !(d.workspace === record.workspace && d.flow === record.flow && d.holdingId === record.holdingId)
  );
  const candidate = [...others, record];
  if (utf8Bytes(JSON.stringify(candidate)) > DRAFTS_BUDGET_BYTES) {
    // Never evict valid drafts silently — refuse and let the UI warn.
    return { ok: false, reason: 'quota' };
  }
  return tryStorageWrite(() => {
    storage.setItem(DRAFTS_KEY, JSON.stringify(candidate));
  });
}

function loadAllDrafts(storage: StorageAdapter): DraftRecord[] {
  try {
    const raw = storage.getItem(DRAFTS_KEY);
    if (raw === null) return [];
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data.filter(isDraftRecord);
  } catch {
    return [];
  }
}

/** Loads non-expired drafts for one workspace. */
export function loadDrafts(storage: StorageAdapter, workspace: WorkspaceKind, now: Date): DraftRecord[] {
  return loadAllDrafts(storage).filter((d) => d.workspace === workspace && Date.parse(d.expiresAt) > now.getTime());
}

/** Removes one draft by id. */
export function discardDraft(storage: StorageAdapter, id: string): StorageResult {
  return tryStorageWrite(() => {
    const rest = loadAllDrafts(storage).filter((d) => d.id !== id);
    storage.setItem(DRAFTS_KEY, JSON.stringify(rest));
  });
}

/** Removes every draft for one workspace (e.g. after a full commit). */
export function clearDraftsFor(storage: StorageAdapter, workspace: WorkspaceKind, flow: DraftFlow): StorageResult {
  return tryStorageWrite(() => {
    const rest = loadAllDrafts(storage).filter((d) => !(d.workspace === workspace && d.flow === flow));
    storage.setItem(DRAFTS_KEY, JSON.stringify(rest));
  });
}

export type DraftConflict = 'none' | 'portfolio-changed' | 'holding-missing';

/** Detects whether a draft can resume cleanly against the current portfolio. */
export function draftConflict(draft: DraftRecord, portfolio: PortfolioState): DraftConflict {
  // Importing the fingerprint helper lazily would break the pure module; use
  // a local canonicalization identical to onboardingState.portfolioFingerprint.
  const holdingPart = portfolio.holdings
    .map((h) => [h.id, h.name, h.category, h.investedAmount, h.currentValue, h.maturityDate ?? '', h.purchaseDate].join('|'))
    .sort()
    .join(';');
  const prepayPart = portfolio.prepayments
    .map((p) => [p.id, p.date, p.amountInBase, p.interestSaved, p.monthsSaved].join('|'))
    .sort()
    .join(';');
  const fp = `${portfolio.holdings.length}#${holdingPart}#${portfolio.prepayments.length}#${prepayPart}`;

  if (draft.baselineFingerprint !== fp) return 'portfolio-changed';
  if (draft.flow === 'holding-edit' && draft.holdingId) {
    const target = portfolio.holdings.find((h) => h.id === draft.holdingId);
    if (!target) return 'holding-missing';
  }
  return 'none';
}
