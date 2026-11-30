import React, { useMemo, useState } from 'react';
import { Plus, Target } from 'lucide-react';
import type { Goal, GoalsState } from '../types/goals.ts';
import type { Holding } from '../types/wealth.ts';
import type { GoalInput } from '../utils/goalState.ts';
import { summarizeGoal, type GoalSummary } from '../utils/goalSummary.ts';
import type { LiveMarketBenchmarks, SmartDiversificationPreferences } from '../utils/smartDiversification.ts';
import type { MoveConflict, GoalRebalanceResult } from '../utils/goalRebalance.ts';
import { GoalCard } from './GoalCard';
import { GoalForm } from './GoalForm';
import { GoalProjectionChart } from './GoalProjectionChart';
import { GoalRebalancePanel } from './GoalRebalancePanel';

interface GoalsTabProps {
  goals: GoalsState;
  holdings: Holding[];
  today: string;
  /** Preferences shared by every goal rebalance run (tax slab, home loan). */
  rebalancePrefs: Omit<SmartDiversificationPreferences, 'goal' | 'targetMix' | 'targetLabel'>;
  benchmarks: LiveMarketBenchmarks | null;
  conflicts: MoveConflict[];
  /** Results cache from App so runs survive re-renders. */
  rebalanceResults: Record<string, GoalRebalanceResult>;
  onAdd: (input: GoalInput) => void;
  onUpdate: (id: string, input: GoalInput) => void;
  onDelete: (id: string) => void;
  /** Opens the per-goal rebalance panel. */
  onRebalance: (goalId: string) => void;
  /** Hands a plan's source holding to the whole-portfolio Rebalance tab. */
  onOpenPlanInRebalance: (sourceHoldingId: string) => void;
  /** Which projection view is selected ('portfolio' or one goal id). */
  projectionView: 'portfolio' | { goalId: string };
  onProjectionViewChange: (view: 'portfolio' | { goalId: string }) => void;
}

type DialogState =
  | { kind: 'closed' }
  | { kind: 'add' }
  | { kind: 'edit'; goal: Goal }
  | { kind: 'delete'; goal: Goal };

/**
 * Goal-based planning view: one card per goal, add/edit/delete with
 * confirmation, and an estimate note on every projected figure.
 */
