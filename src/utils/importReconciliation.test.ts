import test from 'node:test';
import assert from 'node:assert/strict';
import type { Holding } from '../types/wealth.ts';
import type { ReconciliationDecision } from './importReconciliation.ts';
import { findImportMatches, reconcileImport, makeReconciledHolding, defaultDecisions } from './importReconciliation.ts';
import { holding } from './testFixtures.ts';

let idCounter = 0;
const nextId = () => `gen-${++idCounter}`;

test('findImportMatches: exact ID match for compatible Vestora JSON', () => {
  const existing = holding({ id: 'h-1' });
  const incoming = holding({ id: 'h-1', currentValue: 200000 });
  const matches = findImportMatches([existing], [incoming], 'json');
  assert.deepEqual(matches[0], { incomingId: 'h-1', existingIds: ['h-1'], confidence: 'exact-id', withinFile: false });
});

test('findImportMatches: strong reference = category + institution + scheme/account', () => {
  const existing = holding({ id: 'e1', category: 'MUTUAL_FUND', institution: 'PPFAS', schemeCode: 120716 });
  const incoming = holding({ id: 'i1', category: 'MUTUAL_FUND', institution: 'PPFAS', schemeCode: 120716 });
  const matches = findImportMatches([existing], [incoming], 'workbook');
  assert.equal(matches[0].confidence, 'strong-reference');
  assert.deepEqual(matches[0].existingIds, ['e1']);
});

test('findImportMatches: same scheme different folio stays separate', () => {
  const folio1 = holding({ id: 'f1', category: 'MUTUAL_FUND', institution: 'PPFAS', schemeCode: 120716, accountNumberMask: '123' });
  const folio2 = holding({ id: 'f2', category: 'MUTUAL_FUND', institution: 'PPFAS', schemeCode: 120716, accountNumberMask: '456' });
  const matches = findImportMatches([folio1], [folio2], 'workbook');
  // Both have category+institution+scheme, but the account references differ → no match
  assert.equal(matches.length, 0);
});

test('findImportMatches: blank references never produce a strong match (name may suggest)', () => {
  const existing = holding({ id: 'e1', category: 'MUTUAL_FUND', institution: '', schemeCode: undefined });
  const incoming = holding({ id: 'i1', category: 'MUTUAL_FUND', institution: '', schemeCode: undefined });
  const matches = findImportMatches([existing], [incoming], 'workbook');
  // No strong identity either side — at most a possible-name suggestion.
  assert.ok(matches.every((m) => m.confidence !== 'strong-reference'));
});

test('findImportMatches: name-only is a possible-name suggestion, never auto-merged', () => {
  const existing = holding({ id: 'e1', name: 'Parag Parikh Flexi Cap' });
  const incoming = holding({ id: 'i1', name: 'parag parikh flexi cap' });
  const matches = findImportMatches([existing], [incoming], 'workbook');
  assert.equal(matches[0].confidence, 'possible-name');
});

test('findImportMatches: incoming duplicates within the same file are flagged', () => {
  const a = holding({ id: 'dup', name: 'Same Name FD', institution: 'SBI', category: 'FIXED_DEPOSIT' });
  const b = holding({ id: 'dup', name: 'Same Name FD', institution: 'SBI', category: 'FIXED_DEPOSIT' });
  const matches = findImportMatches([], [a, b], 'workbook');
  const dupMatches = matches.filter((m) => m.withinFile);
  assert.equal(dupMatches.length, 1);
  assert.deepEqual(dupMatches[0].existingIds, ['dup']);
});

test('reconcileImport: update keeps the existing ID and user notes when incoming notes absent', () => {
  const existing = holding({ id: 'e1', notes: 'My note', currentValue: 100000 });
  const incoming = holding({ id: 'i1', notes: undefined, currentValue: 250000 });
  const decisions: ReconciliationDecision[] = [{ incomingId: 'i1', action: 'update', targetId: 'e1' }];
  const result = reconcileImport([existing], [incoming], decisions, nextId);
  assert.equal(result.holdings.length, 1);
  assert.equal(result.holdings[0].id, 'e1');
  assert.equal(result.holdings[0].notes, 'My note');
  assert.equal(result.holdings[0].currentValue, 250000);
  assert.equal(result.updated, 1);
});

