import React, { useEffect, useRef } from 'react';
import { X, Undo2, Redo2, Trash2, History } from 'lucide-react';
import type { PortfolioHistory } from '../utils/portfolioHistory';
import { useDialogA11y } from '../utils/dialogA11y';

interface PortfolioHistoryModalProps {
  isOpen: boolean;
  history: PortfolioHistory;
  onUndo: () => void;
  onRedo: () => void;
  onClear: () => void;
  onClose: () => void;
}

function formatWhen(at: string): string {
  const d = new Date(at);
  if (Number.isNaN(d.getTime())) return at;
  return d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

/**
 * Local recovery history (Task 12): recent pre-change snapshots with
 * Undo/Redo and explicit clear. This is a session convenience, not a
 * backup — the modal says so.
 */
export const PortfolioHistoryModal: React.FC<PortfolioHistoryModalProps> = ({
  isOpen,
  history,
  onUndo,
  onRedo,
  onClear,
  onClose,
}) => {
  const dialogRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useDialogA11y({ open: isOpen, dialogRef, initialFocusRef: headingRef, onEscape: onClose });

  useEffect(() => {
    if (isOpen) headingRef.current?.focus();
  }, [isOpen]);

  if (!isOpen) return null;

  const canUndo = history.past.length > 0;
  const canRedo = history.future.length > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="history-modal-heading"
    >
      <div
        ref={dialogRef}
        className="bg-paper border border-slate-700 rounded-xl w-full max-w-md shadow-ink/10 shadow-2xl p-6 max-h-[85vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-3">
          <h2
            id="history-modal-heading"
            ref={headingRef}
            tabIndex={-1}
            className="text-base font-bold text-ink tracking-tight outline-none"
          >
            Recent changes
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close history"
            className="text-ink/70 hover:text-ink p-1 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-2 flex items-center gap-2">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            className="px-3 py-1.5 text-xs font-semibold text-ink bg-mist border border-slate-700 hover:border-ink/40 disabled:opacity-40 rounded-lg transition-colors inline-flex items-center gap-1.5"
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span>Undo</span>
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            className="px-3 py-1.5 text-xs font-semibold text-ink bg-mist border border-slate-700 hover:border-ink/40 disabled:opacity-40 rounded-lg transition-colors inline-flex items-center gap-1.5"
          >
            <Redo2 className="w-3.5 h-3.5" />
            <span>Redo</span>
          </button>
          <button
            type="button"
            onClick={onClear}
            disabled={history.past.length === 0 && history.future.length === 0}
            className="ml-auto px-3 py-1.5 text-xs font-medium text-rose-700 hover:text-rose-800 disabled:opacity-40 inline-flex items-center gap-1.5 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear history</span>
          </button>
        </div>

        <p className="mt-3 text-2xs text-ink/70 leading-relaxed bg-mist rounded-lg border border-slate-700 px-3 py-2">
          Undo keeps up to 20 recent changes in this browser only — it is a convenience, not a backup. Download a backup for anything you want to keep.
        </p>

        <div className="mt-4">
          <h3 className="text-2xs font-mono uppercase tracking-wider text-ink/70">To undo (most recent first)</h3>
          {history.past.length === 0 ? (
            <p className="mt-2 text-xs text-ink/60">Nothing to undo.</p>
          ) : (
            <ul className="mt-2 space-y-1.5">
              {history.past.map((entry) => (
                <li key={entry.id} className="flex items-center gap-2 text-xs text-ink rounded-lg bg-mist border border-slate-700 px-3 py-2">
                  <History className="w-3.5 h-3.5 text-ink/50 shrink-0" />
                  <span className="font-medium">{entry.label}</span>
                  <span className="ml-auto text-2xs text-ink/60 font-mono">{formatWhen(entry.at)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {history.future.length > 0 && (
          <div className="mt-4">
            <h3 className="text-2xs font-mono uppercase tracking-wider text-ink/70">To redo</h3>
            <ul className="mt-2 space-y-1.5">
              {history.future.map((entry) => (
                <li key={entry.id} className="flex items-center gap-2 text-xs text-ink/70 rounded-lg bg-paper border border-dashed border-slate-700 px-3 py-2">
                  <Redo2 className="w-3.5 h-3.5 text-ink/40 shrink-0" />
                  <span>{entry.label}</span>
                  <span className="ml-auto text-2xs text-ink/50 font-mono">{formatWhen(entry.at)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
};
