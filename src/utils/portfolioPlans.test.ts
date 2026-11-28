import test from 'node:test';
import assert from 'node:assert/strict';
import type { FinancialPlan, PlanRecordInput } from '../types/portfolioPlan.ts';
import type { PortfolioState } from '../types/portfolioWorkspace.ts';
import type { RebalanceDestination } from '../types/rebalance.ts';
import { portfolioFingerprint } from './onboardingState.ts';
import { reviewPlan, recordCompletedPlan, createPlanFromRebalance, createPlanFromReinvest } from './portfolioPlans.ts';
import { holding, prepayment } from './testFixtures.ts';

const FP = 'fp-current';

function dest(overrides: Partial<RebalanceDestination> = {}): RebalanceDestination {
  return {
    id: 'd1',
    kind: 'MUTUAL_FUND',
    title: 'Index Fund',
    subtitle: '',
    currency: 'INR',
    allocatedInBase: 40000,
    ...overrides,
  };
}

function portfolio(): PortfolioState {
  return {
    profileId: 'custom',
    holdings: [
      holding({ id: 'src', name: 'Savings FD', currentValue: 100000, investedAmount: 90000 }),
      holding({ id: 'other', name: 'Index Fund', currentValue: 50000, investedAmount: 45000 }),
    ],
    prepayments: [prepayment()],
  };
}

function draftPlan(): FinancialPlan {
  return {
    id: 'plan-1',
    workspace: 'personal',
    kind: 'rebalance',
    createdAt: '2026-11-29T10:00:00.000Z',
    status: 'draft',
    baselineFingerprint: FP,
    sourceHoldingId: 'src',
    moveAmount: 50000,
    destinations: [dest()],
  };
}

test('createPlanFromRebalance saves inputs without touching holdings', () => {
  const p = portfolio();
  const before = structuredClone(p);
  const plan = createPlanFromRebalance(p, 'src', 50000, [dest()], FP, 'personal');
  assert.equal(plan.status, 'draft');
  assert.deepEqual(p, before, 'ledger untouched');
});

test('createPlanFromReinvest normalizes to the destination shape', () => {
  const p = portfolio();
  const plan = createPlanFromReinvest(p, 'src', 25000, {
    id: 'sol-1',
    solutionName: 'RBI Floating Rate Bond',
    expectedAnnualYieldPct: 8.05,
  }, FP, 'personal');
  assert.equal(plan.kind, 'reinvest');
  assert.equal(plan.destinations.length, 1);
  assert.equal(plan.destinations[0].allocatedInBase, 25000);
  assert.equal(plan.destinations[0].kind, 'MARKET_INSTRUMENT');
});

test('reviewPlan marks reviewed against a matching fingerprint without mutation', () => {
  const p = portfolio();
  const before = structuredClone(p);
  const plan = { ...draftPlan(), baselineFingerprint: portfolioFingerprint(p) };
  const reviewed = reviewPlan(plan, p);
  assert.equal(reviewed.status, 'reviewed');
  assert.deepEqual(p, before);
});

test('reviewPlan rejects a stale plan', () => {
  const p = portfolio();
  assert.throws(() => reviewPlan(draftPlan(), p), /changed/);
});

test('recordCompletedPlan applies once: second attempt throws', () => {
  const p = portfolio();
  const plan = reviewPlan({ ...draftPlan(), baselineFingerprint: portfolioFingerprint(p) }, p);
  const input: PlanRecordInput = {
    completedDate: '2026-11-29',
    actualMoveAmount: 50000,
    actualDestinations: [dest({ allocatedInBase: 50000 })],
  };
  const result = recordCompletedPlan(plan, p, input);
  assert.equal(result.plan.status, 'recorded');
  assert.ok(result.plan.recordedAt);
  assert.throws(() => recordCompletedPlan(result.plan, result.portfolio, input), /already.*recorded/i);
});

test('recordCompletedPlan: partial move retains the source with proportional cost basis', () => {
  const p = portfolio();
  const plan = reviewPlan({ ...draftPlan(), baselineFingerprint: portfolioFingerprint(p) }, p);
  const input: PlanRecordInput = {
    completedDate: '2026-11-29',
    actualMoveAmount: 50000,
    actualDestinations: [dest({ allocatedInBase: 50000 })],
  };
  const result = recordCompletedPlan(plan, p, input);
  const source = result.portfolio.holdings.find((h) => h.id === 'src');
  assert.ok(source, 'source retained on a partial move');
  assert.equal(source.currentValue, 50000, 'value halved');
  assert.equal(source.investedAmount, 45000, 'cost basis reduced proportionally');
  const destination = result.portfolio.holdings.find((h) => h.id === 'other');
  assert.ok(destination, 'destination holding updated/created');
});

