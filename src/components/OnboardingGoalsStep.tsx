import React, { useRef, useState } from 'react';
import { Plus, X } from 'lucide-react';
import type { GoalRisk } from '../types/goals.ts';
import { GOAL_NAME_MAX, validateGoalInput, type GoalInput } from '../utils/goalState.ts';
import { useDialogA11y } from '../utils/dialogA11y';

interface OnboardingGoalsStepProps {
  open: boolean;
  hasHoldings: boolean;
  onSubmit: (inputs: GoalInput[], assignAll: boolean) => void;
  onSkip: () => void;
}

const RISK_OPTIONS: { value: GoalRisk; label: string }[] = [
  { value: 'LOW', label: 'Low' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'HIGH', label: 'High' },
];

function blankDraft() {
  return { name: '', amount: '', years: '', risk: 'MEDIUM' as GoalRisk };
}

/**
 * Optional, skippable onboarding step: "What are you saving for?" Collects
 * zero or more goals (name, amount, years, risk). Offered once; Skip leaves
 * everything unchanged.
 */
export const OnboardingGoalsStep: React.FC<OnboardingGoalsStepProps> = ({
  open,
  hasHoldings,
  onSubmit,
  onSkip,
}) => {
  const [drafts, setDrafts] = useState([blankDraft()]);
  const [assignAll, setAssignAll] = useState(true);
  const [errors, setErrors] = useState<Record<number, string[]>>({});
  const dialogRef = useRef<HTMLDivElement>(null);
  const restoreFocusRef = useRef<HTMLElement>(null);

  useDialogA11y({ open, dialogRef, restoreFocusRef, onEscape: onSkip });

  if (!open) return null;

  const singleGoal = drafts.length === 1;

  const submit = () => {
    const inputs: GoalInput[] = [];
    const nextErrors: Record<number, string[]> = {};
    drafts.forEach((d, i) => {
      const input: GoalInput = {
        name: d.name,
        targetAmount: Number(d.amount),
        horizonYears: Number(d.years),
        risk: d.risk,
      };
      const v = validateGoalInput(input);
      if (v.valid) {
        inputs.push(input);
      } else {
        nextErrors[i] = v.errors;
      }
    });
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    if (inputs.length === 0) {
      onSkip();
      return;
    }
    onSubmit(inputs, singleGoal && hasHoldings && assignAll);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4" role="presentation">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="onboarding-goals-heading"
        className="bg-paper rounded-xl border border-level/50 shadow-lg w-full max-w-md p-4 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between">
          <h2 id="onboarding-goals-heading" className="text-sm font-semibold text-ink">
            What are you saving for?
          </h2>
          <button
            type="button"
            onClick={onSkip}
            aria-label="Skip goals step"
            className="p-1.5 text-ink/60 hover:text-ink rounded-md hover:bg-ink/5 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-xs text-ink/70 mt-1">
          Optional. Goals get their own tracking and rebalancing — skip and everything works as
          usual.
        </p>

        {drafts.map((d, i) => (
          <div key={i} className="mt-3 rounded-lg border border-level/50 p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-2xs font-semibold text-ink/70">
                {drafts.length > 1 ? `Goal ${i + 1}` : 'Your goal'}
              </p>
              {drafts.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    setDrafts((prev) => prev.filter((_, j) => j !== i));
                    setErrors((prev) => {
                      const next = { ...prev };
                      delete next[i];
                      return next;
                    });
                  }}
                  className="text-2xs text-ink/60 hover:text-rose-700"
                >
                  Remove
                </button>
              )}
            </div>
            {errors[i] && (
              <div role="alert" className="text-2xs text-rose-700 bg-rose-50 border border-rose-200 rounded-md p-1.5">
                {errors[i].map((e) => (
                  <p key={e}>{e}</p>
                ))}
              </div>
            )}
            <label className="block">
              <span className="text-2xs font-medium text-ink/70 block mb-1">Goal name</span>
              <input
                type="text"
                value={d.name}
                maxLength={GOAL_NAME_MAX + 1}
                onChange={(e) =>
                  setDrafts((prev) => prev.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))
                }
                placeholder="House down payment"
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-level/60 bg-paper text-ink placeholder:text-ink/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="text-2xs font-medium text-ink/70 block mb-1">Target (₹)</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  value={d.amount}
                  onChange={(e) =>
                    setDrafts((prev) => prev.map((x, j) => (j === i ? { ...x, amount: e.target.value } : x)))
                  }
                  placeholder="5000000"
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-level/60 bg-paper text-ink placeholder:text-ink/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
                />
              </label>
              <label className="block">
                <span className="text-2xs font-medium text-ink/70 block mb-1">In years</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={60}
                  value={d.years}
                  onChange={(e) =>
                    setDrafts((prev) => prev.map((x, j) => (j === i ? { ...x, years: e.target.value } : x)))
                  }
                  placeholder="8"
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-level/60 bg-paper text-ink placeholder:text-ink/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
                />
              </label>
            </div>
            <fieldset>
              <legend className="text-2xs font-medium text-ink/70 mb-1">Risk</legend>
              <div className="grid grid-cols-3 gap-1.5">
                {RISK_OPTIONS.map((opt) => (
                  <label
                    key={opt.value}
                    className={`text-center px-1.5 py-1.5 rounded-lg border cursor-pointer transition-colors ${
                      d.risk === opt.value ? 'border-emerald-700 bg-emerald-700/5' : 'border-level/60 hover:bg-ink/5'
                    }`}
                  >
                    <input
                      type="radio"
                      name={`goal-risk-${i}`}
                      checked={d.risk === opt.value}
                      onChange={() =>
                        setDrafts((prev) => prev.map((x, j) => (j === i ? { ...x, risk: opt.value } : x)))
                      }
                      className="sr-only"
                    />
                    <span className={`text-2xs font-semibold ${d.risk === opt.value ? 'text-emerald-700' : 'text-ink'}`}>
                      {opt.label}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
        ))}

        {singleGoal && hasHoldings && (
          <label className="flex items-center gap-2 mt-3 text-xs text-ink">
            <input
              type="checkbox"
              checked={assignAll}
              onChange={(e) => setAssignAll(e.target.checked)}
              className="accent-emerald-700"
            />
            Assign all my holdings to this goal
          </label>
        )}

        <div className="flex items-center justify-between gap-2 mt-4">
          <button
            type="button"
            onClick={() => setDrafts((prev) => [...prev, blankDraft()])}
            className="px-2.5 py-1.5 text-xs font-medium text-emerald-700 hover:text-emerald-800 rounded-lg hover:bg-emerald-500/10 transition-colors inline-flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            Add another goal
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onSkip}
              className="px-3 py-1.5 text-xs font-medium text-ink/70 hover:text-ink rounded-lg hover:bg-ink/5 transition-colors"
            >
              Skip
            </button>
            <button
              type="button"
              onClick={submit}
              className="px-3 py-1.5 text-xs font-semibold text-paper bg-ink rounded-lg hover:bg-ink/90 transition-colors"
            >
              {drafts.some((d) => d.name.trim() !== '') ? 'Save goals' : 'Continue'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
