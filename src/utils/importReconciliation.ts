import type { Holding } from '../types/wealth';
import type { ImportPreview } from '../types/portfolioImport';

/**
 * Import reconciliation (Task 13): decide per incoming row whether it
 * updates an existing holding, is kept as an additional row, or is skipped.
 * Identity rules are conservative — blank or name-only references never
 * auto-merge; ambiguity blocks the apply instead of guessing.
 */

export interface ImportMatch {
  incomingId: string;
  existingIds: string[];
  confidence: 'exact-id' | 'strong-reference' | 'possible-name';
  /** True when the row duplicates another row in the same import. */
  withinFile: boolean;
}

export interface ReconciliationDecision {
  incomingId: string;
  action: 'update' | 'keep-both' | 'skip';
  targetId?: string;
}

export interface ReconcileResult {
  holdings: Holding[];
  added: number;
  updated: number;
  skipped: number;
}

type IdFactory = () => string;

/** A usable strong reference: a scheme code or an account/folio reference. */
function strongRefOf(h: Holding): string | null {
  if (h.schemeCode !== undefined && Number.isFinite(h.schemeCode)) return `scheme:${h.schemeCode}`;
  if (h.accountNumberMask && h.accountNumberMask.trim().length > 0) return `acct:${h.accountNumberMask.trim()}`;
  return null;
}

/**
 * Finds matches between existing holdings and incoming rows.
 * - exact-id: same holding ID (compatible Vestora JSON only — parsers mint
 *   fresh IDs, so an ID collision from a spreadsheet is meaningless).
 * - strong-reference: category + institution + (scheme code or account ref)
 *   all present and equal; a DIFFERENT account/folio reference on the same
 *   scheme stays separate (two folios are two holdings).
 * - possible-name: case-insensitive same name — a suggestion only.
 */
export function findImportMatches(
  existing: Holding[],
  incoming: Holding[],
  sourceFormat: ImportPreview['sourceFormat']
): ImportMatch[] {
  const seenIds = new Set<string>();
  const matches: ImportMatch[] = [];

  for (const row of incoming) {
    const withinFile = seenIds.has(row.id);
    seenIds.add(row.id);

    const existingIds: string[] = [];
    let confidence: ImportMatch['confidence'] | null = null;

    if (sourceFormat === 'json') {
      const byId = existing.find((e) => e.id === row.id);
      if (byId) {
        existingIds.push(byId.id);
        confidence = 'exact-id';
      }
    }

    if (confidence === null) {
      const rowRef = strongRefOf(row);
      const rowAcct = row.accountNumberMask?.trim() ?? '';
      const rowName = row.name.trim().toLowerCase();
      const rowCategory = row.category;
      const rowInstitution = row.institution.trim().toLowerCase();
      // A same-reference-different-account row (two folios of one scheme)
      // must NOT fall through to a name-only suggestion.
      const refClash = rowRef
        ? existing.some((e) => e.category === rowCategory && strongRefOf(e) === rowRef && (e.accountNumberMask?.trim() ?? '') !== rowAcct)
        : false;
      for (const e of existing) {
        if (e.category !== rowCategory) continue;
        const eRef = strongRefOf(e);
        const eAcct = e.accountNumberMask?.trim() ?? '';
        const sameName = rowName.length > 0 && e.name.trim().toLowerCase() === rowName;
        if (rowRef && eRef) {
          // Strong path: same reference AND same institution context. When both
          // rows carry account/folio references they must also agree — two
          // folios of the same scheme are two distinct holdings.
          const accountsCompatible = !rowAcct || !eAcct || rowAcct === eAcct;
          if (eRef === rowRef && e.institution.trim().toLowerCase() === rowInstitution && accountsCompatible) {
            existingIds.push(e.id);
            confidence = 'strong-reference';
          }
        } else if (sameName && confidence === null && rowName.length > 0 && !refClash) {
          existingIds.push(e.id);
          confidence = 'possible-name';
        }
      }
      // Name fallback when a strong reference exists on the row but none matched:
      // still allow possible-name so the visitor can decide (unless the reference
      // clashes with a different-folio row, which stays separate).
      if (confidence === null && rowRef && !refClash) {
        for (const e of existing) {
          if (e.category !== rowCategory) continue;
          if (e.name.trim().toLowerCase() === rowName && rowName.length > 0) {
            existingIds.push(e.id);
            confidence = 'possible-name';
          }
        }
      }
    }

    // Duplicate IDs within the import itself: the row duplicates another
    // incoming row regardless of any external match.
    if (confidence === null && withinFile) {
      confidence = 'possible-name';
      existingIds.push(row.id);
    }

    if (confidence !== null || withinFile) {
      matches.push({
        incomingId: row.id,
        existingIds,
        confidence: confidence ?? 'possible-name',
        withinFile,
      });
    }
  }

  return matches;
}

