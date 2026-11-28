import test from 'node:test';
import assert from 'node:assert/strict';
import type { PortfolioHistory, HistoryEntry } from './portfolioHistory.ts';
import { EMPTY_HISTORY, recordHistory, undoHistory, redoHistory, historyOverBudget, portfolioHistoryFromUnknown } from './portfolioHistory.ts';
import type { WorkspaceState } from '../types/portfolioWorkspace.ts';
import { holding, portfolio, prepayment } from './testFixtures.ts';

function ws(holdingsCount = 1): WorkspaceState {
  return {
    version: 2,
    active: 'personal',
    personal: {
      profileId: 'custom',
      holdings: Array.from({ length: holdingsCount }, (_, i) => holding({ id: `h${i}` })),
      prepayments: [prepayment()],
    },
    sample: null,
  };
}

test('recordHistory pushes an immutable deep-copied snapshot', () => {
  const previous = ws();
  const recorded = recordHistory(EMPTY_HISTORY, previous, 'Import', '2026-11-28T12:00:00Z');
  assert.equal(recorded.past.length, 1);
  assert.deepEqual(recorded.past[0].snapshot, previous);
  assert.notEqual(recorded.past[0].snapshot, previous, 'snapshot is a copy');
  // Mutating the original afterwards does not affect history
  previous.personal!.holdings[0].currentValue = 1;
  assert.equal(recorded.past[0].snapshot.personal?.holdings[0].currentValue, 105000);
});

test('undo restores the complete workspace including prepayments; redo returns forward', () => {
  const previous = ws();
  const next: WorkspaceState = {
    ...previous,
    personal: { profileId: 'custom', holdings: [], prepayments: [] },
  };
  const recorded = recordHistory(EMPTY_HISTORY, previous, 'Import', '2026-11-28T12:00:00Z');
  const undone = undoHistory(recorded, next);
  assert.deepEqual(undone.workspace.personal?.prepayments, previous.personal?.prepayments);
  assert.deepEqual(undone.workspace.personal?.holdings, previous.personal?.holdings);
  const redone = redoHistory(undone.history, undone.workspace);
  assert.deepEqual(redone.workspace, next);
});

test('a new command after undo clears the redo stack', () => {
  const a = ws();
  const b: WorkspaceState = { ...a, personal: { ...a.personal!, holdings: [] } };
  const h1 = recordHistory(EMPTY_HISTORY, a, 'First', 'T1');
  const undone = undoHistory(h1, b);
  const h2 = recordHistory(undone.history, undone.workspace, 'Second', 'T2');
  assert.equal(h2.future.length, 0, 'redo invalidated');
});

test('history caps at 20 entries, evicting the oldest', () => {
  let history = EMPTY_HISTORY;
  for (let i = 0; i < 25; i++) {
    history = recordHistory(history, ws(1), `Step ${i}`, `T${i}`);
  }
  assert.equal(history.past.length, 20);
  assert.equal(history.past[0].label, 'Step 24', 'most recent first');
  assert.equal(history.past[19].label, 'Step 5', 'oldest evicted');
});

test('oversize snapshots are refused alone; over-budget histories evict oldest', () => {
  // A snapshot that alone exceeds the budget is refused outright.
  const huge = ws(1);
  huge.personal!.holdings[0].notes = 'x'.repeat(3 * 1024 * 1024);
  const result = recordHistory(EMPTY_HISTORY, huge, 'Huge', 'T');
  assert.equal(result.past.length, 0, 'oversize entry refused');
  assert.equal(historyOverBudget(result), false);

  // Final-review fix: a growing history evicts the OLDEST entries to fit,
  // never wipes everything.
  let history = EMPTY_HISTORY;
  for (let i = 0; i < 5; i++) {
    const state = ws(1);
    state.personal!.holdings[0].notes = 'y'.repeat(600 * 1024); // ~600 KiB each
    history = recordHistory(history, state, `Step ${i}`, `T${i}`);
  }
  assert.ok(history.past.length > 0, 'some entries retained');
  assert.ok(history.past.length < 5, 'oldest entries evicted to fit');
  assert.equal(history.past[0].label, 'Step 4', 'newest retained first');
  assert.equal(historyOverBudget(history), false, 'evicted history fits the budget');
});

test('serialization round-trips; corrupt records degrade to empty', () => {
  const history = recordHistory(EMPTY_HISTORY, ws(), 'Import', '2026-11-28T12:00:00Z');
  const json = JSON.stringify(history);
  const parsed = JSON.parse(json) as PortfolioHistory;
  assert.equal(parsed.past.length, 1);
  // Corrupt: version mismatch
  assert.deepEqual(
    portfolioHistoryFromUnknown({ version: 99, past: [], future: [] }),
    EMPTY_HISTORY
  );
  assert.deepEqual(portfolioHistoryFromUnknown('garbage'), EMPTY_HISTORY);
});

test('entry labels keep fixed action names, never financial details', () => {
  const history = recordHistory(EMPTY_HISTORY, ws(), 'Rebalance', 'T');
  const label = history.past[0].label;
  assert.ok(!/\d{3,}/.test(label), 'no large numbers (amounts) in labels');
});

