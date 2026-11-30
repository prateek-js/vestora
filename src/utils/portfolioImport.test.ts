import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyImport,
  parsePortfolioFile,
  parsePortfolioJson,
  parsePortfolioText,
} from './portfolioImport.ts';
import { validateHolding } from './holdingValidation.ts';
import { csvFile, holding, jsonExportFile, portfolio, prepayment } from './testFixtures.ts';

test('parse-versus-commit: parsing never mutates the current portfolio', async () => {
  const current = portfolio();
  const before = structuredClone(current);
  const preview = await parsePortfolioFile(csvFile([holding({ id: 'incoming' })]), 'holdings');
  assert.deepEqual(current, before);
  assert.equal(preview.holdings.length, 1);
  assert.equal(applyImport(current, preview, 'replace').holdings.length, 1);
  assert.deepEqual(current, before);
});

test('applyImport replace resets prepayments for holdings imports but restores them from JSON', async () => {
  const current = portfolio();
  const csvPreview = await parsePortfolioFile(csvFile([holding({ id: 'incoming' })]), 'holdings');
  const replaced = applyImport(current, csvPreview, 'replace');
  assert.equal(replaced.prepayments.length, 0);

  const jsonPreview = await parsePortfolioFile(
    jsonExportFile([holding({ id: 'incoming' })], [prepayment({ id: 'prepay-2' })]),
    'restore'
  );
  const restored = applyImport(current, jsonPreview, 'replace');
  assert.deepEqual(restored.prepayments, [prepayment({ id: 'prepay-2' })]);
});

test('applyImport append retains existing prepayments and never appends backup ones', async () => {
  const current = portfolio();
  const jsonPreview = await parsePortfolioFile(
    jsonExportFile([holding({ id: 'incoming' })], [prepayment({ id: 'prepay-2' })]),
    'restore'
  );
  const appended = applyImport(current, jsonPreview, 'append');
  assert.deepEqual(appended.prepayments, current.prepayments);
  assert.equal(appended.holdings.length, 2);
});

test('validateHolding rejects non-finite and structurally broken values', () => {
  assert.equal(validateHolding({ ...holding(), currentValue: Infinity }).valid, false);
  assert.equal(validateHolding({ ...holding(), investedAmount: NaN }).valid, false);
  assert.equal(validateHolding({ ...holding(), category: 'CRYPTO' }).valid, false);
  assert.equal(validateHolding({ ...holding(), maturityDate: '15/06/2026' }).valid, false);
  assert.equal(validateHolding({ ...holding(), currency: 'USD' }).valid, false);
  assert.equal(validateHolding({ ...holding(), taxTag: 'UNKNOWN' }).valid, false);
  assert.equal(validateHolding('not a holding').valid, false);
  assert.equal(validateHolding(holding()).valid, true);
});

test('duplicate IDs in an import are made collision-free on commit', async () => {
  const current = portfolio();
  const dupA = holding({ id: 'dup', name: 'First Dup' });
  const dupB = holding({ id: 'dup', name: 'Second Dup' });
  const preview = await parsePortfolioFile(csvFile([dupA, dupB]), 'holdings');
  const applied = applyImport(current, preview, 'replace');
  const ids = applied.holdings.map((h) => h.id);
  assert.equal(new Set(ids).size, ids.length, 'all committed IDs unique');
  // Account references (institution) untouched by re-ID.
  const first = applied.holdings.find((h) => h.name === 'First Dup');
  assert.equal(first?.institution, 'Test Bank');
});

test('version-2 JSON with prepayments restores them exactly; version-1 without still restores', async () => {
  const v2Preview = await parsePortfolioFile(
    jsonExportFile([holding({ id: 'incoming' })], [prepayment({ id: 'prepay-v2', interestSaved: 1234 })]),
    'restore'
  );
  assert.deepEqual(v2Preview.prepayments, [prepayment({ id: 'prepay-v2', interestSaved: 1234 })]);

  const v1File = new File(
    [JSON.stringify({ app: 'vestora', version: 1, exportedAt: '2026-11-01T00:00:00.000Z', profileId: 'custom', holdings: [holding({ id: 'incoming' })] })],
    'v1.json',
    { type: 'application/json' }
  );
  const v1Preview = await parsePortfolioFile(v1File, 'restore');
  assert.equal(v1Preview.holdings.length, 1);
  assert.equal(v1Preview.prepayments, undefined);
});

test('unknown future JSON version is rejected with an actionable error', async () => {
  const futureFile = new File(
    [JSON.stringify({ app: 'vestora', version: 99, exportedAt: '2026-11-01T00:00:00.000Z', profileId: 'custom', holdings: [holding()] })],
    'future.json',
    { type: 'application/json' }
  );
  await assert.rejects(
    () => parsePortfolioFile(futureFile, 'restore'),
    /newer version of Vestora/
  );
});

