import React, { useState } from 'react';
import { Link2, X } from 'lucide-react';
import type { Goal, GoalSplit } from '../types/goals.ts';
import type { Holding } from '../types/wealth.ts';

interface HoldingGoalControlProps {
  holding: Holding;
  goals: Goal[];
  splits: GoalSplit[];
  onChange: (splits: GoalSplit[]) => { ok: true } | { ok: false; error: string };
}

/**
 * One ledger row's goal link: a Goal select (single 100% assignment) plus an
 * optional percent-split editor. Hidden entirely when there are no goals, so
 * the ledger is unchanged for users without them.
 */
export const HoldingGoalControl: React.FC<HoldingGoalControlProps> = ({
  holding,
  goals,
  splits,
  onChange,
}) => {
  const [splitting, setSplitting] = useState(false);
  const [error, setError] = useState('');

  if (goals.length === 0) return null;

  // Select value: the single goal at 100%, '__split' when several, ''
  // when unassigned. Selecting '__split' is a no-op that just opens the
  // split editor — it never submits a split.
  const isSplit = splits.length > 1 || (splits.length === 1 && splits[0].pct < 100);
  const single = splits.length === 1 && splits[0].pct >= 100 ? splits[0].goalId : isSplit ? '__split' : '';

  const apply = (next: GoalSplit[]) => {
    const result = onChange(next);
    setError(result.ok ? '' : result.error);
  };

  const total = splits.reduce((s, sp) => s + sp.pct, 0);

  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
      <label className="inline-flex items-center gap-1 text-2xs text-ink/60">
        <Link2 className="w-3 h-3 shrink-0" aria-hidden />
        <span className="sr-only">{`Goal for ${holding.name}`}</span>
        <select
          value={single}
          onChange={(e) => {
            const goalId = e.target.value;
            if (goalId === '__split') {
              setSplitting(true);
              return;
            }
            apply(goalId === '' ? [] : [{ goalId, pct: 100 }]);
            setSplitting(false);
          }}
          className="max-w-[9rem] truncate rounded-md border border-level/50 bg-paper px-1.5 py-0.5 text-2xs text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
        >
          <option value="">Unassigned</option>
          {isSplit && <option value="__split">Split across goals</option>}
          {goals.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
      </label>
      {(splits.length > 0 || splitting) && (
        <button
          type="button"
          onClick={() => setSplitting((v) => !v)}
          aria-expanded={splitting}
          className="text-2xs font-medium text-emerald-700 hover:text-emerald-800 underline-offset-2 hover:underline"
        >
          {splitting ? 'Hide split' : 'Split'}
        </button>
      )}
      {!splitting && splits.length === 0 && goals.length > 0 && (
        <button
          type="button"
          onClick={() => setSplitting(true)}
          className="text-2xs font-medium text-ink/50 hover:text-ink underline-offset-2 hover:underline"
        >
          Split
        </button>
      )}

      {error && (
        <span role="alert" className="text-2xs text-rose-700">
          {error}
        </span>
      )}

      {splitting && (
        <div className="w-full mt-1 rounded-lg border border-level/50 bg-mist/60 p-2">
          {goals.map((g) => {
            const current = splits.find((sp) => sp.goalId === g.id);
            return (
              <label key={g.id} className="flex items-center gap-2 py-0.5">
                <span className="text-2xs text-ink/70 flex-1 truncate">{g.name}</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={100}
                  value={current ? String(current.pct) : ''}
                  placeholder="0"
                  onChange={(e) => {
                    const raw = e.target.value;
                    const pct = raw === '' ? 0 : Number(raw);
                    const others = splits.filter((sp) => sp.goalId !== g.id);
                    const next = pct > 0 ? [...others, { goalId: g.id, pct }].sort(
                      (a, b) => goals.findIndex((g2) => g2.id === a.goalId) - goals.findIndex((g2) => g2.id === b.goalId)
                    ) : others;
                    apply(next);
                  }}
                  className="w-16 rounded-md border border-level/50 bg-paper px-1.5 py-0.5 text-2xs text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
                  aria-label={`Percent of ${holding.name} toward ${g.name}`}
                />
                <span className="text-2xs text-ink/50">%</span>
              </label>
            );
          })}
          <p className={`text-2xs mt-1 ${total > 100 ? 'text-rose-700' : 'text-ink/50'}`}>
            Total {total}% {total > 100 ? '— more than 100' : total < 100 ? `— ${100 - total}% stays unassigned` : '— fully assigned'}
          </p>
          <button
            type="button"
            onClick={() => {
              apply([]);
              setSplitting(false);
            }}
            className="mt-1 inline-flex items-center gap-1 text-2xs text-ink/60 hover:text-ink"
          >
            <X className="w-3 h-3" />
            Clear all
          </button>
        </div>
      )}
    </div>
  );
};
