import type { FinancialPlan, PlanRecordInput } from '../types/portfolioPlan';
import type { PortfolioState } from '../types/portfolioWorkspace';
import type { RebalanceDestination } from '../types/rebalance';
import type { ReinvestmentSolution } from '../types/wealth';

/**
 * Financial plan lifecycle (Task 18): explore without touching the ledger,
 * review explicitly, record completed changes once. Vestora places no
 * trades — "record" writes what the visitor says already happened.
 */

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const CONSERVATION_TOLERANCE = 0.01;

function fingerprintOf(p: PortfolioState): string {
  const holdingPart = p.holdings
    .map((h) => [h.id, h.name, h.category, h.investedAmount, h.currentValue, h.maturityDate ?? '', h.purchaseDate].join('|'))
    .sort()
    .join(';');
  const prepayPart = p.prepayments
    .map((pp) => [pp.id, pp.date, pp.amountInBase, pp.interestSaved, pp.monthsSaved].join('|'))
    .sort()
    .join(';');
  return `${p.holdings.length}#${holdingPart}#${p.prepayments.length}#${prepayPart}`;
}

function newPlanId(): string {
  return `plan-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Saves a rebalance exploration as a draft plan. Pure — never mutates the portfolio. */
export function createPlanFromRebalance(
  portfolio: PortfolioState,
  sourceHoldingId: string,
  moveAmount: number,
  destinations: RebalanceDestination[],
  baselineFingerprint: string,
  workspace: FinancialPlan['workspace']
): FinancialPlan {
  return {
    id: newPlanId(),
    workspace,
    kind: 'rebalance',
    createdAt: new Date().toISOString(),
    status: 'draft',
    baselineFingerprint,
    sourceHoldingId,
    moveAmount,
    destinations,
  };
}

/** Normalizes a reinvestment exploration into the plan destination shape. */
export function createPlanFromReinvest(
  portfolio: PortfolioState,
  sourceHoldingId: string,
  deployedAmount: number,
  solution: Pick<ReinvestmentSolution, 'id' | 'solutionName' | 'expectedAnnualYieldPct'>,
  baselineFingerprint: string,
  workspace: FinancialPlan['workspace']
): FinancialPlan {
  const destination: RebalanceDestination = {
    id: `reinvest-${solution.id}`,
    kind: 'MARKET_INSTRUMENT',
    title: solution.solutionName,
    subtitle: `${solution.expectedAnnualYieldPct}% expected yield`,
    currency: 'INR',
    allocatedInBase: deployedAmount,
    expectedRatePct: solution.expectedAnnualYieldPct,
  };
  return {
    ...createPlanFromRebalance(portfolio, sourceHoldingId, deployedAmount, [destination], baselineFingerprint, workspace),
    kind: 'reinvest',
  };
}

/** Explicitly confirms a draft against the CURRENT portfolio; stale plans throw. */
export function reviewPlan(plan: FinancialPlan, portfolio: PortfolioState): FinancialPlan {
  const current = fingerprintOf(portfolio);
  if (plan.baselineFingerprint !== current) {
    throw new Error('This plan was saved against a changed portfolio — open it and review the numbers before recording.');
  }
  if (plan.status === 'recorded') {
    throw new Error('This plan has already been recorded.');
  }
  return { ...plan, status: 'reviewed', baselineFingerprint: current };
}

function validateRecordInput(input: PlanRecordInput): void {
  if (!ISO_DATE.test(input.completedDate)) {
    throw new Error('Enter the completion date as YYYY-MM-DD.');
  }
  if (
    typeof input.actualMoveAmount !== 'number' ||
    !Number.isFinite(input.actualMoveAmount) ||
    input.actualMoveAmount < 0
  ) {
    throw new Error('Actual amount must be a non-negative number.');
  }
  if (!Array.isArray(input.actualDestinations)) {
    throw new Error('Destinations are required.');
  }
  const seen = new Set<string>();
  for (const d of input.actualDestinations) {
    if (seen.has(d.id)) throw new Error('Duplicate destination entries are not allowed.');
    seen.add(d.id);
    if (typeof d.allocatedInBase !== 'number' || !Number.isFinite(d.allocatedInBase) || d.allocatedInBase < 0) {
      throw new Error('Destination amounts must be non-negative numbers.');
    }
  }
  const sum = input.actualDestinations.reduce((acc, d) => acc + d.allocatedInBase, 0);
  if (Math.abs(sum - input.actualMoveAmount) > CONSERVATION_TOLERANCE) {
    throw new Error(`Destination amounts (${sum}) must match the actual moved amount (${input.actualMoveAmount}).`);
  }
}

/**
 * Records a completed change: applies actual amounts to the ledger exactly
 * once. The source keeps a proportional retained share on partial moves
 * (fixing the previous full-source-removal behavior); home-loan portions
 * become prepayment records. Conservation of value holds within ₹0.01.
 */
export function recordCompletedPlan(
  plan: FinancialPlan,
  portfolio: PortfolioState,
  input: PlanRecordInput
): { plan: FinancialPlan; portfolio: PortfolioState } {
  if (plan.status === 'recorded') {
    throw new Error('This plan has already been recorded.');
  }
  if (plan.status !== 'reviewed') {
    throw new Error('Review this plan against the current portfolio before recording.');
  }
  if (plan.baselineFingerprint !== fingerprintOf(portfolio)) {
    throw new Error('The portfolio changed since this plan was reviewed — re-review it before recording.');
  }
  validateRecordInput(input);

  const source = portfolio.holdings.find((h) => h.id === plan.sourceHoldingId);
  if (!source) {
    throw new Error('The source holding no longer exists.');
  }
  if (input.actualMoveAmount > source.currentValue + CONSERVATION_TOLERANCE) {
    throw new Error(`The actual amount exceeds the source holding's current value.`);
  }

  const isFullMove = input.actualMoveAmount >= source.currentValue - CONSERVATION_TOLERANCE;
  const remainRatio = isFullMove ? 0 : Math.max(0, 1 - input.actualMoveAmount / source.currentValue);

  // Retained source share (partial) or removal (full move)
  const holdings = portfolio.holdings
    .map((h) => {
      if (h.id !== plan.sourceHoldingId) return h;
      if (isFullMove) return null;
      const remainingValue = Number((h.currentValue * remainRatio).toFixed(2));
      const remainingInvested = Number((h.investedAmount * remainRatio).toFixed(2));
      const remainingGain = Number((remainingValue - remainingInvested).toFixed(2));
      const remainingGainPct = remainingInvested > 0 ? Number(((remainingGain / remainingInvested) * 100).toFixed(2)) : 0;
      return {
        ...h,
        currentValue: remainingValue,
        investedAmount: remainingInvested,
        units: h.units !== undefined ? Number((h.units * remainRatio).toFixed(4)) : undefined,
        unrealizedGain: remainingGain,
        unrealizedGainPct: remainingGainPct,
      };
    })
    .filter((h): h is NonNullable<typeof h> => h !== null);

  // Destinations: update existing holdings by id, otherwise create new ones.
  const prepayments = [...portfolio.prepayments];
  const stamp = Date.now();
  input.actualDestinations.forEach((dest, idx) => {
    if (dest.allocatedInBase <= 0) return;
    if (dest.kind === 'HOME_LOAN') {
      prepayments.push({
        id: `prepay-rec-${stamp}-${idx}`,
        date: input.completedDate,
        sourceName: source.name,
        loanLabel: dest.title,
        amountInBase: dest.allocatedInBase,
        currency: 'INR',
        loanRatePct: dest.loanRatePct ?? 8.5,
        interestSaved: dest.loanInterestSaved ?? 0,
        monthsSaved: dest.loanMonthsSaved ?? 0,
      });
      return;
    }
    const existingIdx = holdings.findIndex((h) => h.id === dest.id && h.id !== plan.sourceHoldingId);
    if (existingIdx >= 0) {
      const target = holdings[existingIdx];
      const newValue = Number((target.currentValue + dest.allocatedInBase).toFixed(2));
      const newInvested = Number((target.investedAmount + dest.allocatedInBase).toFixed(2));
      holdings[existingIdx] = {
        ...target,
        currentValue: newValue,
        investedAmount: newInvested,
        unrealizedGain: Number((newValue - newInvested).toFixed(2)),
        unrealizedGainPct: newInvested > 0 ? Number((((newValue - newInvested) / newInvested) * 100).toFixed(2)) : 0,
      };
      return;
    }
    holdings.push({
      id: `h-rec-${stamp}-${idx}`,
      name: dest.title,
      category: dest.category ?? 'MUTUAL_FUND',
      institution: dest.institution ?? 'Recorded Plan',
      accountNumberMask: dest.schemeCode ? `AMFI-${dest.schemeCode}` : undefined,
      investedAmount: dest.allocatedInBase,
      currentValue: dest.allocatedInBase,
      currency: 'INR',
      interestRatePct: dest.expectedRatePct,
      units: dest.navOrPrice && dest.navOrPrice > 0 ? Number((dest.allocatedInBase / dest.navOrPrice).toFixed(4)) : undefined,
      navOrPrice: dest.navOrPrice,
      schemeCode: dest.schemeCode,
      purchaseDate: input.completedDate,
      maturityDate: dest.tenureDays
        ? new Date(Date.now() + dest.tenureDays * 86_400_000).toISOString().slice(0, 10)
        : undefined,
      unrealizedGain: 0,
      unrealizedGainPct: 0,
      taxTag: dest.taxTag ?? 'LTCG_EQUITY',
      notes: `Recorded from plan ${plan.id} on ${input.completedDate}`,
    });
  });

  const updated: PortfolioState = { ...portfolio, holdings, prepayments };

  // Conservation check (holdings + prepayments within tolerance)
  const beforeTotal =
    portfolio.holdings.reduce((acc, h) => acc + h.currentValue, 0) +
    portfolio.prepayments.reduce((acc, pp) => acc + pp.amountInBase, 0);
  const afterTotal =
    updated.holdings.reduce((acc, h) => acc + h.currentValue, 0) +
    updated.prepayments.reduce((acc, pp) => acc + pp.amountInBase, 0);
  if (Math.abs(afterTotal - beforeTotal) > CONSERVATION_TOLERANCE) {
    throw new Error(
      `Recording would not conserve value (${beforeTotal} → ${afterTotal}). Check the amounts and try again.`
    );
  }

  return {
    plan: { ...plan, status: 'recorded', recordedAt: new Date().toISOString() },
    portfolio: updated,
  };
}
