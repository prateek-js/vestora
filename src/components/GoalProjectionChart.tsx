import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Goal, GoalsState } from '../types/goals.ts';
import type { Holding } from '../types/wealth.ts';
import { formatCurrency, formatPercent } from '../utils/currency';
import { BUCKET_RETURN_PCT, requiredReturnPct, yearsLeft } from '../utils/goalPlanning.ts';
import {
  portfolioProjectionInputs,
  projectSeries,
  type ProjectionPoint,
} from '../utils/goalProjection.ts';
import { summarizeGoal } from '../utils/goalSummary.ts';
import type { DiversificationGoal } from '../utils/smartDiversification.ts';

interface GoalProjectionChartProps {
  holdings: Holding[];
  goals: GoalsState;
  today: string;
  generalPreset: DiversificationGoal;
  /** Which projection to draw: the whole portfolio or one goal. */
  view: 'portfolio' | { goalId: string };
}

const CHART_HEIGHT = 240;

/**
 * Projected absolute return, as-is versus after rebalancing. Whole portfolio
 * plots return % against invested amount; a single goal plots ₹ value with a
 * dashed target line (toggle to return %). Estimates only — never promises.
 */
export const GoalProjectionChart: React.FC<GoalProjectionChartProps> = ({
  holdings,
  goals,
  today,
  generalPreset,
  view,
}) => {
  const [mode, setMode] = useState<'value' | 'return'>('value');

  const goal = view === 'portfolio' ? null : goals.goals.find((g) => g.id === view.goalId) ?? null;

  const portfolioInputs = useMemo(
    () =>
      view === 'portfolio'
        ? portfolioProjectionInputs(holdings, goals, today, generalPreset)
        : null,
    [view, holdings, goals, today, generalPreset]
  );

  const series = useMemo<ProjectionPoint[]>(() => {
    if (view === 'portfolio' && portfolioInputs) {
      return projectSeries(portfolioInputs);
    }
    if (goal) {
      const summary = summarizeGoal(goal, holdings, goals.allocations, today);
      if (summary.state !== 'ACTIVE') return [];
      const yl = Math.min(Math.max(summary.yearsLeft, 0), 30);
      return projectSeries({
        baseValue: summary.valueNow,
        costBase: summary.valueNow,
        asIsReturnPct: summary.currentReturnPct,
        afterReturnPct: summary.afterReturnPct,
        years: yl,
      });
    }
    return [];
  }, [view, portfolioInputs, goal, holdings, goals, today]);

  const unfunded = goal !== null && (series.length === 0 || series.every((p) => p.asIsValue === 0));

  const summaryText = useMemo(() => {
    if (view === 'portfolio' && portfolioInputs) {
      const last = series[series.length - 1];
      if (!last) return '';
      return `In ${Math.round(portfolioInputs.years)} years at assumed returns: about ${formatCurrency(last.asIsValue, { compact: true })} as-is, ${formatCurrency(last.afterValue, { compact: true })} after rebalancing.`;
    }
    if (goal) {
      const last = series[series.length - 1];
      if (!last) return '';
      return `In ${Math.max(0, Math.round(yearsLeft(goal, today)))} years at assumed returns: about ${formatCurrency(last.asIsValue, { compact: true })} as-is, ${formatCurrency(last.afterValue, { compact: true })} after rebalancing, against a target of ${formatCurrency(goal.targetAmount, { compact: true })}.`;
    }
    return '';
  }, [view, portfolioInputs, series, goal, today]);

  // Single-goal mode: dashed target line. In ₹ Value mode it is the flat
  // target amount; in Return % mode the constant target ÷ value now − 1
  // (spec 6.6). Absent when there is no meaningful base (unfunded goal).
  const targetLineData = useMemo(() => {
    if (view === 'portfolio' || !goal) return [];
    const valueNow = series[0]?.asIsValue ?? 0;
    if (valueNow <= 0) return [];
    if (mode === 'value') {
      const yl = Math.min(Math.max(yearsLeft(goal, today), 0), 30);
      return Array.from({ length: Math.ceil(yl) + 1 }, (_, year) => ({
        year,
        target: goal.targetAmount,
      }));
    }
    const required = requiredReturnPct(valueNow, goal.targetAmount, yearsLeft(goal, today));
    if (required === null) return [];
    const yl = Math.min(Math.max(yearsLeft(goal, today), 0), 30);
    return Array.from({ length: Math.ceil(yl) + 1 }, (_, year) => ({
      year,
      target: (goal.targetAmount / valueNow - 1) * 100,
    }));
  }, [view, goal, mode, series, today]);

  const data = useMemo(() => {
    return series.map((p) => ({
      year: p.year,
      asIs: mode === 'value' ? p.asIsValue : p.asIsReturnPct,
      after: mode === 'value' ? p.afterValue : p.afterReturnPct,
      ...(targetLineData.length > 0 ? { target: targetLineData.find((t) => t.year === p.year)?.target } : {}),
    }));
  }, [series, mode, targetLineData]);

  if (view !== 'portfolio' && unfunded) {
    return (
      <div className="border border-level/50 rounded-xl bg-paper p-4">
        <h3 className="text-sm font-semibold text-ink">Projection</h3>
        <p className="text-xs text-ink/70 mt-2">Link holdings to start tracking.</p>
      </div>
    );
  }

  const valueTick = (v: number) => formatCurrency(v, { compact: true });

  return (
    <div className="border border-level/50 rounded-xl bg-paper p-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h3 className="text-sm font-semibold text-ink">
          {view === 'portfolio' ? 'Whole portfolio' : goal?.name} — projected
        </h3>
        <div className="flex gap-1" role="group" aria-label="Projection units">
          {(['value', 'return'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              aria-pressed={mode === m}
              className={`px-2 py-1 text-2xs font-mono font-semibold rounded-md transition-colors ${
                mode === m ? 'bg-ink text-paper' : 'text-ink/70 hover:text-ink'
              }`}
            >
              {m === 'value' ? '₹ Value' : 'Return %'}
            </button>
          ))}
        </div>
      </div>

      <div className="h-[240px] w-full mt-2">
        <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
          <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#D8E0EA" vertical={false} />
            <XAxis
              dataKey="year"
              tick={{ fontSize: 11, fill: '#5B6B7C' }}
              tickFormatter={(y: number) => `${y}y`}
              stroke="#D8E0EA"
            />
            <YAxis
              tick={{ fontSize: 11, fill: '#5B6B7C' }}
              tickFormatter={mode === 'value' ? valueTick : (v: number) => `${Math.round(v)}%`}
              stroke="#D8E0EA"
              width={64}
            />
            <Tooltip
              formatter={(value) =>
                mode === 'value'
                  ? formatCurrency(Number(value), { compact: true })
                  : formatPercent(Number(value))
              }
              labelFormatter={(y) => `Year ${y}`}
            />
            <Line type="monotone" dataKey="asIs" name="As-is" stroke="#5B6B7C" strokeWidth={2} dot={false} />
            <Line type="monotone" dataKey="after" name="After rebalancing" stroke="#02A26D" strokeWidth={2} dot={false} />
            {targetLineData.length > 0 && (
              <Line type="monotone" dataKey="target" name="Goal target" stroke="#B45309" strokeWidth={1.5} strokeDasharray="6 4" dot={false} />
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>

      <p className="text-2xs text-ink/60 mt-1">{summaryText}</p>
      <p className="text-2xs text-ink/60 mt-1">
        Estimates use assumed returns by asset type (equity {BUCKET_RETURN_PCT.equity}%, debt{' '}
        {BUCKET_RETURN_PCT.debt}%, gold {BUCKET_RETURN_PCT.gold}%, cash {BUCKET_RETURN_PCT.cash}%).
        They are not promises.
      </p>
      {view === 'portfolio' && portfolioInputs && !portfolioInputs.costBasisReliable && (
        <p className="text-2xs text-amber-700 mt-1">
          Some holdings have unknown cost — showing absolute return from value now instead of invested amount.
        </p>
      )}
    </div>
  );
};
