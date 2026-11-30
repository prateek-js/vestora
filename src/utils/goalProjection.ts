/**
 * Projection series for goals and the whole portfolio. Compounding of
 * assumed returns — an estimate, never a promise. No contributions are
 * modelled (the ledger has no SIP data).
 */
import type { GoalsState } from '../types/goals.ts';
import type { Holding } from '../types/wealth.ts';
import type { DiversificationGoal } from './smartDiversification.ts';
import { TARGET_MIX_BY_GOAL, bucketValues, type BucketMix } from './smartDiversification.ts';
import { expectedReturnPct, goalTargetMix, yearsLeft } from './goalPlanning.ts';
import { goalSlice, unassignedSlice } from './goalSummary.ts';

export const DEFAULT_PROJECTION_YEARS = 5;
export const MAX_PORTFOLIO_PROJECTION_YEARS = 30;

export interface ProjectionPoint {
  year: number;
  asIsValue: number;
  afterValue: number;
  asIsReturnPct: number;
  afterReturnPct: number;
}

export interface ProjectSeriesInput {
  baseValue: number;
  costBase: number;
  asIsReturnPct: number;
  afterReturnPct: number;
  years: number;
}

/** Integer-year compounding from year 0 to ceil(years). */
export function projectSeries(i: ProjectSeriesInput): ProjectionPoint[] {
  const points: ProjectionPoint[] = [];
  const lastYear = Math.max(0, Math.ceil(i.years));
  const returnPct = (value: number) =>
    i.costBase > 0 ? ((value - i.costBase) / i.costBase) * 100 : 0;
  for (let year = 0; year <= lastYear; year++) {
    const asIsValue = i.baseValue * Math.pow(1 + i.asIsReturnPct / 100, year);
    const afterValue = i.baseValue * Math.pow(1 + i.afterReturnPct / 100, year);
    points.push({
      year,
      asIsValue,
      afterValue,
      asIsReturnPct: returnPct(asIsValue),
      afterReturnPct: returnPct(afterValue),
    });
  }
  return points;
}

export interface PortfolioProjectionInputs {
  baseValue: number;
  costBase: number;
  asIsReturnPct: number;
  afterReturnPct: number;
  years: number;
  costBasisReliable: boolean;
}

function normalisePct(v: BucketMix): BucketMix {
  const total = v.equity + v.debt + v.gold + v.cash;
  if (total <= 0) return { equity: 0, debt: 0, gold: 0, cash: 0 };
  return {
    equity: (v.equity / total) * 100,
    debt: (v.debt / total) * 100,
    gold: (v.gold / total) * 100,
    cash: (v.cash / total) * 100,
  };
}

/**
 * Whole-portfolio projection inputs. The as-is line uses the current mix;
 * the after-rebalancing line is the value-weighted average of each funded
 * goal's target mix and the general preset for unassigned money. The horizon
 * is the longest active goal's years left (capped), else the default.
 */
export function portfolioProjectionInputs(
  holdings: Holding[],
  goals: GoalsState,
  today: string,
  generalPreset: DiversificationGoal
): PortfolioProjectionInputs {
  const baseValue = holdings.reduce((s, h) => s + Math.max(0, h.currentValue), 0);
  const costBase = holdings.reduce((s, h) => s + Math.max(0, h.investedAmount), 0);
  const costBasisReliable = holdings.every(
    (h) => h.meta?.costBasis !== 'unknown' && h.investedAmount > 0
  );

  const asIsReturnPct = expectedReturnPct(normalisePct(bucketValues(holdings)));

  let afterWeighted = 0;
  let weightSum = 0;
  let years = DEFAULT_PROJECTION_YEARS;
  let hasGoal = false;

  for (const goal of goals.goals) {
    const slice = goalSlice(holdings, goals.allocations, goal.id);
    const sliceValue = slice.reduce((s, h) => s + Math.max(0, h.currentValue), 0);
    if (sliceValue <= 0) continue;
    const yl = yearsLeft(goal, today);
    if (yl > 0) {
      hasGoal = true;
      years = Math.max(years, Math.min(Math.ceil(yl), MAX_PORTFOLIO_PROJECTION_YEARS));
    }
    const mix = goalTargetMix(goal.risk, yl);
    afterWeighted += sliceValue * expectedReturnPct(mix);
    weightSum += sliceValue;
  }

  const unassigned = unassignedSlice(holdings, goals.allocations);
  const unassignedValue = unassigned.reduce((s, h) => s + Math.max(0, h.currentValue), 0);
  if (unassignedValue > 0) {
    const presetMix = TARGET_MIX_BY_GOAL[generalPreset].weights;
    afterWeighted += unassignedValue * expectedReturnPct(presetMix);
    weightSum += unassignedValue;
  }

  const afterReturnPct = weightSum > 0 ? afterWeighted / weightSum : asIsReturnPct;
  void hasGoal;

  return { baseValue, costBase, asIsReturnPct, afterReturnPct, years, costBasisReliable };
}
