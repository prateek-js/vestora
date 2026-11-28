import React from 'react';
import { Trash2, RotateCcw, Pencil, AlertTriangle } from 'lucide-react';
import type { Holding } from '../types/wealth';
import type { ImportReviewRow } from '../types/portfolioImport';
import type { ImportReview } from '../utils/importReview';
import { formatCurrency } from '../utils/currency';

interface ImportPreviewTableProps {
  review: ImportReview;
  /** Field patches go through the parent so validation stays in one place. */
  onUpdateRow: (rowId: string, patch: Partial<Holding>) => void;
  onSetIncluded: (rowId: string, included: boolean) => void;
  /** The row currently open for editing (parent state). */
  editingRowId: string | null;
  onEditRow: (rowId: string | null) => void;
}

const EDITABLE_FIELDS: {
  key: keyof Holding;
  label: string;
  kind: 'text' | 'number' | 'date';
  width: string;
}[] = [
  { key: 'name', label: 'Instrument', kind: 'text', width: 'w-36' },
  { key: 'investedAmount', label: 'Invested', kind: 'number', width: 'w-24' },
  { key: 'currentValue', label: 'Current Value', kind: 'number', width: 'w-24' },
  { key: 'purchaseDate', label: 'Purchase', kind: 'date', width: 'w-32' },
  { key: 'maturityDate', label: 'Maturity', kind: 'date', width: 'w-32' },
];

function numOrUndef(v: string): number | undefined {
  if (v.trim() === '') return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}

/**
 * Editable import preview (Task 14): repair values, fix rejected rows, and
 * include/exclude rows before committing. Rejected rows are shown with their
 * raw values so nothing is silently lost.
 */
export const ImportPreviewTable: React.FC<ImportPreviewTableProps> = ({
  review,
  onUpdateRow,
  onSetIncluded,
  editingRowId,
  onEditRow,
}) => {
  const rowError = (row: ImportReviewRow): string | null => {
    const first = Object.entries(row.errors)[0];
    return first ? String(first[1]) : null;
  };

  return (
    <div className="border border-slate-700 rounded-xl overflow-hidden">
      <div className="max-h-64 overflow-y-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-mist text-ink/70 font-mono text-2xs border-b border-slate-700 sticky top-0">
            <tr>
              <th className="py-2 px-3">Instrument</th>
              <th className="py-2 px-3 text-right">Invested</th>
              <th className="py-2 px-3 text-right">Current Value</th>
              <th className="py-2 px-3">Status</th>
              <th className="py-2 px-3 text-center">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/60">
            {review.rows.map((row) => {
              const h = row.holding;
              const editing = editingRowId === row.id;
              const error = rowError(row);
              const excluded = !row.included;
              return (
                <tr
                  key={row.id}
                  className={`${excluded ? 'opacity-50' : ''} ${error && !excluded ? 'bg-rose-500/5' : 'hover:bg-ink/5'}`}
                >
                  <td className="py-2 px-3 min-w-0">
                    {editing ? (
                      <div className="space-y-1.5">
                        {EDITABLE_FIELDS.filter((f) => f.key !== 'name' || true).map((f) => {
                          const value = h[f.key];
                          const str = value === undefined || value === null ? '' : String(value);
                          const fieldError = row.errors[f.key] ?? row.errors[f.key === 'investedAmount' ? 'investedAmount' : ''];
                          return (
                            <label key={String(f.key)} className="block">
                              <span className="block text-2xs text-ink/60">{f.label}</span>
                              <input
                                type={f.kind === 'number' ? 'number' : f.kind === 'date' ? 'date' : 'text'}
                                min={f.kind === 'number' ? 0 : undefined}
                                step={f.kind === 'number' ? 'any' : undefined}
                                value={str}
                                aria-label={`${f.label} for row ${row.sourceRow}`}
                                onChange={(e) => {
                                  const v = f.kind === 'number' ? numOrUndef(e.target.value) : e.target.value;
                                  onUpdateRow(
                                    row.id,
                                    f.kind === 'number'
                                      ? ({ [f.key]: v } as Partial<Holding>)
                                      : ({ [f.key]: e.target.value } as Partial<Holding>)
                                  );
                                }}
                                className={`mt-0.5 w-full bg-paper border rounded px-2 py-1 text-xs text-ink focus:outline-none ${
                                  fieldError ? 'border-rose-500' : 'border-emerald-500'
                                }`}
                              />
                              {fieldError && <span className="block text-2xs text-rose-600">{fieldError}</span>}
                            </label>
                          );
                        })}
                      </div>
                    ) : (
                      <>
                        <div className={`font-medium text-ink ${excluded ? 'line-through' : ''}`}>
                          {String(h.name ?? row.raw['Instrument Name'] ?? 'Unnamed')}
                        </div>
                        <div className="text-2xs text-ink/70 mt-0.5">
                          {String(h.institution ?? row.raw['Institution'] ?? '')}
                          {row.raw['Purchase Date'] && ` · bought ${row.raw['Purchase Date']}`}
                        </div>
                      </>
                    )}
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums text-ink/70">
                    {typeof h.investedAmount === 'number' && Number.isFinite(h.investedAmount)
                      ? formatCurrency(h.investedAmount, { showDecimals: false })
                      : row.raw['Invested Amount'] || '—'}
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums font-medium text-ink">
                    {typeof h.currentValue === 'number' && Number.isFinite(h.currentValue)
                      ? formatCurrency(h.currentValue, { showDecimals: false })
                      : row.raw['Current Value'] || '—'}
                  </td>
                  <td className="py-2 px-3">
                    {excluded ? (
                      <span className="text-2xs text-ink/60">Excluded</span>
                    ) : error ? (
                      <span className="text-2xs text-rose-700 inline-flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" />
                        {error}
                      </span>
                    ) : (
                      <span className="text-2xs text-emerald-700">Ready</span>
                    )}
                  </td>
                  <td className="py-2 px-3 text-center">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onEditRow(editing ? null : row.id)}
                        aria-label={editing ? `Done editing row ${row.sourceRow}` : `Edit row ${row.sourceRow}`}
                        title={editing ? 'Done editing' : 'Repair this row'}
                        className="p-1 text-ink/60 hover:text-emerald-700 rounded transition-colors"
                      >
                        {editing ? <RotateCcw className="w-3.5 h-3.5" /> : <Pencil className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => onSetIncluded(row.id, !row.included)}
                        aria-label={row.included ? `Exclude row ${row.sourceRow}` : `Include row ${row.sourceRow}`}
                        title={row.included ? 'Exclude from import' : 'Include in import'}
                        className="p-1 text-ink/60 hover:text-rose-600 rounded transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
