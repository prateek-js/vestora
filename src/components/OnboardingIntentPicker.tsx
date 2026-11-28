import React, { useEffect, useRef } from 'react';
import {
  LayoutDashboard,
  Landmark,
  Home,
  Activity,
  ChevronRight,
} from 'lucide-react';
import type { OnboardingIntent } from '../types/onboarding';
import { useDialogA11y } from '../utils/dialogA11y';

interface OnboardingIntentPickerProps {
  open: boolean;
  onPick: (intent: OnboardingIntent | null) => void;
}

const INTENT_OPTIONS: {
  id: OnboardingIntent;
  icon: React.ReactNode;
  title: string;
  description: string;
}[] = [
  {
    id: 'track',
    icon: <LayoutDashboard className="w-4 h-4 text-emerald-700 shrink-0" />,
    title: 'Track my investments',
    description: 'See everything in one place — value, risk, and alerts.',
  },
  {
    id: 'fd',
    icon: <Landmark className="w-4 h-4 text-emerald-700 shrink-0" />,
    title: 'Plan an FD reinvestment',
    description: 'A deposit matured or is maturing — compare where to move it.',
  },
  {
    id: 'loan',
    icon: <Home className="w-4 h-4 text-emerald-700 shrink-0" />,
    title: 'Compare loan prepayment',
    description: 'Weigh moving savings against your home loan instead.',
  },
  {
    id: 'stress',
    icon: <Activity className="w-4 h-4 text-emerald-700 shrink-0" />,
    title: 'Stress-test my portfolio',
    description: 'See how inflation, rate hikes, and shocks would play out.',
  },
];

/**
 * Skippable "What brings you here?" step shown after a successful welcome
 * path. Pick an intent to land on the relevant tool, or Skip for Overview.
 * The choice is guidance only — no questionnaire, no data collection.
 */
export const OnboardingIntentPicker: React.FC<OnboardingIntentPickerProps> = ({ open, onPick }) => {
  const dialogRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const restoreFocusRef = useRef<HTMLElement>(null);

  useDialogA11y({
    open,
    dialogRef,
    restoreFocusRef,
    initialFocusRef: headingRef,
    onEscape: () => onPick(null),
  });

  useEffect(() => {
    if (open) headingRef.current?.focus();
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-intent-heading"
    >
      <div
        ref={dialogRef}
        className="bg-paper border border-slate-700 rounded-xl w-full max-w-lg shadow-ink/10 shadow-2xl p-6"
      >
        <h2
          id="onboarding-intent-heading"
          ref={headingRef}
          tabIndex={-1}
          className="text-lg font-bold text-ink tracking-tight outline-none"
        >
          What brings you here?
        </h2>
        <p className="mt-1.5 text-xs text-ink/70 leading-relaxed">
          Pick one and Vestora opens the right tool — you can change this anytime from the Help menu.
        </p>

        <div className="mt-5 space-y-2.5">
          {INTENT_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onPick(opt.id)}
              className="w-full text-left bg-mist border border-slate-700 hover:border-emerald-500/60 rounded-xl px-4 py-3.5 transition-colors flex items-center justify-between gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="w-8 h-8 rounded-lg bg-paper border border-slate-700 flex items-center justify-center shrink-0">
                  {opt.icon}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-bold text-ink">{opt.title}</span>
                  <span className="block text-xs text-ink/70 mt-0.5">{opt.description}</span>
                </span>
              </span>
              <ChevronRight className="w-4 h-4 text-ink/50 shrink-0" aria-hidden="true" />
            </button>
          ))}
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={() => onPick(null)}
            className="px-4 py-2 text-xs font-medium text-ink/70 hover:text-ink transition-colors rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
          >
            Skip — just show me around
          </button>
        </div>
      </div>
    </div>
  );
};
