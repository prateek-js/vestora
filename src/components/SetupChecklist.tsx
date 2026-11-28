import React from 'react';
import {
  CheckCircle2,
  Circle,
  ChevronDown,
  ChevronUp,
  X,
  FileSpreadsheet,
  FileCheck2,
  Lightbulb,
  Download,
} from 'lucide-react';
import type { MilestoneId } from '../types/onboarding';
import type { ChecklistStatus } from '../utils/onboardingState';

interface SetupChecklistProps {
  status: ChecklistStatus;
  dismissed: boolean;
  onDismiss: () => void;
  onReopen: () => void;
  /** Opens the real flow for a milestone. */
  onAction: (id: MilestoneId) => void;
}

const STEPS: {
  id: MilestoneId;
  icon: React.ReactNode;
  label: string;
  hint: string;
}[] = [
  {
    id: 'holdings',
    icon: <FileSpreadsheet className="w-4 h-4" />,
    label: 'Add or import your holdings',
    hint: 'Upload an Excel/CSV statement or add entries manually.',
  },
  {
    id: 'review',
    icon: <FileCheck2 className="w-4 h-4" />,
    label: 'Review your portfolio',
    hint: 'Check net worth, allocation, and the holdings ledger.',
  },
  {
    id: 'insight',
    icon: <Lightbulb className="w-4 h-4" />,
    label: 'View your first insight',
    hint: 'Open the alerts and insights section below the ledger.',
  },
  {
    id: 'backup',
    icon: <Download className="w-4 h-4" />,
    label: 'Download a backup',
    hint: 'Save an .xlsx, .csv, or .json export so you can restore anytime.',
  },
];

const DONE_COUNT = (status: ChecklistStatus) =>
  (status.holdings ? 1 : 0) + (status.review ? 1 : 0) + (status.insight ? 1 : 0) + (status.backup ? 1 : 0);

/**
 * Persistent first-run checklist. Progress is derived (holdings) or recorded
 * against the current portfolio fingerprint (review/insight/backup); it
 * survives reload and dismissal. Sample mode never marks personal progress.
 */
export const SetupChecklist: React.FC<SetupChecklistProps> = ({
  status,
  dismissed,
  onDismiss,
  onReopen,
  onAction,
}) => {
  const [expanded, setExpanded] = React.useState(true);
  const done = DONE_COUNT(status);
  const complete = done === STEPS.length;

  if (dismissed) {
    if (complete) return null;
    return (
      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4">
        <button
          type="button"
          onClick={onReopen}
          className="text-xs text-ink/60 hover:text-ink inline-flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 rounded"
        >
          <Circle className="w-3.5 h-3.5" />
          <span>Continue setting up ({done}/{STEPS.length} done)</span>
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4">
      <div
        className={`rounded-xl border p-4 transition-colors ${
          complete
            ? 'border-emerald-500/40 bg-emerald-500/10'
            : 'border-slate-700 bg-paper shadow-ink/5 shadow-sm'
        }`}
        aria-label="Setup checklist"
      >
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            className="flex items-center gap-2.5 text-left min-w-0 flex-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 rounded-lg"
            aria-expanded={expanded}
          >
            {expanded ? (
              <ChevronUp className="w-4 h-4 text-ink/60 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4 text-ink/60 shrink-0" aria-hidden="true" />
            )}
            <span className="min-w-0">
              <span className={`block text-sm font-bold ${complete ? 'text-emerald-800' : 'text-ink'}`}>
                {complete ? 'You are all set' : 'Set up your portfolio'}
              </span>
              <span className="block text-xs text-ink/70 mt-0.5">
                {complete
                  ? 'Your portfolio is saved in this browser. Download a backup before switching devices.'
                  : `${done} of ${STEPS.length} steps done — progress is saved in this browser.`}
              </span>
            </span>
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className="p-1.5 text-ink/60 hover:text-ink rounded-lg hover:bg-ink/5 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
            aria-label="Dismiss setup checklist (progress is kept)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {expanded && (
          <ol className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
            {STEPS.map((step) => {
              const stepDone = status[step.id];
              return (
                <li key={step.id}>
                  <button
                    type="button"
                    onClick={() => {
                      if (!stepDone) onAction(step.id);
                    }}
                    className={`w-full text-left rounded-lg px-3 py-2.5 border transition-colors flex items-start gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 ${
                      stepDone
                        ? 'border-emerald-500/30 bg-emerald-500/10'
                        : 'border-slate-700 bg-mist hover:border-emerald-500/50'
                    }`}
                    aria-current={stepDone ? undefined : 'step'}
                  >
                    <span className={`mt-0.5 shrink-0 ${stepDone ? 'text-emerald-700' : 'text-ink/50'}`}>
                      {stepDone ? <CheckCircle2 className="w-4 h-4" /> : <Circle className="w-4 h-4" />}
                    </span>
                    <span className="min-w-0">
                      <span className={`block text-xs font-semibold ${stepDone ? 'text-emerald-800' : 'text-ink'}`}>
                        {step.label}
                      </span>
                      <span className="block text-2xs text-ink/70 mt-0.5">
                        {stepDone ? 'Done' : step.hint}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </div>
  );
};