test('text CSV parses through parsePortfolioText', () => {
  const rows = [holding({ id: 'incoming' })];
  const text =
    'Instrument Name,Category,Institution,Invested Amount,Current Value,Interest Rate %,Purchase Date,Maturity Date,Currency\n' +
    `${rows[0].name},${rows[0].category},${rows[0].institution},${rows[0].investedAmount},${rows[0].currentValue},${rows[0].interestRatePct},${rows[0].purchaseDate},,INR`;
  const parsed = parsePortfolioText(text);
  assert.equal(parsed.holdings.length, 1);
  assert.equal(parsed.sourceFormat, 'text');
});

test('invalid or foreign JSON throws actionable errors', () => {
  assert.throws(() => parsePortfolioJson('{not json'), /Not a valid JSON file/);
  assert.throws(() => parsePortfolioJson('{"app":"other","holdings":[]}'), /not exported by Vestora/);
});

test('parsePortfolioJson carries backup goals into the preview', () => {
  const goals = { version: 1 as const, goals: [{ id: 'g-1', name: 'House', targetAmount: 100, targetDate: '2034-01-01', risk: 'MEDIUM' as const, createdAt: 't' }], allocations: { 'h-1': [{ goalId: 'g-1', pct: 100 }] } };
  const exportData = {
    app: 'vestora' as const,
    version: 2 as const,
    exportedAt: '2026-11-30T12:00:00.000Z',
    profileId: 'p',
    holdings: [holding()],
    goals,
  };
  const preview = parsePortfolioJson(JSON.stringify(exportData));
  assert.ok(preview.goals);
  assert.deepEqual(preview.goals.goals, goals.goals);
  // A backup without goals leaves the field undefined.
  const plain = parsePortfolioJson(JSON.stringify({ ...exportData, goals: undefined }));
  assert.equal(plain.goals, undefined);
});

test('Task 6: equivalent files parse identically regardless of entry point', async () => {
  const file = csvFile([holding({ id: 'incoming' })]);
  const fromWelcome = await parsePortfolioFile(file, 'holdings');
  const fromChat = await parsePortfolioFile(file, 'holdings');
  const fromToolbar = await parsePortfolioFile(file, 'holdings');
  // Parser assigns fresh IDs per run; compare everything else.
  const stripIds = (p: typeof fromWelcome) => ({
    ...p,
    holdings: p.holdings.map((h) => ({ ...h, id: '' })),
    reviewRows: undefined,
  });
  assert.deepEqual(stripIds(fromChat), stripIds(fromWelcome));
  assert.deepEqual(stripIds(fromToolbar), stripIds(fromWelcome));
});

test('Task 6: unsupported file types explain the format requirement', async () => {
  const pdf = new File([new Uint8Array([37, 80, 68, 70])], 'statement.pdf', { type: 'application/pdf' });
  await assert.rejects(
    () => parsePortfolioFile(pdf, 'holdings'),
    /Excel|CSV|not supported/i
  );
});

test('Task 6: parsePortfolioFile ignores intent for parsing (commit decides semantics)', async () => {
  const file = csvFile([holding({ id: 'incoming' })]);
  const asHoldings = await parsePortfolioFile(file, 'holdings');
  const asRestore = await parsePortfolioFile(file, 'restore');
  const stripIds = (p: typeof asHoldings) => ({
    ...p,
    holdings: p.holdings.map((h) => ({ ...h, id: '' })),
    reviewRows: undefined,
  });
  assert.deepEqual(stripIds(asRestore), stripIds(asHoldings));
});

// Final-review regression: same-named rows must each commit their own amounts.
test('Final review: two same-named rows commit their own values (no name-collision loss)', async () => {
  const text = [
    'Instrument Name,Category,Institution,Invested Amount,Current Value,Purchase Date,Maturity Date,Currency',
    'SBI FD,FD,SBI,100000,110000,2025-01-01,2026-06-01,INR',
    'SBI FD,FD,SBI,200000,220000,2025-02-01,2026-07-01,INR',
  ].join('\n');
  const preview = await parsePortfolioFile(new File([text], 'dup-names.csv', { type: 'text/csv' }), 'holdings');
  assert.equal(preview.holdings.length, 2, 'parser still emits both rows');
  // The review rows must carry DISTINCT values so repair/commit doesn't duplicate the first row.
  const amounts = (preview.reviewRows ?? [])
    .filter((r) => r.included)
    .map((r) => r.holding.currentValue)
    .sort((a, b) => (a ?? 0) - (b ?? 0));
  assert.deepEqual(amounts, [110000, 220000], 'each row binds its own holding');
});