test('recordCompletedPlan conserves value within ₹0.01 across holdings and prepayments', () => {
  const p = portfolio();
  const beforeTotal =
    p.holdings.reduce((acc, h) => acc + h.currentValue, 0) +
    p.prepayments.reduce((acc, pp) => acc + pp.amountInBase, 0);
  const plan = reviewPlan({ ...draftPlan(), baselineFingerprint: portfolioFingerprint(p) }, p);
  const input: PlanRecordInput = {
    completedDate: '2026-11-29',
    actualMoveAmount: 50000,
    actualDestinations: [
      dest({ allocatedInBase: 30000 }),
      dest({ id: 'd2', kind: 'HOME_LOAN', title: 'Home Loan Prepayment', allocatedInBase: 20000, loanRatePct: 8.5 }),
    ],
  };
  const result = recordCompletedPlan(plan, p, input);
  const afterTotal =
    result.portfolio.holdings.reduce((acc, h) => acc + h.currentValue, 0) +
    result.portfolio.prepayments.reduce((acc, pp) => acc + pp.amountInBase, 0);
  assert.ok(Math.abs(afterTotal - beforeTotal) <= 0.01, `conservation: ${beforeTotal} → ${afterTotal}`);
  const newPrepay = result.portfolio.prepayments.find((pp) => pp.id !== 'prepay-test');
  assert.ok(newPrepay, 'home-loan portion becomes a prepayment record');
  assert.equal(newPrepay.amountInBase, 20000);
});

test('recordCompletedPlan rejects: stale fingerprint, missing source, bad sums, bad dates', () => {
  const p = portfolio();
  const reviewed = reviewPlan({ ...draftPlan(), baselineFingerprint: portfolioFingerprint(p) }, p);
  const goodInput: PlanRecordInput = { completedDate: '2026-11-29', actualMoveAmount: 50000, actualDestinations: [dest({ allocatedInBase: 50000 })] };

  // Stale plan
  const stale = reviewPlan({ ...draftPlan(), baselineFingerprint: portfolioFingerprint(p) }, p);
  const changedPortfolio: PortfolioState = {
    ...p,
    holdings: [holding({ id: 'src', currentValue: 77777, investedAmount: 70000 })],
    prepayments: [],
  };
  assert.throws(() => recordCompletedPlan(stale, changedPortfolio, goodInput), /changed|stale/);

  // Missing source (same fingerprint impossible after removal — the stale
  // check fires first, which the /changed|stale/ case above covers; the
  // source guard is defensive against inconsistent inputs)
  const noSource: PortfolioState = { ...p, holdings: [holding({ id: 'other' })], prepayments: [] };
  assert.throws(() => recordCompletedPlan(reviewed, noSource, goodInput), /changed|source/);

  // Overdrawn destinations (exceeds both the sum and the source value)
  assert.throws(
    () =>
      recordCompletedPlan(reviewed, p, {
        completedDate: '2026-11-29',
        actualMoveAmount: 150000,
        actualDestinations: [dest({ allocatedInBase: 150000 })],
      }),
    /exceed/i
  );

  // Negative amount
  assert.throws(
    () =>
      recordCompletedPlan(reviewed, p, {
        completedDate: '2026-11-29',
        actualMoveAmount: -5,
        actualDestinations: [],
      }),
    /invalid|amount/i
  );

  // Invalid date
  assert.throws(
    () =>
      recordCompletedPlan(reviewed, p, {
        completedDate: '29/11/2026',
        actualMoveAmount: 50000,
        actualDestinations: [dest({ allocatedInBase: 50000 })],
      }),
    /date/i
  );

  // Sum mismatch
  assert.throws(
    () =>
      recordCompletedPlan(reviewed, p, {
        completedDate: '2026-11-29',
        actualMoveAmount: 50000,
        actualDestinations: [dest({ allocatedInBase: 10000 })],
      }),
    /sum|match/i
  );

});

test('recording does not remove the source on a partial reinvest (regression)', () => {
  const p = portfolio();
  const plan: FinancialPlan = {
    ...draftPlan(),
    kind: 'reinvest',
    baselineFingerprint: portfolioFingerprint(p),
  };
  const reviewed = reviewPlan(plan, p);
  const result = recordCompletedPlan(reviewed, p, {
    completedDate: '2026-11-29',
    actualMoveAmount: 25000,
    actualDestinations: [dest({ id: 'ri', title: 'RBI Bond', allocatedInBase: 25000, kind: 'MARKET_INSTRUMENT' })],
  });
  const source = result.portfolio.holdings.find((h) => h.id === 'src');
  assert.ok(source, 'partial reinvest retains the source holding');
  assert.equal(source.currentValue, 75000);
});
