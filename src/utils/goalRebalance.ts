/**
 * Per-goal rebalancing: run the existing diversification engine on the
 * goal's slice of the ledger with the goal's target mix, and detect move
 * conflicts between goals that share a holding. Per-goal moves are advice
 * for that goal; they are not netted across goals (spec 6.4).
 */
import type { Goal, GoalAllocations } from '../types/goals.ts';
import type { Holding } from '../types/wealth.ts';
import type {
  AllocationProfileAnalysis,
  LiveMarketBenchmarks,
  SmartDiversificationPlan,
  SmartDiversificationPreferences,
} from './smartDiversification.ts';
import {
  classifyHoldingBucket,
  generateSmartDiversificationPlans,
} from './smartDiversification.ts';
import { goalTargetMix, yearsLeft } from './goalPlanning.ts';
import { goalSlice } from './goalSummary.ts';

const PRESET_BY_RISK = { LOW: 'CONSERVATIVE', MEDIUM: 'BALANCED', HIGH: 'GROWTH' } as const;

export type GoalRebalanceResult = {
  analysis: AllocationProfileAnalysis;
  plans: SmartDiversificationPlan[];
};

export function goalRebalance(
  goal: Goal,
  holdings: Holding[],
  allocations: GoalAllocations,
  today: string,
  prefs: Omit<SmartDiversificationPreferences, 'goal' | 'targetMix' | 'targetLabel'>,
  benchmarks: LiveMarketBenchmarks | null
): GoalRebalanceResult {
  const slice = goalSlice(holdings, allocations, goal.id);
  const yl = yearsLeft(goal, today);
  const targetMix = goalTargetMix(goal.risk, yl);
  return generateSmartDiversificationPlans(
    slice,
    {
      ...prefs,
      // `goal` is required by the type but unused when targetMix is present.
      goal: PRESET_BY_RISK[goal.risk],
      targetMix,
      targetLabel: goal.name,
    },
    benchmarks
  );
}

export interface MoveConflict {
  holdingId: string;
  sellingGoalId: string;
  wantingGoalId: string;
}

/**
 * Flags holdings shared by two goals where one goal's plans sell from the
 * holding (its bucket) while the other goal is underweight that same bucket
 * (gapPct > 0). The user decides; nothing is netted.
 */
export function findMoveConflicts(
  goals: Goal[],
  allocations: GoalAllocations,
  results: Record<string, GoalRebalanceResult>
): MoveConflict[] {
  void goals;
  const conflicts: MoveConflict[] = [];
  for (const [holdingId, splits] of Object.entries(allocations)) {
    if (splits.length < 2) continue;
    const sharing = splits.map((sp) => sp.goalId);
    for (const sellerId of sharing) {
      const seller = results[sellerId];
      if (!seller) continue;
      // Find the plan that sells from this holding; its sliced source keeps
      // the original category/name, which determines the bucket.
      const plan = seller.plans.find((p) => p.sourceHolding.id === holdingId);
      if (!plan) continue;
      const bucket = classifyHoldingBucket(plan.sourceHolding);
      for (const wanterId of sharing) {
        if (wanterId === sellerId) continue;
        const wanter = results[wanterId];
        if (!wanter) continue;
        if (wanter.analysis.gapPct[bucket] > 0) {
          conflicts.push({ holdingId, sellingGoalId: sellerId, wantingGoalId: wanterId });
        }
      }
    }
  }
  return conflicts;
}