test('reconcileImport: keep-both generates collision-free IDs; skip omits the row', () => {
  const existing = holding({ id: 'e1' });
  const incoming = holding({ id: 'i1', name: 'Incoming' });
  const decisions: ReconciliationDecision[] = [
    { incomingId: 'i1', action: 'keep-both' },
    { incomingId: 'skip-me-placeholder', action: 'skip' },
  ];
  const incoming2 = holding({ id: 'i2', name: 'Skipped one' });
  const result = reconcileImport([existing], [incoming, incoming2], [...decisions.slice(0, 1), { incomingId: 'i2', action: 'skip' }], nextId);
  assert.equal(result.holdings.length, 2);
  assert.equal(result.holdings.find((h) => h.id === 'e1')?.id, 'e1');
  const added = result.holdings.find((h) => h.name === 'Incoming');
  assert.match(added?.id ?? '', /^gen-\d+$/, 'injectable ID used');
  assert.equal(result.added, 1);
  assert.equal(result.skipped, 1);
});

test('reconcileImport: no decisions for a match blocks with an error (no last-row-wins)', () => {
  const existing = holding({ id: 'e1', name: 'Same', institution: 'SBI', category: 'FIXED_DEPOSIT' });
  const ambiguous = [
    holding({ id: 'i1', name: 'Same', institution: 'SBI', category: 'FIXED_DEPOSIT' }),
    holding({ id: 'i2', name: 'Same', institution: 'SBI', category: 'FIXED_DEPOSIT' }),
  ];
  // Both match e1 by name; no decisions provided
  assert.throws(() => reconcileImport([existing], ambiguous, [], nextId));
});

test('reconcileImport: multiple rows targeting the same existing holding is a blocking conflict', () => {
  const existing = holding({ id: 'e1' });
  const i1 = holding({ id: 'i1' });
  const i2 = holding({ id: 'i2' });
  const decisions: ReconciliationDecision[] = [
    { incomingId: 'i1', action: 'update', targetId: 'e1' },
    { incomingId: 'i2', action: 'update', targetId: 'e1' },
  ];
  assert.throws(() => reconcileImport([existing], [i1, i2], decisions, nextId));
});

test('reconcileImport: inputs are never mutated', () => {
  const existing = holding({ id: 'e1', currentValue: 100000 });
  const incoming = holding({ id: 'i1', currentValue: 250000 });
  const decisions: ReconciliationDecision[] = [{ incomingId: 'i1', action: 'update', targetId: 'e1' }];
  const before = structuredClone(existing);
  reconcileImport([existing], [incoming], decisions, nextId);
  assert.deepEqual(existing, before);
});

test('defaultDecisions: exact-id and strong-reference default to update; possible-name to keep-both', () => {
  const existing = holding({ id: 'e1', name: 'A' });
  const exact = holding({ id: 'e1', name: 'A' });
  const strong = holding({ id: 's1', name: 'B', category: 'MUTUAL_FUND', institution: 'PPFAS', schemeCode: 99 });
  const existingStrong = holding({ id: 'e2', name: 'B', category: 'MUTUAL_FUND', institution: 'PPFAS', schemeCode: 99 });
  const possible = holding({ id: 'p1', name: 'a' });
  const decisions = defaultDecisions([existing, existingStrong], [exact, strong, possible], 'json');
  assert.equal(decisions.find((d) => d.incomingId === 'e1')?.action, 'update');
  assert.equal(decisions.find((d) => d.incomingId === 's1')?.action, 'update');
  assert.equal(decisions.find((d) => d.incomingId === 'p1')?.action, 'keep-both');
});

test('makeReconciledHolding preserves existing identity on update and re-IDs on keep-both', () => {
  const existing = holding({ id: 'e1', notes: 'keep me' });
  const incoming = holding({ id: 'i1', notes: undefined });
  const updated = makeReconciledHolding(incoming, existing, 'update', nextId);
  assert.equal(updated.id, 'e1');
  assert.equal(updated.notes, 'keep me');
  const added = makeReconciledHolding(incoming, undefined, 'keep-both', nextId);
  assert.match(added.id, /^gen-\d+$/, 'injectable ID used');
});
