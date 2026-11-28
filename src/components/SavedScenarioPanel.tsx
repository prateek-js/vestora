import React, { useState } from 'react';
import { Save, FolderOpen, Trash2, AlertTriangle, X, Check } from 'lucide-react';
import type { SavedScenario } from '../types/portfolioScenario';
import type { ScenarioStatus } from '../utils/portfolioScenarios';

interface SavedScenarioPanelProps {
  scenarios: SavedScenario[];
  activeScenarioId: string | null;
  statusOf: (s: SavedScenario) => ScenarioStatus;
  onOpen: (s: SavedScenario) => void;
  onDelete: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onSaveCurrent: (name: string) => { ok: boolean; error?: string };
  kindLabel: string;
}

/**
 * Saved-scenario strip (Task 9): reopen named inputs, rename, delete. Shows
 * each scenario's live status — "changed" warns that results will be
 * recalculated; missing-source/overdrawn block applying. Opening a scenario
 * never mutates holdings.
 */
export const SavedScenarioPanel: React.FC<SavedScenarioPanelProps> = ({
  scenarios,
  activeScenarioId,
  statusOf,
  onOpen,
  onDelete,
  onRename,
  onSaveCurrent,
  kindLabel,
}) => {
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  const save = () => {
    const trimmed = name.trim();
    if (trimmed.length === 0 || trimmed.length > 80) {
      setError('Give it a name (up to 80 characters).');
      return;
    }
    const result = onSaveCurrent(trimmed);
    if (result.ok) {
      setNaming(false);
      setName('');
      setError('');
    } else {
      setError(result.error ?? 'Could not save.');
    }
  };

  if (scenarios.length === 0 && !naming) {
    return (
      <button
        type="button"
        onClick={() => setNaming(true)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-slate-700 px-2.5 py-1.5 text-2xs font-medium text-ink/60 hover:text-ink hover:border-ink/40 transition-colors"
        title={`Save the current ${kindLabel} inputs with a name`}
      >
        <Save className="w-3.5 h-3.5" />
        <span>Save this plan</span>
      </button>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {scenarios.map((s) => {
        const status = statusOf(s);
        const isActive = activeScenarioId === s.id;
        const badge =
          status === 'current'
            ? { icon: <Check className="w-3 h-3" />, text: 'up to date', cls: 'text-emerald-700' }
            : status === 'changed'
              ? { icon: <AlertTriangle className="w-3 h-3" />, text: 'portfolio changed — results recalculate', cls: 'text-amber-700' }
              : { icon: <AlertTriangle className="w-3 h-3" />, text: status === 'missing-source' ? 'source holding gone' : 'no longer fits', cls: 'text-rose-600' };
        return (
          <span
            key={s.id}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-2xs font-medium transition-colors ${
              isActive
                ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-800'
                : 'bg-paper border-slate-700 text-ink/70 hover:border-ink/40'
            }`}
          >
            {renamingId === s.id ? (
              <>
                <input
                  type="text"
                  autoFocus
                  value={renameValue}
                  maxLength={90}
                  onChange={(e) => setRenameValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && renameValue.trim()) {
                      onRename(s.id, renameValue.trim());
                      setRenamingId(null);
                    }
                    if (e.key === 'Escape') setRenamingId(null);
                  }}
                  className="w-28 bg-paper border border-emerald-500 rounded px-1.5 py-0.5 text-2xs focus:outline-none"
                  aria-label="Rename scenario"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (renameValue.trim()) onRename(s.id, renameValue.trim());
                    setRenamingId(null);
                  }}
                  className="text-emerald-700"
                  aria-label="Confirm rename"
                >
                  <Check className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => setRenamingId(null)}
                  className="text-ink/50"
                  aria-label="Cancel rename"
                >
                  <X className="w-3 h-3" />
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onOpen(s)}
                  className="inline-flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 rounded-full"
                  title={status === 'current' ? `Open "${s.name}"` : `Open "${s.name}" (${badge.text})`}
                >
                  <FolderOpen className="w-3 h-3" aria-hidden="true" />
                  <span>{s.name}</span>
                </button>
                <span className={`inline-flex items-center gap-0.5 ${badge.cls}`} title={badge.text}>
                  {badge.icon}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setRenamingId(s.id);
                    setRenameValue(s.name);
                  }}
                  className="text-ink/40 hover:text-ink"
                  aria-label={`Rename ${s.name}`}
                  title="Rename"
                >
                  <span className="text-2xs underline underline-offset-2">edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(s.id)}
                  className="text-ink/40 hover:text-rose-600"
                  aria-label={`Delete ${s.name}`}
                  title="Delete"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </>
            )}
          </span>
        );
      })}

      {naming ? (
        <span className="inline-flex items-center gap-1">
          <input
            type="text"
            autoFocus
            value={name}
            maxLength={90}
            onChange={(e) => {
              setName(e.target.value);
              setError('');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') save();
              if (e.key === 'Escape') setNaming(false);
            }}
            placeholder={`Name this ${kindLabel.toLowerCase()} plan`}
            aria-label="Name this scenario"
            className="w-40 bg-paper border border-emerald-500 rounded-md px-2 py-1 text-2xs text-ink focus:outline-none"
          />
          <button type="button" onClick={save} className="text-2xs font-semibold text-emerald-700 hover:text-emerald-800">
            Save
          </button>
          <button
            type="button"
            onClick={() => setNaming(false)}
            aria-label="Cancel saving scenario"
            className="text-ink/50 hover:text-ink"
          >
            <X className="w-3 h-3" />
          </button>
          {error && <span className="text-2xs text-rose-600">{error}</span>}
        </span>
      ) : (
        <button
          type="button"
          onClick={() => setNaming(true)}
          className="inline-flex items-center gap-1 rounded-full border border-dashed border-slate-700 px-2 py-0.5 text-2xs text-ink/60 hover:text-ink hover:border-ink/40 transition-colors"
          title={`Save the current ${kindLabel} inputs with a name`}
        >
          <Save className="w-3 h-3" aria-hidden="true" />
          <span>Save this plan</span>
        </button>
      )}
    </div>
  );
};
