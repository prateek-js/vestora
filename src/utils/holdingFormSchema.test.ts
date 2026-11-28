import test from 'node:test';
import assert from 'node:assert/strict';
import type { AssetCategory, Holding } from '../types/wealth.ts';
import {
  changeDraftCategory,
  fieldsForCategory,
  holdingFromForm,
} from './holdingFormSchema.ts';
import { holding } from './testFixtures.ts';

test('category field lists: FD shows maturity, savings hides scheme', () => {
  const fd = fieldsForCategory('FIXED_DEPOSIT');
  assert.ok(fd.primary.includes('maturityDate'));
  assert.ok(fd.primary.includes('interestRatePct'));

  const cash = fieldsForCategory('SAVINGS_CASH');
  assert.ok(!cash.primary.includes('schemeCode'));
  assert.ok(!cash.advanced.includes('schemeCode'));
});

test('all categories share the common required fields', () => {
  const categories: AssetCategory[] = [
    'MUTUAL_FUND', 'EQUITY_STOCK', 'FIXED_DEPOSIT', 'RECURRING_DEPOSIT',
    'SOVEREIGN_GOLD_BOND', 'GOVT_BOND', 'CORP_BOND', 'EPF', 'PPF', 'NPS', 'SAVINGS_CASH',
  ];
  for (const c of categories) {
    const schema = fieldsForCategory(c);
    assert.ok(schema.primary.includes('name'), `${c} needs name`);
    assert.ok(schema.primary.includes('investedAmount'), `${c} needs investedAmount`);
    assert.ok(schema.primary.includes('currentValue'), `${c} needs currentValue`);
    assert.ok(schema.primary.includes('purchaseDate'), `${c} needs purchaseDate`);
  }
});

test('mutual funds surface scheme/units/NAV; institution is optional (prefilled, not required)', () => {
  const mf = fieldsForCategory('MUTUAL_FUND');
  assert.ok(mf.primary.includes('schemeCode') || mf.advanced.includes('schemeCode'));
  // Institution appears as a field but the form never blocks on it (the
  // builder falls back to 'Direct Account').
  assert.ok(mf.primary.includes('institution') || mf.advanced.includes('institution'));
});

test('suggested tax tag matches category defaults', () => {
  assert.equal(fieldsForCategory('FIXED_DEPOSIT').suggestedTaxTag, 'SLAB_INCOME');
  assert.equal(fieldsForCategory('EPF').suggestedTaxTag, 'TAX_EXEMPT_EEE');
  assert.equal(fieldsForCategory('NPS').suggestedTaxTag, '80CCD');
  assert.equal(fieldsForCategory('MUTUAL_FUND').suggestedTaxTag, 'LTCG_EQUITY');
});

test('category change with incompatible details requires confirmation', () => {
  const mappedMf: Partial<Holding> = {
    category: 'MUTUAL_FUND',
    schemeCode: 120716,
    units: 100,
    navOrPrice: 52.4,
    name: 'Some fund',
  };
  const result = changeDraftCategory(mappedMf, 'FIXED_DEPOSIT', false);
  assert.equal(result.requiresConfirmation, true);
  // Confirmed: incompatible fields dropped, common fields kept
  const confirmed = changeDraftCategory(mappedMf, 'FIXED_DEPOSIT', true);
  assert.equal(confirmed.requiresConfirmation, false);
  assert.equal(confirmed.draft.schemeCode, undefined);
  assert.equal(confirmed.draft.units, undefined);
  assert.equal(confirmed.draft.name, 'Some fund');
  assert.equal(confirmed.draft.category, 'FIXED_DEPOSIT');
});

test('category change with only common fields does not require confirmation', () => {
  const simple: Partial<Holding> = { category: 'MUTUAL_FUND', name: 'Plain', investedAmount: 100, currentValue: 110 };
  const result = changeDraftCategory(simple, 'FIXED_DEPOSIT', false);
  assert.equal(result.requiresConfirmation, false);
  assert.equal(result.draft.category, 'FIXED_DEPOSIT');
});

test('holdingFromForm: unknown purchase date persists as unknown quality', () => {
  const draft: Partial<Holding> = {
    name: 'Mystery Deposit',
    category: 'FIXED_DEPOSIT',
    investedAmount: 100000,
    currentValue: 105000,
    purchaseDate: '',
  };
  const built = holdingFromForm(draft);
  assert.equal(built.meta?.purchaseDateQuality, 'unknown');
  assert.equal(built.purchaseDate, '');
});

test('holdingFromForm: known purchase date carries reported quality', () => {
  const draft: Partial<Holding> = {
    name: 'Dated FD',
    category: 'FIXED_DEPOSIT',
    investedAmount: 100000,
    currentValue: 105000,
    purchaseDate: '2025-06-01',
  };
  const built = holdingFromForm(draft);
  assert.equal(built.meta?.purchaseDateQuality, 'reported');
  assert.equal(built.purchaseDate, '2025-06-01');
});

test('holdingFromForm preserves existing notes and metadata on edit', () => {
  const existing = holding({
    id: 'keep-1',
    notes: 'My important note',
    meta: {
      origin: 'import',
      costBasis: 'reported',
      valuation: { source: 'manual', updatedAt: '2026-11-01T00:00:00Z' },
    },
  });
  const draft: Partial<Holding> = {
    name: existing.name,
    category: existing.category,
    investedAmount: existing.investedAmount,
    currentValue: 120000,
    purchaseDate: existing.purchaseDate,
  };
  const built = holdingFromForm(draft, existing);
  assert.equal(built.id, 'keep-1');
  assert.equal(built.notes, 'My important note');
  assert.equal(built.meta?.origin, 'import');
  assert.equal(built.meta?.valuation?.source, 'manual');
  assert.equal(built.currentValue, 120000);
});

test('holdingFromForm: suggested tax tag applied when the draft has none', () => {
  const draft: Partial<Holding> = {
    name: 'New FD',
    category: 'FIXED_DEPOSIT',
    investedAmount: 100,
    currentValue: 105,
    purchaseDate: '2025-01-01',
  };
  const built = holdingFromForm(draft);
  assert.equal(built.taxTag, 'SLAB_INCOME');
});

test('holdingFromForm validates: non-finite or negative values throw', () => {
  assert.throws(() => holdingFromForm({ name: 'X', category: 'FIXED_DEPOSIT', investedAmount: Infinity, currentValue: 1, purchaseDate: '2025-01-01' }));
  assert.throws(() => holdingFromForm({ name: 'X', category: 'FIXED_DEPOSIT', investedAmount: 1, currentValue: -5, purchaseDate: '2025-01-01' }));
  assert.throws(() => holdingFromForm({ name: '  ', category: 'FIXED_DEPOSIT', investedAmount: 1, currentValue: 1, purchaseDate: '2025-01-01' }));
});

test('unknown/estimated purchase dates never qualify for definitive holding periods', () => {
  // The audit helper consults meta quality; a substituted today must not
  // silently become a definitive "long-term" claim.
  const unknown = holdingFromForm({
    name: 'U', category: 'EQUITY_STOCK', investedAmount: 100, currentValue: 200, purchaseDate: '',
  });
  assert.equal(unknown.meta?.purchaseDateQuality, 'unknown');
  assert.equal(unknown.purchaseDate, '');
});