/**
 * Sensible defaults for the review panel: exact-id and strong-reference
 * preselect Update; possible-name preselects Keep both (never auto-merge).
 */
export function defaultDecisions(
  existing: Holding[],
  incoming: Holding[],
  sourceFormat: ImportPreview['sourceFormat']
): ReconciliationDecision[] {
  const matches = findImportMatches(existing, incoming, sourceFormat);
  return matches.map((m) => ({
    incomingId: m.incomingId,
    action: m.confidence === 'possible-name' ? ('keep-both' as const) : ('update' as const),
    targetId: m.confidence === 'possible-name' ? undefined : m.existingIds[0],
  }));
}

/**
 * Builds the committed holding for one decision:
 * - update: incoming values land on the EXISTING id; the existing user notes
 *   survive when the incoming row has none.
 * - keep-both: the incoming row joins the ledger with a fresh ID.
 */
export function makeReconciledHolding(
  incoming: Holding,
  existing: Holding | undefined,
  action: ReconciliationDecision['action'],
  idFactory: IdFactory
): Holding {
  if (action === 'update' && existing) {
    return {
      ...incoming,
      id: existing.id,
      notes: incoming.notes ?? existing.notes,
    };
  }
  // keep-both (or update with no surviving target): new ID
  return { ...incoming, id: idFactory() };
}

/**
 * Applies reconciliation decisions. Pure: returns new arrays. Throws on
 * ambiguity — matches without a decision, rows updating the same target,
 * or decisions pointing at nonexistent targets — so Apply is all-or-nothing.
 */
export function reconcileImport(
  existing: Holding[],
  incoming: Holding[],
  decisions: ReconciliationDecision[],
  idFactory: IdFactory = () => `h-merged-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
): ReconcileResult {
  const matches = findImportMatches(existing, incoming, 'json');
  const matchByIncoming = new Map(matches.map((m) => [m.incomingId, m]));
  const decisionByIncoming = new Map(decisions.map((d) => [d.incomingId, d]));

  // Every match needs an explicit decision.
  for (const m of matches) {
    if (!decisionByIncoming.has(m.incomingId)) {
      throw new Error(
        `A row ("${incoming.find((i) => i.id === m.incomingId)?.name ?? m.incomingId}") matches an existing holding but has no decision. Review all matches before applying.`
      );
    }
  }

  // Decisions must reference existing holdings for updates.
  const existingIds = new Set(existing.map((e) => e.id));
  for (const d of decisions) {
    if (d.action === 'update') {
      if (!d.targetId || !existingIds.has(d.targetId)) {
        throw new Error('An update decision points at a holding that does not exist.');
      }
    }
  }

  // One winner per target: two updates to the same existing holding conflict.
  const targetCounts = new Map<string, number>();
  for (const d of decisions) {
    if (d.action === 'update' && d.targetId) {
      targetCounts.set(d.targetId, (targetCounts.get(d.targetId) ?? 0) + 1);
    }
  }
  for (const [targetId, count] of targetCounts) {
    if (count > 1) {
      throw new Error(`Multiple rows are set to update the same holding (${targetId}). Keep only one update per holding.`);
    }
  }

  const holdings = [...existing];
  let added = 0;
  let updated = 0;
  let skipped = 0;

  for (const row of incoming) {
    const decision = decisionByIncoming.get(row.id);
    const match = matchByIncoming.get(row.id);

    if (decision?.action === 'skip') {
      skipped += 1;
      continue;
    }

    if (decision?.action === 'update' && decision.targetId) {
      const target = holdings.find((h) => h.id === decision.targetId);
      if (!target) throw new Error('Update target vanished during reconciliation.');
      const idx = holdings.findIndex((h) => h.id === decision.targetId);
      holdings[idx] = makeReconciledHolding(row, target, 'update', idFactory);
      updated += 1;
      continue;
    }

    // No match → plain add. A match with keep-both → add with a fresh ID.
    // (match && no decision cannot happen — guarded above.)
    if (match && !decision) {
      // Unreachable, kept for exhaustiveness.
      throw new Error('Unresolved match.');
    }
    holdings.push(makeReconciledHolding(row, undefined, 'keep-both', idFactory));
    added += 1;
  }

  return { holdings, added, updated, skipped };
}
