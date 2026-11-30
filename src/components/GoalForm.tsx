import React, { useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { Goal, GoalRisk } from '../types/goals.ts';
import { GOAL_NAME_MAX, validateGoalInput, type GoalInput } from '../utils/goalState.ts';
import { useDialogA11y } from '../utils/dialogA11y';

interface GoalFormProps {
  /** When present the form edits this goal; otherwise it creates one. */
  initial?: Goal;
  onSubmit: (input: GoalInput) => void;
  onCancel: () => void;
}

const RISK_OPTIONS: { value: GoalRisk; label: string; hint: string }[] = [
  { value: 'LOW', label: 'Low', hint: 'Protect the money first' },
  { value: 'MEDIUM', label: 'Medium', hint: 'Balanced growth and safety' },
  { value: 'HIGH', label: 'High', hint: 'Growth first, ups and downs expected' },
];

/**
 * Add/edit form for one goal: name, target amount in ₹, years, risk.
 * Validation is inline from validateGoalInput; nothing saves invalid input.
 */
export const GoalForm: React.FC<GoalFormProps> = ({ initial, onSubmit, onCancel }) => {
  const [name, setName] = useState(initial?.name ?? '');
  const [amount, setAmount] = useState(initial ? String(initial.targetAmount) : '');
  const [years, setYears] = useState(initial ? String(Math.max(1, Math.round((Date.parse(initial.targetDate) - Date.now()) / (365.25 * 86_400_000)))) : '');
  const [risk, setRisk] = useState<GoalRisk>(initial?.risk ?? 'MEDIUM');
  const [errors, setErrors] = useState<string[]>([]);
  const dialogRef = useRef<HTMLFormElement>(null);
  const restoreFocusRef = useRef<HTMLElement>(null);

  useDialogA11y({
    open: true,
    dialogRef,
    restoreFocusRef,
    onEscape: onCancel,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const input: GoalInput = {
      name,
      targetAmount: Number(amount),
      horizonYears: Number(years),
      risk,
    };
    const validation = validateGoalInput(input);
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }
    onSubmit(input);
  };

  return (
    <form
      ref={dialogRef}
      onSubmit={handleSubmit}
      className="space-y-4"
      aria-labelledby={initial ? 'goal-form-heading-edit' : 'goal-form-heading-add'}
    >
      <div className="flex items-center justify-between">
        <h3 id={initial ? 'goal-form-heading-edit' : 'goal-form-heading-add'} className="text-sm font-semibold text-ink">
          {initial ? 'Edit goal' : 'Add a goal'}
        </h3>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Cancel goal form"
          className="p-1.5 text-ink/60 hover:text-ink rounded-md hover:bg-ink/5 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {errors.length > 0 && (
        <div role="alert" className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-md p-2">
          {errors.map((err) => (
            <p key={err}>{err}</p>
          ))}
        </div>
      )}

      <label className="block">
        <span className="text-xs font-medium text-ink/70 block mb-1.5">Goal name</span>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={GOAL_NAME_MAX + 1}
          placeholder="House down payment"
          className="w-full px-3 py-2 text-sm rounded-lg border border-level/60 bg-paper text-ink placeholder:text-ink/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
        />
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="text-xs font-medium text-ink/70 block mb-1.5">Target amount (₹)</span>
          <input
            type="number"
            inputMode="numeric"
            min={1}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="5000000"
            className="w-full px-3 py-2 text-sm rounded-lg border border-level/60 bg-paper text-ink placeholder:text-ink/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
          />
        </label>
        <label className="block">
          <span className="text-xs font-medium text-ink/70 block mb-1.5">In how many years</span>
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={60}
            value={years}
            onChange={(e) => setYears(e.target.value)}
            placeholder="8"
            className="w-full px-3 py-2 text-sm rounded-lg border border-level/60 bg-paper text-ink placeholder:text-ink/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
          />
        </label>
      </div>

      <fieldset>
        <legend className="text-xs font-medium text-ink/70 mb-1.5">Risk you accept</legend>
        <div className="grid grid-cols-3 gap-2">
          {RISK_OPTIONS.map((opt) => (
            <label
              key={opt.value}
              className={`flex flex-col items-center gap-0.5 px-2 py-2 text-center rounded-lg border cursor-pointer transition-colors ${
                risk === opt.value
                  ? 'border-emerald-700 bg-emerald-700/5'
                  : 'border-level/60 hover:bg-ink/5'
              }`}
            >
              <input
                type="radio"
                name="goal-risk"
                value={opt.value}
                checked={risk === opt.value}
                onChange={() => setRisk(opt.value)}
                className="sr-only"
              />
              <span className={`text-xs font-semibold ${risk === opt.value ? 'text-emerald-700' : 'text-ink'}`}>
                {opt.label}
              </span>
              <span className="text-2xs text-ink/60 leading-tight">{opt.hint}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex gap-2 justify-end">
        <button
          type="button"
          onClick={onCancel}
          className="px-3 py-1.5 text-xs font-medium text-ink/70 hover:text-ink rounded-lg hover:bg-ink/5 transition-colors"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="px-3 py-1.5 text-xs font-semibold text-paper bg-ink rounded-lg hover:bg-ink/90 transition-colors"
        >
          {initial ? 'Save changes' : 'Add goal'}
        </button>
      </div>
    </form>
  );
};
