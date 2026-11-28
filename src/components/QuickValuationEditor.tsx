import React, { useEffect, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import type { Holding } from '../types/wealth';
import { withCurrentValue } from '../utils/ledgerViews';
import { formatCurrency } from '../utils/currency';

interface QuickValuationEditorProps {
  holding: Holding;
  onSave: (holding: Holding) => void;
  onCancel: () => void;
}

/**
 * Inline current-value-only editor (Task 8). Invested amount, category, and
 * dates still go through the full form. Save validates; invalid input shows
 * an inline error instead of committing.
 */
export const QuickValuationEditor: React.FC<QuickValuationEditorProps> = ({
  holding,
  onSave,
  onCancel,
}) => {
  const [text, setText] = useState(String(holding.currentValue));
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  const commit = () => {
    const parsed = Number(text);
    if (text.trim() === '' || Number.isNaN(parsed) || !Number.isFinite(parsed) || parsed < 0) {
      setError('Enter a valid non-negative amount.');
      return;
    }
    try {
      onSave(withCurrentValue(holding, parsed));
    } catch {
      setError('Enter a valid non-negative amount.');
    }
  };

  return (
    <div className="flex items-center justify-end gap-1.5">
      <span className="text-2xs font-mono text-ink/70">INR</span>
      <input
        ref={inputRef}
        type="number"
        min={0}
        step="any"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setError('');
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            commit();
          } else if (e.key === 'Escape') {
            e.preventDefault();
            onCancel();
          }
        }}
        aria-label={`Current value for ${holding.name}`}
        aria-invalid={Boolean(error)}
        className={`w-28 bg-paper border rounded-lg px-2 py-1 text-xs font-mono font-bold text-ink text-right tabular-nums focus:outline-none ${
          error ? 'border-rose-500' : 'border-emerald-500'
        }`}
      />
      <button
        type="button"
        onClick={commit}
        aria-label={`Save value for ${holding.name}`}
        className="p-1 text-emerald-700 hover:text-emerald-800 rounded"
      >
        <Check className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={onCancel}
        aria-label={`Cancel editing ${holding.name}`}
        className="p-1 text-ink/60 hover:text-ink rounded"
      >
        <X className="w-3.5 h-3.5" />
      </button>
      {error && <span className="sr-only">{error}</span>}
      {Number(text) !== holding.currentValue && !error && text.trim() !== '' && Number.isFinite(Number(text)) && (
        <span className="text-2xs text-ink/50 w-16 text-right" title="New gain after saving">
          {formatCurrency(Number(text) - holding.investedAmount, { compact: true, showDecimals: false })}
        </span>
      )}
    </div>
  );
};
