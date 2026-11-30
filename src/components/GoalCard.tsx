import React from 'react';
import { AlertTriangle, CheckCircle2, Clock, Pencil, Shuffle, TrendingUp } from 'lucide-react';
import { formatCurrency, formatPercent } from '../utils/currency';
import type { GoalSummary } from '../utils/goalSummary.ts';
import type { Goal } from '../types/goals.ts';

interface GoalCardProps {
  goal: Goal;
  summary: GoalSummary;
  onEdit: () => void;
  onDelete: () => void;
  onRebalance: () => void;
}

const STATUS_BADGE: Record<string, { label: string; icon: React.ReactNode; className: string }> = {
  ON_TRACK: {
    label: 'On track',
    icon: <CheckCircle2 className="w-3.5 h-3.5" />,
    className: 'text-emerald-700 bg-emerald-700/10',
  },
  CLOSE: {
    label: 'Close',
    icon: <Clock className="w-3.5 h-3.5" />,
    className: 'text-amber-700 bg-amber-500/10',
  },
  BEHIND: {
    label: 'Behind',
    icon: <AlertTriangle className="w-3.5 h-3.5" />,
    className: 'text-rose-700 bg-rose-500/10',
  },
};

function StatusBadge({ status }: { status: 'ON_TRACK' | 'CLOSE' | 'BEHIND' }) {
  const badge = STATUS_BADGE[status];
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-2xs font-semibold ${badge.className}`}
    >
      {badge.icon}
      {badge.label}
    </span>
  );
}

/** One goal's tracking card: funding, required vs expected returns, actions. */
export const GoalCard: React.FC<GoalCardProps> = ({
  goal,
  summary,
  onEdit,
  onDelete,
  onRebalance,
}) => {
  const yearsLabel = Math.max(0, Math.round(summary.yearsLeft));

  return (
    <article
      className="border border-level/50 rounded-xl p-4 bg-paper"
      aria-label={`Goal: ${goal.name}`}
    >
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div>
          <h3 className="text-sm font-semibold text-ink">{goal.name}</h3>
          <p className="text-xs text-ink/70 mt-0.5">
            {formatCurrency(goal.targetAmount, { compact: true })} in {yearsLabel} yr
            {yearsLabel === 1 ? '' : 's'}
          </p>
        </div>
        {summary.currentStatus && <StatusBadge status={summary.currentStatus} />}
      </div>

      {summary.state === 'UNFUNDED' && (
        <p className="text-xs text-ink/70 mt-3">Link holdings to start tracking.</p>
      )}

      {summary.state === 'DATE_REACHED' && (
        <p className="text-xs text-ink/70 mt-3">
          Goal date reached — {summary.fundedPct}% funded. Edit the goal to set a new date.
        </p>
      )}

      {summary.state === 'ACTIVE' && (
        <div className="mt-3 space-y-1.5">
          <p className="text-xs text-ink">
            Now {formatCurrency(summary.valueNow, { compact: true })} ·{' '}
            {summary.fundedPct}% funded · needs {Math.abs(summary.requiredReturnPct ?? 0).toFixed(2)}%/yr (target in today's rupees, not inflation-adjusted)
          </p>
          <p className="text-xs text-ink/70 flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5 shrink-0" />
            Today&apos;s mix ~{formatPercent(summary.currentReturnPct)}/yr → after rebalancing ~
            {formatPercent(summary.afterReturnPct)}/yr
          </p>
          <div className="h-1.5 rounded-full bg-ink/10 overflow-hidden" role="presentation">
            <div
              className="h-full bg-emerald-700"
              style={{ width: `${Math.min(100, summary.fundedPct)}%` }}
            />
          </div>
        </div>
      )}

      <div className="flex gap-2 mt-4 flex-wrap">
        {summary.state === 'ACTIVE' && (
          <button
            type="button"
            onClick={onRebalance}
            className="px-2.5 py-1.5 text-xs font-semibold text-paper bg-ink rounded-lg hover:bg-ink/90 transition-colors inline-flex items-center gap-1"
          >
            <Shuffle className="w-3.5 h-3.5" />
            Rebalance for this goal
          </button>
        )}
        <button
          type="button"
          onClick={onEdit}
          className="px-2.5 py-1.5 text-xs font-medium text-ink/70 hover:text-ink rounded-lg hover:bg-ink/5 transition-colors inline-flex items-center gap-1"
        >
          <Pencil className="w-3.5 h-3.5" />
          Edit goal
        </button>
        <button
          type="button"
          onClick={onDelete}
          className="px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:text-rose-800 rounded-lg hover:bg-rose-500/10 transition-colors"
        >
          Delete
        </button>
      </div>
    </article>
  );
};
