import React from 'react';
import { FileClock, RotateCcw, Trash2 } from 'lucide-react';
import type { DraftRecord } from '../utils/portfolioDrafts';
import type { DraftConflict } from '../utils/portfolioDrafts';

interface DraftRecoveryBannerProps {
  draft: DraftRecord;
  conflict: DraftConflict;
  onResume: () => void;
  onDiscard: () => void;
}

const FLOW_LABEL: Record<DraftRecord['flow'], string> = {
  'holding-add': 'an unfinished holding entry',
  'holding-edit': 'an unfinished holding edit',
  'manual-batch': 'an unfinished batch entry',
  'import-review': 'an unfinished import review',
};

const CONFLICT_COPY: Record<DraftConflict, string> = {
  none: '',
  'portfolio-changed':
    'Your portfolio has changed since this draft was made — review everything before keeping it.',
  'holding-missing':
    'The holding this draft was editing no longer exists. The draft can only be discarded.',
};

/**
 * Resume/discard prompt for saved drafts (Task 16). Never auto-applies:
 * resuming opens the flow for review, conflicts force a close look, and
 * browser-local drafts are explicitly not backups.
 */
export const DraftRecoveryBanner: React.FC<DraftRecoveryBannerProps> = ({
  draft,
  conflict,
  onResume,
  onDiscard,
}) => {
  const blocked = conflict === 'holding-missing';
  const when = new Date(draft.updatedAt);
  const whenText = Number.isNaN(when.getTime())
    ? ''
    : when.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

  return (
    <div
      className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center gap-3 ${
        conflict !== 'none'
          ? 'border-amber-500/40 bg-amber-500/10'
          : 'border-emerald-500/40 bg-emerald-500/10'
      }`}
      role="status"
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <FileClock className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
        <span className="min-w-0">
          <span className="block text-xs font-semibold text-ink">
            You have {FLOW_LABEL[draft.flow]} from {whenText}
          </span>
          <span className="block text-2xs text-ink/70 mt-0.5">
            {CONFLICT_COPY[conflict] ||
              'Saved in this browser only (not a backup). Resume to review it, or discard it.'}
          </span>
        </span>
      </div>
      <div className="flex items-center gap-2 sm:ml-auto shrink-0">
        <button
          type="button"
          onClick={onDiscard}
          className="px-3 py-1.5 text-xs font-medium text-ink/70 hover:text-ink inline-flex items-center gap-1.5 transition-colors rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Discard</span>
        </button>
        <button
          type="button"
          onClick={onResume}
          disabled={blocked}
          className="px-3.5 py-1.5 text-xs font-semibold text-paper bg-ink hover:bg-ink/90 disabled:opacity-40 rounded-lg transition-colors inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Resume</span>
        </button>
      </div>
    </div>
  );
};
