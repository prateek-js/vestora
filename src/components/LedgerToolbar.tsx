import React, { useState } from 'react';
import { Bookmark, BookmarkCheck, Trash2, X } from 'lucide-react';
import type { LedgerSort, LedgerView } from '../types/ledger';
import type { WorkspaceKind } from '../types/portfolioWorkspace';

interface LedgerToolbarProps {
  /** Current sort — recorded when saving a view. */
  sort: LedgerSort;
  /** Views saved for the active workspace. */
  views: LedgerView[];
  activeViewId: string | null;
  onViewSelect: (view: LedgerView | null) => void;
  /** Persists the view list after save/delete. */
  onViewsChanged: (views: LedgerView[]) => void;
  workspace: WorkspaceKind;
  currentQuery: string;
  currentCategory: string;
}

/**
 * Saved views for the holdings ledger (Task 8): save the current
 * search+filter+sort under a name, apply it back, delete. Sort controls live
 * in OverviewTab alongside the rest of the filter row.
 */
export const LedgerToolbar: React.FC<LedgerToolbarProps> = ({
  sort,
  views,
  activeViewId,
  onViewSelect,
  onViewsChanged,
  workspace,
  currentQuery,
  currentCategory,
}) => {
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState('');

  const saveCurrentView = () => {
    const trimmed = name.trim();
    if (trimmed.length === 0 || trimmed.length > 80) {
      setNameError('Give the view a name (up to 80 characters).');
      return;
    }
    const view: LedgerView = {
      id: `view-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: trimmed,
      workspace,
      query: currentQuery,
      category: currentCategory,
      sort,
    };
    onViewsChanged([...views.filter((v) => v.id !== view.id), view]);
    setNaming(false);
    setName('');
    setNameError('');
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {views.map((v) => (
        <span
          key={v.id}
          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-2xs font-medium transition-colors ${
            activeViewId === v.id
              ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-800'
              : 'bg-paper border-slate-700 text-ink/70 hover:border-ink/40'
          }`}
        >
          <button
            type="button"
            onClick={() => onViewSelect(activeViewId === v.id ? null : v)}
            className="inline-flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 rounded-full"
            title={`Apply view: ${v.name}`}
          >
            <BookmarkCheck className="w-3 h-3" aria-hidden="true" />
            <span>{v.name}</span>
          </button>
          <button
            type="button"
            onClick={() => onViewsChanged(views.filter((x) => x.id !== v.id))}
            aria-label={`Delete view ${v.name}`}
            className="text-ink/50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 rounded-full"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </span>
      ))}

      {naming ? (
        <span className="inline-flex items-center gap-1">
          <input
            type="text"
            value={name}
            autoFocus
            maxLength={90}
            onChange={(e) => {
              setName(e.target.value);
              setNameError('');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') saveCurrentView();
              if (e.key === 'Escape') {
                setNaming(false);
                setNameError('');
              }
            }}
            placeholder="View name"
            aria-label="Name this view"
            className="w-36 bg-paper border border-emerald-500 rounded-md px-2 py-1 text-2xs text-ink focus:outline-none"
          />
          <button
            type="button"
            onClick={saveCurrentView}
            className="text-2xs font-semibold text-emerald-700 hover:text-emerald-800"
          >
            Save
          </button>
          <button
            type="button"
            onClick={() => {
              setNaming(false);
              setNameError('');
            }}
            aria-label="Cancel naming view"
            className="text-ink/50 hover:text-ink"
          >
            <X className="w-3 h-3" />
          </button>
          {nameError && <span className="text-2xs text-rose-600">{nameError}</span>}
        </span>
      ) : (
        <button
          type="button"
          onClick={() => setNaming(true)}
          className="inline-flex items-center gap-1 rounded-full border border-dashed border-slate-700 px-2 py-0.5 text-2xs text-ink/60 hover:text-ink hover:border-ink/40 transition-colors"
          title="Save the current search, filter, and sort as a view"
        >
          <Bookmark className="w-3 h-3" aria-hidden="true" />
          <span>Save view</span>
        </button>
      )}
    </div>
  );
};