export const GoalsTab: React.FC<GoalsTabProps> = ({
  goals,
  holdings,
  today,
  rebalancePrefs,
  benchmarks,
  conflicts,
  rebalanceResults,
  onAdd,
  onUpdate,
  onDelete,
  onRebalance,
  onOpenPlanInRebalance,
  projectionView,
  onProjectionViewChange,
}) => {
  const [dialog, setDialog] = useState<DialogState>({ kind: 'closed' });
  const [openRebalanceGoalId, setOpenRebalanceGoalId] = useState<string | null>(null);

  const summaries: { goal: Goal; summary: GoalSummary }[] = goals.goals.map((g) => ({
    goal: g,
    summary: summarizeGoal(g, holdings, goals.allocations, today),
  }));

  const goalNames = useMemo(
    () => Object.fromEntries(goals.goals.map((g) => [g.id, g.name])),
    [goals.goals]
  );
  const openRebalanceGoal = openRebalanceGoalId ? goals.goals.find((g) => g.id === openRebalanceGoalId) ?? null : null;

  // A deleted goal must not leave the chart pointed at a missing view.
  const effectiveView =
    projectionView !== 'portfolio' && !goals.goals.some((g) => g.id === projectionView.goalId)
      ? 'portfolio'
      : projectionView;

  return (
    <section aria-label="Goal-based planning" className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h2 className="text-base font-semibold text-ink inline-flex items-center gap-2">
            <Target className="w-4 h-4 text-emerald-700" />
            Goals
          </h2>
          <p className="text-xs text-ink/70 mt-0.5 max-w-prose">
            Say what your money is for. Each goal gets its own target mix, progress tracking and
            rebalancing.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setDialog({ kind: 'add' })}
          className="px-3 py-1.5 text-xs font-semibold text-paper bg-ink rounded-lg hover:bg-ink/90 transition-colors inline-flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" />
          Add a goal
        </button>
      </div>

      {summaries.length === 0 ? (
        <div className="border border-level/50 rounded-xl p-6 text-center bg-paper">
          <Target className="w-8 h-8 text-ink/30 mx-auto" aria-hidden />
          <h3 className="text-sm font-semibold text-ink mt-3">No goals yet</h3>
          <p className="text-xs text-ink/70 mt-1 max-w-md mx-auto">
            A goal is optional. Name what you are saving for, how much you need and by when —
            Vestora then tracks progress and rebalances toward it. Without goals everything works
            as it does today.
          </p>
          <button
            type="button"
            onClick={() => setDialog({ kind: 'add' })}
            className="mt-4 px-3 py-1.5 text-xs font-semibold text-paper bg-ink rounded-lg hover:bg-ink/90 transition-colors inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            Add a goal
          </button>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {summaries.map(({ goal, summary }) => (
            <GoalCard
              key={goal.id}
              goal={goal}
              summary={summary}
              onEdit={() => setDialog({ kind: 'edit', goal })}
              onDelete={() => setDialog({ kind: 'delete', goal })}
              onRebalance={() => {
                setOpenRebalanceGoalId(goal.id);
                onRebalance(goal.id);
              }}
            />
          ))}
        </div>
      )}

      <p className="text-2xs text-ink/60">
        Estimates use assumed returns by asset type. They are not promises.
      </p>

      <div className="space-y-3">
        <div className="flex items-center gap-2 flex-wrap" role="group" aria-label="Projection view">
          <span className="text-2xs font-medium text-ink/70">Projection:</span>
          <button
            type="button"
            onClick={() => onProjectionViewChange('portfolio')}
            aria-pressed={effectiveView === 'portfolio'}
            className={`px-2.5 py-1 text-2xs font-mono font-semibold rounded-md transition-colors ${
              effectiveView === 'portfolio' ? 'bg-ink text-paper' : 'text-ink/70 hover:text-ink'
            }`}
          >
            Whole portfolio
          </button>
          {summaries
            .filter(({ summary }) => summary.state === 'ACTIVE')
            .map(({ goal }) => (
              <button
                key={goal.id}
                type="button"
                onClick={() => onProjectionViewChange({ goalId: goal.id })}
                aria-pressed={
                  effectiveView !== 'portfolio' && effectiveView.goalId === goal.id
                }
                className={`px-2.5 py-1 text-2xs font-mono font-semibold rounded-md transition-colors max-w-[10rem] truncate ${
                  effectiveView !== 'portfolio' && effectiveView.goalId === goal.id
                    ? 'bg-ink text-paper'
                    : 'text-ink/70 hover:text-ink'
                }`}
              >
                {goal.name}
              </button>
            ))}
        </div>
        <GoalProjectionChart
          holdings={holdings}
          goals={goals}
          today={today}
          generalPreset="BALANCED"
          view={effectiveView}
        />
      </div>

      {openRebalanceGoal && (
        <GoalRebalancePanel
          goal={openRebalanceGoal}
          holdings={holdings}
          allocations={goals.allocations}
          today={today}
          prefs={rebalancePrefs}
          benchmarks={benchmarks}
          conflicts={conflicts}
          goalNames={goalNames}
          onClose={() => setOpenRebalanceGoalId(null)}
          onOpenPlan={(plan) => onOpenPlanInRebalance(plan.sourceHolding.id)}
        />
      )}

      {dialog.kind === 'add' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4" role="presentation">
          <div
            className="bg-paper rounded-xl border border-level/50 shadow-lg w-full max-w-md p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Add a goal"
          >
            <GoalForm
              onSubmit={(input) => {
                onAdd(input);
                setDialog({ kind: 'closed' });
              }}
              onCancel={() => setDialog({ kind: 'closed' })}
            />
          </div>
        </div>
      )}

      {dialog.kind === 'edit' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4" role="presentation">
          <div
            className="bg-paper rounded-xl border border-level/50 shadow-lg w-full max-w-md p-4"
            role="dialog"
            aria-modal="true"
            aria-label={`Edit goal ${dialog.goal.name}`}
          >
            <GoalForm
              initial={dialog.goal}
              onSubmit={(input) => {
                onUpdate(dialog.goal.id, input);
                setDialog({ kind: 'closed' });
              }}
              onCancel={() => setDialog({ kind: 'closed' })}
            />
          </div>
        </div>
      )}

      {dialog.kind === 'delete' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4" role="presentation">
          <div
            className="bg-paper rounded-xl border border-level/50 shadow-lg w-full max-w-sm p-4"
            role="alertdialog"
            aria-label={`Delete goal ${dialog.goal.name}`}
          >
            <h3 className="text-sm font-semibold text-ink">Delete this goal?</h3>
            <p className="text-xs text-ink/70 mt-1">
              “{dialog.goal.name}” will be removed. Holdings linked to it stay — their money
              becomes unassigned. This cannot be undone.
            </p>
            <div className="flex gap-2 justify-end mt-4">
              <button
                type="button"
                onClick={() => setDialog({ kind: 'closed' })}
                className="px-3 py-1.5 text-xs font-medium text-ink/70 hover:text-ink rounded-lg hover:bg-ink/5 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDelete(dialog.goal.id);
                  setDialog({ kind: 'closed' });
                }}
                className="px-3 py-1.5 text-xs font-semibold text-paper bg-rose-700 rounded-lg hover:bg-rose-800 transition-colors"
              >
                Delete goal
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
