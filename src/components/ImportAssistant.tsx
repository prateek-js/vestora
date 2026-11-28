import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  UploadCloud,
  FileSpreadsheet,
  FileJson,
  FileWarning,
  AlertTriangle,
  CheckCircle2,
  Table2,
} from 'lucide-react';
import type { ImportPreview, ImportRequest, ImportStrategy } from '../types/portfolioImport';
import type { PortfolioState } from '../types/portfolioWorkspace';
import type { Holding } from '../types/wealth';
import type { ReconciliationDecision } from '../utils/importReconciliation';
import { reconcileImport } from '../utils/importReconciliation';
import {
  buildReviewFromParsed,
  setRowIncluded,
  updateImportRow,
  validateImportReview,
  type ImportReview,
} from '../utils/importReview';
import { ImportPreviewTable } from './ImportPreviewTable';
import { parsePortfolioFile } from '../utils/portfolioImport';
import { formatCurrency } from '../utils/currency';
import { useDialogA11y } from '../utils/dialogA11y';
import { ImportReconciliationPanel } from './ImportReconciliationPanel';

interface ImportAssistantProps {
  request: ImportRequest | null;
  current: PortfolioState;
  onCancel: () => void;
  onApply: (preview: ImportPreview, strategy: ImportStrategy) => void;
  onOpenManualBatch: () => void;
}

/**
 * The single import surface (Task 6): Choose file → Review → Apply.
 * Every entry point (welcome, toolbar, ledger, chat drop) mounts this with a
 * different commit adapter; parsing and commit semantics are shared. JSON
 * restore mode is a labeled variant of the same shell.
 */
