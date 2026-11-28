import React, { useEffect, useId, useRef, useState } from 'react';
import { Search, X, Loader2 } from 'lucide-react';
import type { FundScheme } from '../utils/fundSearch';
import { createFundSearch, MIN_QUERY_LENGTH } from '../utils/fundSearch';
import { searchFunds } from '../utils/navRefresh';

interface FundSchemeComboboxProps {
  value: FundScheme | null;
  onSelect: (scheme: FundScheme) => void;
  onClear: () => void;
  /** Disables search when the selected category is not a mutual fund. */
  disabled?: boolean;
}

const controller = createFundSearch((query) => searchFunds(query));

/**
 * Accessible scheme autocomplete (Task 15): debounced search over the public
 * AMFI/mfapi scheme directory, keyboard-operable (arrows/Enter/Escape),
 * offline manual fallback (clearing the mapping keeps manual entry working).
 * Only the scheme query is sent to the provider — no portfolio data.
 */
export const FundSchemeCombobox: React.FC<FundSchemeComboboxProps> = ({
  value,
  onSelect,
  onClear,
  disabled,
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<FundScheme[]>([]);
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const listId = useId();
  const debounceRef = useRef<number | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, []);

  // Close on outside interaction
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const runSearch = (raw: string) => {
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    if (raw.trim().length < MIN_QUERY_LENGTH) {
      setResults([]);
      setSearching(false);
      setError(false);
      return;
    }
    setSearching(true);
    setError(false);
    debounceRef.current = window.setTimeout(async () => {
      try {
        const { stale, results: found } = await controller.search(raw);
        if (stale) return;
        setResults(found);
        setHighlight(0);
        setOpen(found.length > 0);
      } catch {
        if (!controller) return;
        setResults([]);
        setError(true);
        setOpen(false);
      } finally {
        setSearching(false);
      }
    }, 300);
  };

  const pick = (scheme: FundScheme) => {
    onSelect(scheme);
    setQuery('');
    setOpen(false);
    setResults([]);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;
    if (e.key === 'ArrowDown' && results.length > 0) {
      e.preventDefault();
      setOpen(true);
      setHighlight((h) => (h + 1) % results.length);
    } else if (e.key === 'ArrowUp' && results.length > 0) {
      e.preventDefault();
      setHighlight((h) => (h - 1 + results.length) % results.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (open && results[highlight]) {
        pick(results[highlight]);
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  if (value) {
    return (
      <div className="flex items-center gap-2 rounded-lg bg-mist border border-emerald-500/50 px-2.5 py-1.5 text-xs">
        <span className="min-w-0">
          <span className="block font-medium text-ink truncate">{value.schemeName}</span>
          <span className="block text-2xs font-mono text-ink/60">AMFI {value.schemeCode}</span>
        </span>
        <button
          type="button"
          onClick={onClear}
          disabled={disabled}
          aria-label="Clear mapped scheme"
          className="ml-auto p-1 text-ink/60 hover:text-ink disabled:opacity-40 rounded transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div ref={rootRef} className="relative">
      <div className="relative">
        <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-ink/50" />
        <input
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          disabled={disabled}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            runSearch(e.target.value);
          }}
          onFocus={() => {
            if (results.length > 0) setOpen(true);
          }}
          onKeyDown={onKeyDown}
          placeholder="Find scheme (e.g. Parag Parikh Flexi Cap)"
          className="w-full bg-mist border border-slate-700 rounded-lg pl-8 pr-8 py-2 text-xs text-ink placeholder-ink/50 focus:outline-none focus:border-emerald-500 disabled:opacity-50"
        />
        {searching && (
          <Loader2 className="w-3.5 h-3.5 absolute right-2.5 top-2.5 text-ink/50 animate-spin" />
        )}
      </div>

      {error && (
        <p className="mt-1 text-2xs text-amber-700">
          Scheme search is unavailable right now — you can still enter the name manually and map the code later.
        </p>
      )}

      {open && results.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-50 mt-1 max-h-56 w-full overflow-y-auto rounded-lg border border-slate-700 bg-paper shadow-ink/10 shadow-xl p-1"
        >
          {results.map((scheme, idx) => (
            <li key={scheme.schemeCode} role="option" aria-selected={idx === highlight}>
              <button
                type="button"
                onClick={() => pick(scheme)}
                onMouseEnter={() => setHighlight(idx)}
                className={`w-full text-left rounded-md px-2.5 py-1.5 text-xs transition-colors ${
                  idx === highlight ? 'bg-ink text-paper' : 'text-ink hover:bg-ink/5'
                }`}
              >
                <span className="block truncate">{scheme.schemeName}</span>
                <span className={`block text-2xs font-mono ${idx === highlight ? 'text-paper/70' : 'text-ink/50'}`}>
                  AMFI {scheme.schemeCode}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-1 text-2xs text-ink/50">
        Scheme search sends only the fund name you type to mfapi.in — nothing else leaves your device.
      </p>
    </div>
  );
};
