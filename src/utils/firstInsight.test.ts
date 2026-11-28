import test from 'node:test';
import assert from 'node:assert/strict';
import { selectFirstInsight } from './firstInsight.ts';
import { holding } from './testFixtures.ts';

const TODAY = '2026-11-28';

test('matured beats maturing, concentration, and missing detail', () => {
  const matured = holding({ id: 'h-m', maturityDate: '2026-11-20' });
  const maturing = holding({ id: 'h-w', maturityDate: '2026-12-20' });
  const concentrated = holding({ id: 'h-c', maturityDate: undefined, category: 'EQUITY_STOCK', currentValue: 900000 });
  const insight = selectFirstInsight([concentrated, maturing, matured], TODAY);
  assert.equal(insight?.kind, 'matured');
  assert.equal(insight?.holdingId, 'h-m');
});

test('maturing within 30 days counts; 31 days does not', () => {
  const inside30 = holding({ id: 'h-in', maturityDate: '2026-12-28', category: 'FIXED_DEPOSIT' });
  const insight = selectFirstInsight([inside30], TODAY);
  assert.equal(insight?.kind, 'maturing');

  const at31 = holding({ id: 'h-out', maturityDate: '2026-12-29', category: 'FIXED_DEPOSIT' });
  const outside = selectFirstInsight([at31], TODAY);
  // 31 days is outside the window; falls to concentration/summary logic
  assert.notEqual(outside?.kind, 'maturing');
});

test('matured ties break by earliest maturity then ID', () => {
  const later = holding({ id: 'h-b', maturityDate: '2026-11-25' });
  const earlier = holding({ id: 'h-a', maturityDate: '2026-11-15' });
  assert.equal(selectFirstInsight([later, earlier], TODAY)?.holdingId, 'h-a');

  const sameDay1 = holding({ id: 'h-x1', maturityDate: '2026-11-20' });
  const sameDay2 = holding({ id: 'h-x2', maturityDate: '2026-11-20' });
  assert.equal(selectFirstInsight([sameDay2, sameDay1], TODAY)?.holdingId, 'h-x1');
});

test('concentration triggers when one holding exceeds 20% of a multi-holding portfolio', () => {
  const big = holding({ id: 'h-big', category: 'EQUITY_STOCK', maturityDate: undefined, currentValue: 600000 });
  const small1 = holding({ id: 'h-s1', category: 'MUTUAL_FUND', maturityDate: undefined, currentValue: 100000 });
  const small2 = holding({ id: 'h-s2', category: 'MUTUAL_FUND', maturityDate: undefined, currentValue: 100000 });
  const small3 = holding({ id: 'h-s3', category: 'MUTUAL_FUND', maturityDate: undefined, currentValue: 100000 });
  const insight = selectFirstInsight([big, small1, small2, small3], TODAY);
  assert.equal(insight?.kind, 'concentration');
  assert.equal(insight?.holdingId, 'h-big');
});

test('missing detail flags a deposit without a maturity date', () => {
  const incomplete = holding({ id: 'h-i', category: 'FIXED_DEPOSIT', maturityDate: undefined });
  const insight = selectFirstInsight([incomplete], TODAY);
  assert.equal(insight?.kind, 'missing-detail');
  assert.equal(insight?.holdingId, 'h-i');
});

test('empty holdings yield null (setup guidance, not an insight)', () => {
  assert.equal(selectFirstInsight([], TODAY), null);
});

test('a healthy diversified portfolio gets a neutral summary, no tax-saving claims', () => {
  const a = holding({ id: 'h-a', category: 'MUTUAL_FUND', maturityDate: undefined, currentValue: 300000 });
  const b = holding({ id: 'h-b', category: 'FIXED_DEPOSIT', maturityDate: '2027-06-15', currentValue: 200000 });
  const c = holding({ id: 'h-c', category: 'SAVINGS_CASH', maturityDate: undefined, currentValue: 100000 });
  const insight = selectFirstInsight([a, b, c], TODAY);
  assert.ok(insight);
  assert.equal(insight.kind, 'summary');
  const text = `${insight.title} ${insight.description}`.toLowerCase();
  assert.ok(!text.includes('save') && !text.includes('exempt') && !text.includes('harvest'));
});

test('descriptions never promise returns or savings', () => {
  const matured = holding({ id: 'h-m', maturityDate: '2026-11-20' });
  const insight = selectFirstInsight([matured], TODAY);
  const text = `${insight?.title} ${insight?.description}`.toLowerCase();
  assert.ok(!text.includes('guaranteed') && !text.includes('assured'));
});