export const ImportAssistant: React.FC<ImportAssistantProps> = ({
  request,
  current,
  onCancel,
  onApply,
  onOpenManualBatch,
}) => {
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [strategy, setStrategy] = useState<ImportStrategy>('replace');
  const [applied, setApplied] = useState(false);
  // Task 13 reconciliation: Apply is blocked until every match is decided.
  const [reconciliationReady, setReconciliationReady] = useState(true);
  const reconciliationSummaryRef = useRef<(() => ReconciliationDecision[]) | null>(null);
  const reconciliationSummary = useRef('');
  // Task 14: editable review over the staged rows (repairs, include/exclude).
  const [review, setReview] = useState<ImportReview | null>(null);
  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  // Final-review fix: switching append→replace leaves reconciliation behind;
  // reset readiness so Apply is never disabled without a visible reason.
  useEffect(() => {
    if (strategy === 'replace') {
      setReconciliationReady(true);
      reconciliationSummaryRef.current = null;
    }
  }, [strategy]);
  // Guards against a slow earlier file-read overwriting a newer selection.
  const readTokenRef = useRef(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const isOpen = request !== null;

  useDialogA11y({
    open: isOpen,
    dialogRef,
    initialFocusRef: headingRef,
    onEscape: () => onCancel(),
  });

  useEffect(() => {
    if (!isOpen) return;
    setPreview(null);
    setFileName('');
    setError('');
    setDragActive(false);
    setApplied(false);
    readTokenRef.current += 1;
    // Restore defaults to replace; holdings imports default by ledger state.
    setStrategy(request.intent === 'restore' || current.holdings.length === 0 ? 'replace' : 'append');
  }, [isOpen, request, current.holdings.length]);

  useEffect(() => {
    if (isOpen) headingRef.current?.focus();
  }, [isOpen]);

  // Task 14: live validation over edited review rows.
  const reviewValidation = useMemo(
    () => (review ? validateImportReview(review) : null),
    [review]
  );
  const reviewReviewValid = reviewValidation?.valid ?? false;
  const reviewReviewCount = reviewValidation?.holdings.length ?? 0;

  if (!request) return null;

  const isRestore = request.intent === 'restore';

  const handleFile = async (file: File) => {
    setError('');
    const token = ++readTokenRef.current;
    try {
      const result = await parsePortfolioFile(file, request.intent);
      if (token !== readTokenRef.current) return; // a newer selection arrived
      setFileName(file.name);
      setPreview(result);
      setReview(buildReviewFromParsed(result, result.sourceFormat));
      setEditingRowId(null);
      if (result.holdings.length === 0 && !result.reviewRows?.some((r) => !r.included)) {
        setError('This file parsed, but no recognizable holdings were found in it.');
      }
    } catch (err) {
      if (token !== readTokenRef.current) return;
      setPreview(null);
      setFileName(file.name);
      setError(err instanceof Error ? err.message : 'Could not read this file.');
    }
  };

  const incomingTotal = preview?.holdings.reduce((acc, h) => acc + h.currentValue, 0) ?? 0;
  const currentTotal = current.holdings.reduce((acc, h) => acc + h.currentValue, 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-ink/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-assistant-heading"
    >
      <div
        ref={dialogRef}
        className="bg-paper border border-slate-700 rounded-xl w-full max-w-3xl max-h-[92vh] flex flex-col shadow-ink/10 shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-700 flex items-start justify-between gap-4 shrink-0">
          <div>
            <h2
              id="import-assistant-heading"
              ref={headingRef}
              tabIndex={-1}
              className="text-base sm:text-lg font-semibold text-ink outline-none"
            >
              {isRestore ? 'Restore a Vestora backup' : 'Import your portfolio'}
            </h2>
            <p className="text-xs text-ink/70 mt-0.5">
              {isRestore
                ? 'Load a .json backup you exported from Vestora earlier. Holdings and recorded loan prepayments come back together.'
                : 'Bring your investments in from an Excel/CSV statement — CAMS CAS, MF Central, bank FD registries, or our template. Review everything before anything is saved.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="text-ink/70 hover:text-ink p-1.5 rounded-lg transition-colors"
            aria-label="Close import dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Privacy line */}
        <div className="px-5 py-2.5 bg-emerald-500/10 border-b border-emerald-500/20 flex items-center gap-2.5 shrink-0">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <p className="text-xs text-emerald-700">
            Files are parsed privately on your device — nothing is uploaded.
          </p>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {error && (
            <div className="p-3 bg-rose-500/10 border border-rose-500/40 rounded-lg text-rose-700 text-xs flex items-start gap-2">
              <FileWarning className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {!preview || preview.holdings.length === 0 ? (
            <>
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) void handleFile(file);
                }}
                onClick={() => fileInputRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                role="button"
                tabIndex={0}
                aria-label="Choose a file to import"
                className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${
                  dragActive
                    ? 'border-emerald-500 bg-emerald-500/10'
                    : 'border-slate-700 hover:border-ink/40 bg-mist'
                }`}
              >
                <UploadCloud className="w-9 h-9 text-emerald-700 mx-auto" />
                <div className="text-sm font-medium text-ink mt-3">
                  Drop your file here, or click to browse
                </div>
                <p className="text-xs text-ink/70 mt-1">
                  {isRestore
                    ? 'Vestora backup files (.json) exported from any browser or device.'
                    : 'Excel (.xlsx, .xls), CSV/TSV statements, or a Vestora .json backup. PDFs are not supported — export your statement as Excel or CSV first.'}
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={isRestore ? '.json,application/json' : '.xlsx,.xls,.xlsm,.xlsb,.ods,.csv,.tsv,.txt,.json'}
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleFile(file);
                    e.target.value = '';
                  }}
                />
              </div>

              {!isRestore && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-slate-700 bg-mist">
                  <div>
                    <div className="text-xs font-semibold text-ink">Prefer to type them in?</div>
                    <p className="text-xs text-ink/70 mt-0.5">
                      Add several holdings at once with the batch table — no file needed.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenManualBatch}
                    className="px-4 py-2 text-xs font-semibold text-ink bg-paper hover:bg-ink/5 border border-slate-700 rounded-lg transition-colors inline-flex items-center gap-2 shrink-0 whitespace-nowrap"
                  >
                    <Table2 className="w-3.5 h-3.5 text-debt" />
                    Open batch entry
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-mist border border-slate-700">
                <div className="min-w-0">
                  <div className="text-xs font-mono text-emerald-700 truncate">{fileName}</div>
                  <div className="text-xs text-ink/70 mt-0.5">
                    <span className="text-emerald-700 font-semibold">
                      {preview.holdings.length} holdings ready
                    </span>
                    {preview.sourceFormat === 'json' && preview.prepayments && preview.prepayments.length > 0 && (
                      <> · {preview.prepayments.length} recorded prepayment{preview.prepayments.length === 1 ? '' : 's'}</>
                    )}
                    {' · '}
                    {formatCurrency(incomingTotal, { compact: true })} current value
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPreview(null);
                    setFileName('');
                    setError('');
                  }}
                  className="text-xs text-ink/70 hover:text-ink underline-offset-2 hover:underline self-start sm:self-center"
                >
                  Choose another file
                </button>
              </div>

              {/* Preview table (Task 14: editable rows with repair) */}
              {review ? (
                <>
                  <ImportPreviewTable
                    review={review}
                    onUpdateRow={(rowId, patch) => {
                      setReview((prev) => (prev ? updateImportRow(prev, rowId, patch) : prev));
                    }}
                    onSetIncluded={(rowId, included) => {
                      setReview((prev) => (prev ? setRowIncluded(prev, rowId, included) : prev));
                    }}
                    editingRowId={editingRowId}
                    onEditRow={setEditingRowId}
                  />
                  {reviewReviewValid && (
                    <p className="text-2xs text-emerald-800 font-medium">
                      {reviewReviewCount} holding{reviewReviewCount === 1 ? '' : 's'} ready after edits
                    </p>
                  )}
                </>
              ) : (
              <div className="border border-slate-700 rounded-xl overflow-hidden">
                <div className="max-h-56 overflow-y-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-mist text-ink/70 font-mono text-2xs border-b border-slate-700 sticky top-0">
                      <tr>
                        <th className="py-2 px-3">Instrument</th>
                        <th className="py-2 px-3">Category</th>
                        <th className="py-2 px-3 text-right">Invested</th>
                        <th className="py-2 px-3 text-right">Current Value</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-700/60">
                      {preview.holdings.map((h: Holding) => (
                        <tr key={h.id} className="hover:bg-ink/5">
                          <td className="py-2 px-3">
                            <div className="font-medium text-ink">{h.name}</div>
                            <div className="text-2xs text-ink/70">{h.institution}</div>
                          </td>
                          <td className="py-2 px-3 text-ink/70">{h.category.replace(/_/g, ' ')}</td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums text-ink/70">
                            {formatCurrency(h.investedAmount, { showDecimals: false })}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums font-medium text-ink">
                            {formatCurrency(h.currentValue, { showDecimals: false })}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              )}

              {preview.skipped.length > 0 && (
                <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-3 text-xs">
                  <div className="font-semibold text-amber-700 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    {preview.skipped.length} row{preview.skipped.length > 1 ? 's' : ''} skipped
                  </div>
                  <ul className="mt-1.5 space-y-1 text-2xs text-amber-700">
                    {preview.skipped.slice(0, 4).map((s, idx) => (
                      <li key={idx}>
                        Row {s.row}: {s.reason} ({s.raw})
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Strategy choice */}
              <div className="flex items-center gap-2 text-xs" role="radiogroup" aria-label="How to apply this import">
                <span className="text-ink/70 whitespace-nowrap">Action:</span>
                <div className="flex items-center bg-mist border border-slate-700 rounded-lg p-0.5">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={strategy === 'replace'}
                    onClick={() => setStrategy('replace')}
                    className={`px-3 py-1.5 text-2xs font-medium rounded transition-colors whitespace-nowrap ${
                      strategy === 'replace' ? 'bg-ink text-paper' : 'text-ink/70 hover:text-ink'
                    }`}
                  >
                    {isRestore ? 'Restore (replace all)' : 'Start fresh (replace all)'}
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={strategy === 'append'}
                    onClick={() => setStrategy('append')}
                    className={`px-3 py-1.5 text-2xs font-medium rounded transition-colors whitespace-nowrap ${
                      strategy === 'append' ? 'bg-ink text-paper' : 'text-ink/70 hover:text-ink'
                    }`}
                  >
                    Add to existing
                  </button>
                </div>
                {strategy === 'append' && current.holdings.length > 0 && (
                  <span className="text-2xs text-ink/70">
                    {current.holdings.length} existing holdings ({formatCurrency(currentTotal, { compact: true })}) stay.
                  </span>
                )}
              </div>

              {/* Reconciliation review (Task 13): per-row decisions for matches */}
              {strategy === 'append' && current.holdings.length > 0 && preview.holdings.length > 0 && (
                <ImportReconciliationPanel
                  existing={current.holdings}
                  incoming={review ? reviewValidation?.holdings ?? preview.holdings : preview.holdings}
                  sourceFormat={preview.sourceFormat}
                  onDecided={(ready, summary) => setReconciliationReady(ready)}
                  summaryRef={reconciliationSummaryRef}
                />
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-700 bg-mist flex items-center justify-between gap-3 shrink-0">
          <span className="text-2xs text-ink/70 hidden sm:inline">
            We don&apos;t store your data with us · Processed privately on your device
          </span>
          <div className="flex items-center gap-3 ml-auto">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 text-xs font-medium text-ink/70 hover:text-ink transition-colors"
            >
              Cancel
            </button>
            {preview && preview.holdings.length > 0 && (() => {
              // When a review exists, Apply commits its validated set.
              const effectiveHoldings = review && reviewReviewValid ? reviewValidation!.holdings : preview.holdings;
              const canApply = review ? reviewReviewValid && reviewReviewCount > 0 : preview.holdings.length > 0;
              return (
              <button
                type="button"
                onClick={() => {
                  if (applied || !canApply) return;
                  if (!reconciliationReady) return; // undecided matches block Apply
                  setApplied(true);
                  // With append + reconciliation decisions, commit the
                  // reconciled set (updates/keeps/skips already resolved).
                  // The reconciled array REPLACES the ledger, so it is sent
                  // as a replace of holdings that already include updates.
                  if (strategy === 'append' && reconciliationSummaryRef.current) {
                    const decisions = reconciliationSummaryRef.current();
                    const result = reconcileImport(current.holdings, effectiveHoldings, decisions);
                    // The reconciled array IS the whole ledger: send it as a
                    // replace, but preserve the ledger's current prepayments
                    // by carrying them in the preview.
                    onApply(
                      { ...preview, holdings: result.holdings, prepayments: current.prepayments, warnings: [...preview.warnings, `Reconciled: ${result.added} added, ${result.updated} updated, ${result.skipped} skipped`] },
                      'replace'
                    );
                    return;
                  }
                  if (review && reviewReviewValid) {
                    // Edited review: validated rows replace the parsed set.
                    onApply(
                      { ...preview, holdings: reviewValidation!.holdings },
                      strategy
                    );
                    return;
                  }
                  onApply(preview, strategy);
                }}
                disabled={applied || !reconciliationReady || !canApply}
                className="px-5 py-2 text-xs font-semibold text-paper bg-ink hover:bg-ink/90 disabled:opacity-50 rounded-lg transition-colors flex items-center gap-2"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>
                  {strategy === 'replace' ? 'Restore' : 'Add'} {effectiveHoldings.length} holding{effectiveHoldings.length === 1 ? '' : 's'}
                </span>
              </button>
              );
            })()}
          </div>
        </div>
      </div>
    </div>
  );
};
