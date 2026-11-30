/**
 * Goal-weighted holding slices and per-goal summaries. A goal's slice of a
 * holding is that holding scaled by its split percent; slices of one holding
 * across goals plus the unassigned remainder always sum back to the holding.
 */
import type { Goal, GoalAllocations } from '../types/goals.ts';
import type { Holding } from '../types/wealth.ts';
import {
  expectedReturnPct,
  goalTargetMix,
  requiredReturnPct,
  statusFor,
  yearsLeft,
  type GoalStatus,
} from './goalPlanning.ts';
import { bucketValues, type BucketMix } from './smartDiversification.ts';

/**
 * The goal's share of each linked holding, scaled by pct/100. Same ids as the
 * originals; zero-value slices are omitted.
 */
export function goalSlice(holdings: Holding[], allocations: GoalAllocations, goalId: string): Holding[] {
  const slices: Holding[] = [];
  for (const h of holdings) {
    const splits = allocations[h.id];
    if (!splits) continue;
    const split = splits.find((sp) => sp.goalId === goalId);
    if (!split) continue;
    const f = split.pct / 100;
    const scaled: Holding = {
      ...h,
      currentValue: h.currentValue * f,
      investedAmount: h.investedAmount * f,
      unrealizedGain: h.unrealizedGain * f,
      unrealizedGainPct: h.investedAmount > 0 ? (h.unrealizedGain * f) / (h.investedAmount * f) * 100 : 0,
    };
    if (h.units !== undefined) scaled.units = h.units * f;
    if (Math.max(0, scaled.currentValue) > 0) slices.push(scaled);
  }
  return slices;
}

/** Each holding's remaining share not claimed by any goal. */
export function unassignedSlice(holdings: Holding[], allocations: GoalAllocations): Holding[] {
  const rest: Holding[] = [];
  for (const h of holdings) {
    const splits = allocations[h.id];
    const claimed = splits ? splits.reduce((s, sp) => s + sp.pct, 0) : 0;
    const f = Math.max(0, (100 - claimed) / 100);
    if (f <= 0) continue;
    const scaled: Holding = {
      ...h,
      currentValue: h.currentValue * f,
      investedAmount: h.investedAmount * f,
      unrealizedGain: h.unrealizedGain * f,
      unrealizedGainPct: h.investedAmount > 0 ? (h.unrealizedGain * f) / (h.investedAmount * f) * 100 : 0,
    };
    if (h.units !== undefined) scaled.units = h.units * f;
    rest.push(scaled);
  }
  return rest;
}

export type GoalState = 'UNFUNDED' | 'ACTIVE' | 'DATE_REACHED';

export interface GoalSummary {
  goalId: string;
  state: GoalState;
  valueNow: number;
  fundedPct: number;
  yearsLeft: number;
  requiredReturnPct: number | null;
  currentMix: BucketMix;
  currentReturnPct: number;
  currentStatus: GoalStatus | null;
  targetMix: BucketMix;
  afterReturnPct: number;
  afterStatus: GoalStatus | null;
}

function normalisePct(v: BucketMix): BucketMix {
  const total = v.equity + v.debt + v.gold + v.cash;
  if (total <= 0) return { equity: 0, debt: 0, gold: 0, cash: 0 };
  const p = (x: number) => Math.round((x / total) * 100);
  const mix: BucketMix = { equity: p(v.equity), debt: p(v.debt), gold: p(v.gold), cash: p(v.cash) };
  const remainder = 100 - (mix.equity + mix.debt + mix.gold + mix.cash);
  mix.debt += remainder;
  return mix;
}

export function summarizeGoal(
  goal: Goal,
  holdings: Holding[],
  allocations: GoalAllocations,
  today: string
): GoalSummary {
  const yl = yearsLeft(goal, today);
  const slice = goalSlice(holdings, allocations, goal.id);
  const valueNow = slice.reduce((s, h) => s + Math.max(0, h.currentValue), 0);
  const fundedPct = goal.targetAmount > 0 ? Math.round((valueNow / goal.targetAmount) * 100) : 0;
  const currentMix = normalisePct(bucketValues(slice));
  const targetMix = goalTargetMix(goal.risk, yl);
  const currentReturnPct = expectedReturnPct(currentMix);
  const afterReturnPct = expectedReturnPct(targetMix);

  if (yl <= 0) {
    return {
      goalId: goal.id,
      state: 'DATE_REACHED',
      valueNow,
      fundedPct,
      yearsLeft: yl,
      requiredReturnPct: null,
      currentMix,
      currentReturnPct,
      currentStatus: null,
      targetMix,
      afterReturnPct,
      afterStatus: null,
    };
  }
  if (valueNow <= 0) {
    return {
      goalId: goal.id,
      state: 'UNFUNDED',
      valueNow,
      fundedPct,
      yearsLeft: yl,
      requiredReturnPct: null,
      currentMix,
      currentReturnPct,
      currentStatus: null,
      targetMix,
      afterReturnPct,
      afterStatus: null,
    };
  }
  const required = requiredReturnPct(valueNow, goal.targetAmount, yl);
  return {
    goalId: goal.id,
    state: 'ACTIVE',
    valueNow,
    fundedPct,
    yearsLeft: yl,
    requiredReturnPct: required,
    currentMix,
    currentReturnPct,
    currentStatus: required !== null ? statusFor(currentReturnPct, required) : null,
    targetMix,
    afterReturnPct,
    afterStatus: required !== null ? statusFor(afterReturnPct, required) : null,
  };
}
