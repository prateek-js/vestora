import test from 'node:test';
import assert from 'node:assert/strict';
import type { Holding } from '../types/wealth.ts';
import {
  bucketValues,
  generateSmartDiversificationPlans,
  type SmartDiversificationPreferences,
} from './smartDiversification.ts';

/** Five mixed holdings exercising every bucket path. */
function mixedHoldings(): Holding[] {
  return [
    {
      id: 'h-eq', name: 'Nifty 50 Index Fund', category: 'MUTUAL_FUND', institution: 'Test AMC',
      investedAmount: 100_000, currentValue: 150_000, currency: 'INR',
      purchaseDate: '2024-01-15', unrealizedGain: 50_000, unrealizedGainPct: 50, taxTag: 'LTCG_EQUITY',
    },
    {
      id: 'h-fd', name: 'SBI Fixed Deposit', category: 'FIXED_DEPOSIT', institution: 'SBI',
      investedAmount: 200_000, currentValue: 210_000, currency: 'INR', interestRatePct: 7.1,
      purchaseDate: '2023-06-01', unrealizedGain: 10_000, unrealizedGainPct: 5, taxTag: 'SLAB_INCOME',
    },
    {
      id: 'h-gold', name: 'Sovereign Gold Bond 2020', category: 'SOVEREIGN_GOLD_BOND', institution: 'RBI',
      investedAmount: 50_000, currentValue: 65_000, currency: 'INR',
      purchaseDate: '2020-05-11', unrealizedGain: 15_000, unrealizedGainPct: 30, taxTag: 'LTCG_EQUITY',
    },
    {
      id: 'h-cash', name: 'HDFC Savings Account', category: 'SAVINGS_CASH', institution: 'HDFC',
      investedAmount: 80_000, currentValue: 80_000, currency: 'INR', interestRatePct: 3.5,
      purchaseDate: '2022-01-01', unrealizedGain: 0, unrealizedGainPct: 0, taxTag: 'SLAB_INCOME',
    },
    {
      id: 'h-nps', name: 'NPS Tier I', category: 'NPS', institution: 'NPS Trust',
      investedAmount: 120_000, currentValue: 145_000, currency: 'INR',
      purchaseDate: '2021-03-20', unrealizedGain: 25_000, unrealizedGainPct: 20.8, taxTag: '80CCD',
    },
  ];
}

function prefs(
  goal: SmartDiversificationPreferences['goal'],
  extra: Partial<SmartDiversificationPreferences> = {}
): SmartDiversificationPreferences {
  return {
    goal,
    taxSlabPct: 20,
    hasHomeLoan: false,
    homeLoanRatePct: 0,
    homeLoanPrincipal: 0,
    homeLoanYearsLeft: 0,
    ...extra,
  };
}

// Characterization snapshot captured from the unmodified engine (2026-11-30):
// .superpowers/sdd/2026-11-30-goal-based-planning/smart-capture.ts output.
test('characterization: CONSERVATIVE output is unchanged by the generalisation', () => {
  const { analysis, plans } = generateSmartDiversificationPlans(mixedHoldings(), prefs('CONSERVATIVE'), null);
  assert.deepEqual(analysis.currentPct, { equity: 34, debt: 43, gold: 10, cash: 12 });
  assert.deepEqual(analysis.currentVal, { equity: 222500, debt: 282500, gold: 65000, cash: 80000 });
  assert.deepEqual(analysis.targetPct, { equity: 25, debt: 55, gold: 10, cash: 10 });
  assert.deepEqual(analysis.gapPct, { equity: -9, debt: 12, gold: 0, cash: -2 });
  assert.equal(analysis.totalValuation, 650000);
  assert.equal(analysis.topHolding?.holding.id, 'h-fd');
  assert.equal(analysis.topHolding?.sharePct, 32);
  assert.deepEqual(plans.map((p) => p.title), [
    'Put ₹52.0k Excess Savings to Work',
    'Trim SBI Fixed Deposit (32% → 18%)',
  ]);
  assert.deepEqual(plans.map((p) => p.moveAmountInBase), [52000, 93000]);
});

test('characterization: BALANCED and GROWTH produce their expected mixes', () => {
  const balanced = generateSmartDiversificationPlans(mixedHoldings(), prefs('BALANCED'), null).analysis;
  assert.deepEqual(balanced.targetPct, { equity: 50, debt: 30, gold: 10, cash: 10 });
  assert.deepEqual(balanced.gapPct, { equity: 16, debt: -13, gold: 0, cash: -2 });
  const growth = generateSmartDiversificationPlans(mixedHoldings(), prefs('GROWTH'), null).analysis;
  assert.deepEqual(growth.targetPct, { equity: 70, debt: 15, gold: 10, cash: 5 });
  assert.deepEqual(growth.gapPct, { equity: 36, debt: -28, gold: 0, cash: -7 });
});

test('bucketValues sums to total current value and splits NPS 50/50', () => {
  const bv = bucketValues(mixedHoldings());
  // equity = MF 150000 + NPS/2 72500 = 222500; debt = FD 210000 + NPS/2 72500 = 282500
  assert.deepEqual(bv, { equity: 222500, debt: 282500, gold: 65000, cash: 80000 });
  const total = bv.equity + bv.debt + bv.gold + bv.cash;
  assert.equal(total, mixedHoldings().reduce((s, h) => s + h.currentValue, 0));
});

test('an explicit targetMix drives targetPct and gapPct', () => {
  const targetMix = { equity: 40, debt: 40, gold: 15, cash: 5 };
  const { analysis } = generateSmartDiversificationPlans(mixedHoldings(), prefs('BALANCED', { targetMix }), null);
  assert.deepEqual(analysis.targetPct, targetMix);
  assert.deepEqual(analysis.gapPct, { equity: 6, debt: -3, gold: 5, cash: -7 });
});

test('an explicit targetLabel replaces the preset label in generated text', () => {
  const withLabel = generateSmartDiversificationPlans(
    mixedHoldings(),
    prefs('BALANCED', { targetLabel: 'House', targetMix: { equity: 40, debt: 40, gold: 15, cash: 5 } }),
    null
  );
  for (const plan of withLabel.plans) {
    assert.ok(!plan.rationale.includes('Balanced'), plan.rationale);
  }
  // Sanity: the preset label DOES reach plan text on the matured-idle path,
  // so the assertion above is testing a real substitution, not a dead path.
  const matured = [
    {
      id: 'h-mat', name: 'SBI FD Matured', category: 'FIXED_DEPOSIT' as const, institution: 'SBI',
      investedAmount: 200_000, currentValue: 210_000, currency: 'INR' as const,
      purchaseDate: '2023-01-01', unrealizedGain: 10_000, unrealizedGainPct: 5,
      taxTag: 'SLAB_INCOME' as const, isMatured: true, daysToMaturity: 0,
    },
  ];
  const maturedDefault = generateSmartDiversificationPlans(matured, prefs('BALANCED'), null);
  assert.ok(
    maturedDefault.plans.some((p) => p.rationale.includes('Balanced')),
    'preset label appears on the matured path'
  );
  const maturedLabeled = generateSmartDiversificationPlans(
    matured,
    prefs('BALANCED', { targetLabel: 'House', targetMix: { equity: 40, debt: 40, gold: 15, cash: 5 } }),
    null
  );
  assert.ok(
    maturedLabeled.plans.some((p) => p.rationale.includes('House') && !p.rationale.includes('Balanced')),
    'custom label replaces the preset on the matured path'
  );
});
