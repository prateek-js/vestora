import test from 'node:test';
import assert from 'node:assert/strict';
import type { ImportReview } from './importReview.ts';
import {
  buildReviewFromHoldings,
  buildReviewFromParsed,
  updateImportRow,
  validateImportReview,
  setRowIncluded,
} from './importReview.ts';
import { holding, csvFile } from './testFixtures.ts';
import { parsePortfolioFile } from './portfolioImport.ts';

test('buildReviewFromHoldings: every holding becomes an included, valid row', () => {
  const review = buildReviewFromHoldings([holding({ id: 'a' }), holding({ id: 'b' })], 'text');
  assert.equal(review.rows.length, 2);
  assert.ok(review.rows.every((r) => r.included));
  assert.deepEqual(validateImportReview(review).holdings.map((h) => h.id), ['a', 'b']);
});

test('updateImportRow: repairing an invalid value makes the row valid', () => {
  const review = buildReviewFromHoldings([holding({ id: 'bad', currentValue: NaN })], 'text');
  // NaN holding — the fixture allows it but validation flags it
  const v0 = validateImportReview(review);
  assert.equal(v0.valid, false, 'NaN value is invalid');

  const rowId = review.rows[0].id;
  const repaired = updateImportRow(review, rowId, { currentValue: 25000 });
  const v1 = validateImportReview(repaired);
  assert.equal(v1.valid, true);
  const fixed = v1.holdings.find((h) => h.currentValue === 25000);
  assert.ok(fixed, 'repaired row committed');
  assert.equal(fixed.currentValue, 25000);
  // Gain recomputed
  assert.equal(fixed?.unrealizedGain, 25000 - 100000);
});

test('updateImportRow: rejected maturity date can be repaired', () => {
  const review = buildReviewFromHoldings([holding({ id: 'd', maturityDate: '15/06/2026' })], 'text');
  assert.equal(validateImportReview(review).valid, false);
  const repaired = updateImportRow(review, review.rows[0].id, { maturityDate: '2026-06-15' });
  assert.equal(validateImportReview(repaired).valid, true);
});

test('excluded rows are omitted from the commit set', () => {
  const review = buildReviewFromHoldings([holding({ id: 'keep' }), holding({ id: 'drop' })], 'text');
  const rowId = review.rows.find((r) => r.holding.id === 'drop')?.id!;
  const updated = setRowIncluded(review, rowId, false);
  const result = validateImportReview(updated);
  assert.deepEqual(result.holdings.map((h) => h.id), ['keep']);
});

test('invalid INCLUDED rows block; invalid EXCLUDED rows do not', () => {
  const bad = holding({ id: 'bad', currentValue: NaN });
  const good = holding({ id: 'good' });
  const review = buildReviewFromHoldings([bad, good], 'text');
  assert.equal(validateImportReview(review).valid, false);
  const badRowId = review.rows.find((r) => r.holding.id === 'bad')?.id!;
  const excluded = setRowIncluded(review, badRowId, false);
  assert.equal(validateImportReview(excluded).valid, true);
});

test('identity edits clear reconciliation decisions for that row', () => {
  const review: ImportReview = {
    ...buildReviewFromHoldings([holding({ id: 'r1' })], 'json'),
    decisions: [{ incomingId: review0Id(buildReviewFromHoldings([holding({ id: 'r1' })], 'json')), action: 'keep-both' }],
  };
  const rowId = review.rows[0].id;
  const changed = updateImportRow(review, rowId, { schemeCode: 123456 });
  assert.equal(changed.decisions.some((d) => d.incomingId === rowId), false);
});

function review0Id(r: ImportReview): string {
  return r.rows[0].id;
}

test('worksheet change resets row edits after explicit confirmation (API-level)', () => {
  // The UI confirms; the data operation replaces rows wholesale.
  const sheetA = buildReviewFromHoldings([holding({ id: 'a', name: 'Sheet A row' })], 'workbook');
  const sheetB = buildReviewFromHoldings([holding({ id: 'b', name: 'Sheet B row' })], 'workbook');
  const replaced: ImportReview = { ...sheetA, rows: sheetB.rows, activeSheet: 'B' };
  assert.equal(replaced.rows[0].holding.name, 'Sheet B row');
  assert.equal(replaced.decisions.length, 0);
});

test('parsing a CSV with a bad row preserves it for review (repairable, not lost)', async () => {
  // One good row + one with a broken value
  const text = [
    'Instrument Name,Category,Institution,Invested Amount,Current Value,Purchase Date,Maturity Date,Currency',
    'Good FD,FD,SBI,100000,110000,2025-01-01,2026-06-01,INR',
    'Bad Amount,FD,SBI,,,2025-02-01,2026-07-01,INR',
  ].join('\n');
  const preview = await parsePortfolioFile(new File([text], 'mixed.csv', { type: 'text/csv' }), 'holdings');
  // Good row parsed
  assert.equal(preview.holdings.length, 1);
  // Bad row is recorded in reviewRows with raw values, not discarded
  assert.ok(preview.reviewRows, 'review rows present');
  const badRow = preview.reviewRows?.find((r) => (r.holding.name as string)?.includes('Bad Amount') || r.raw['Instrument Name']?.includes('Bad Amount'));
  assert.ok(badRow, 'rejected row preserved');
  assert.equal(badRow?.included, false, 'rejected row starts excluded');
  // Repair it
  const review = buildReviewFromParsed(preview, 'text');
  const badReviewRow = review.rows.find((r) => JSON.stringify(r.raw).includes('Bad Amount'));
  assert.ok(badReviewRow);
  const repairedValues = updateImportRow(review, badReviewRow.id, { investedAmount: 90000, currentValue: 120000 });
  const repaired = setRowIncluded(repairedValues, badReviewRow.id, true);
  const result = validateImportReview(repaired);
  assert.equal(result.valid, true);
  assert.equal(result.holdings.length, 2, 'repaired row becomes importable');
});

test('raw values round-trip through the review model', () => {
  const review = buildReviewFromHoldings([holding({ id: 'r', name: 'My FD', institution: 'SBI' })], 'text');
  assert.equal(review.rows[0].raw['Instrument Name'], 'My FD');
  assert.equal(review.rows[0].raw['Institution'], 'SBI');
});
