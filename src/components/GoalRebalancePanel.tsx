import React, { useMemo } from 'react';
import { ArrowRight, X } from 'lucide-react';
import type { Goal } from '../types/goals.ts';
import { formatCurrency, formatPercent } from '../utils/currency';
import { goalRebalance, type GoalRebalanceResult, type MoveConflict } from '../utils/goalRebalance.ts';
import type { LiveMarketBenchmarks, SmartDiversificationPlan, SmartDiversificationPreferences } from '../utils/smartDiversification.ts';
import type { GoalAllocations } from '../types/goals.ts';
import type { Holding } from '../types/wealth.ts';

interface GoalRebalancePanelProps {
  goal: Goal;
  holdings: Holding[];
  allocations: GoalAllocations;
  today: string;
  prefs: Omit<SmartDiversificationPreferences, 'goal' | 'targetMix' | 'targetLabel'>;
  benchmarks: LiveMarketBenchmarks | null;
  conflicts: MoveConflict[];
  goalNames: Record<string, string>;
  onClose: () => void;
  onOpenPlan: (plan: SmartDiversificationPlan) => void;
}

const BUCKET_LABELS: Record<string, string> = {
  equity: 'Equity',
  debt: 'Debt',
  gold: 'Gold',
  cash: 'Cash',
};

/**
 * Per-goal rebalance advice: current vs target mix and concrete plans from
 * the shared engine. Conflicts are surfaced, never netted — the user decides.
 */
export const GoalRebalancePanel: React.FC<GoalRebalancePanelProps> = ({
  goal,
  holdings,
  allocations,
  today,
  prefs,
  benchmarks,
  conflicts,
  goalNames,
  onClose,
  onOpenPlan,
}) => {
  const result: GoalRebalanceResult = useMemo(
    () => goalRebalance(goal, holdings, allocations, today, prefs, benchmarks),
    [goal, holdings, allocations, today, prefs, benchmarks]
  );
  const { analysis, plans } = result;

  const conflictsForThisGoal = conflicts.filter((c) => c.sellingGoalId === goal.id || c.wantingGoalId === goal.id);

  return (
    <div className="border border-level/50 rounded-xl bg-paper p-4" aria-label={`Rebalance plan for ${goal.name}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-ink">Rebalance for {goal.name}</h3>
          <p className="text-2xs text-ink/60 mt-0.5">
            {benchmarks ? 'Uses live market benchmarks.' : 'Uses fallback return rates (live benchmarks unavailable).'}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close rebalance panel"
          className="p-1.5 text-ink/60 hover:text-ink rounded-md hover:bg-ink/5 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {(['equity', 'debt', 'gold', 'cash'] as const).map((b) => (
          <div key={b} className="rounded-lg border border-level/40 p-2">
            <p className="text-2xs text-ink/60">{BUCKET_LABELS[b]}</p>
            <p className="text-xs text-ink font-mono">
              {analysis.currentPct[b]}% <ArrowRight className="w-3 h-3 inline" aria-hidden />{' '}
              {analysis.targetPct[b]}%
            </p>
            <p className={`text-2xs ${analysis.gapPct[b] > 0 ? 'text-amber-700' : analysis.gapPct[b] < 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
              {analysis.gapPct[b] > 0 ? `+${analysis.gapPct[b]}% under` : analysis.gapPct[b] < 0 ? `${analysis.gapPct[b]}% over` : 'On target'}
            </p>
          </div>
        ))}
      </div>

      {conflictsForThisGoal.length > 0 && (
        <div className="mt-3 rounded-lg border border-amber-500/40 bg-amber-500/5 p-2.5">
          <p className="text-2xs font-semibold text-amber-700">Shared holdings</p>
          {conflictsForThisGoal.map((c) => {
            const other = c.sellingGoalId === goal.id ? c.wantingGoalId : c.sellingGoalId;
            const holdingName = holdings.find((h) => h.id === c.holdingId)?.name ?? 'A shared holding';
            return (
              <p key={`${c.holdingId}-${other}`} className="text-2xs text-ink/70 mt-1">
                {holdingName} also funds {goalNames[other] ?? 'another goal'}, which suggests the opposite move.
              </p>
            );
          })}
        </div>
      )}

      {plans.length === 0 ? (
        <p className="text-xs text-ink/70 mt-3">
          No moves suggested — this goal&apos;s slice already fits its target mix, or nothing is linked to it yet.
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {plans.map((plan) => (
            <li key={plan.id} className="rounded-lg border border-level/40 p-2.5">
              <p className="text-xs font-semibold text-ink">{plan.title}</p>
              <p className="text-2xs text-ink/70 mt-1">{plan.rationale}</p>
              <p className="text-2xs text-ink mt-1 font-mono">
                Move {formatCurrency(plan.moveAmountInBase, { compact: true })} from {plan.sourceHolding.name}
              </p>
              <button
                type="button"
                onClick={() => onOpenPlan(plan)}
                className="mt-1.5 px-2 py-1 text-2xs font-semibold text-paper bg-ink rounded-md hover:bg-ink/90 transition-colors"
              >
                Open in Rebalance
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="text-2xs text-ink/60 mt-3">
        Estimates use assumed returns by asset type. They are not promises.
      </p>
    </div>
  );
};
