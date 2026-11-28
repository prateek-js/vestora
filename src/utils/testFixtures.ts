import type { DebtPrepaymentRecord, Holding } from '../types/wealth';
import type { PortfolioState } from '../types/portfolioWorkspace';
import type { StorageAdapter } from './storageAdapter';

/**
 * Test fixtures shared by pure domain tests. Production code never imports
 * this file — it lives beside tests and is exercised only by them.
 */

/** A valid Holding with every required field set; overrides change the rest. */
export function holding(overrides: Partial<Holding> = {}): Holding {
  return {
    id: 'h-test',
    name: 'Test Holding',
    category: 'FIXED_DEPOSIT',
    institution: 'Test Bank',
    investedAmount: 100000,
    currentValue: 105000,
    currency: 'INR',
    interestRatePct: 7.1,
    purchaseDate: '2025-01-15',
    maturityDate: '2026-06-15',
    unrealizedGain: 5000,
    unrealizedGainPct: 5,
    taxTag: 'SLAB_INCOME',
    ...overrides,
  };
}

export function prepayment(overrides: Partial<DebtPrepaymentRecord> = {}): DebtPrepaymentRecord {
  return {
    id: 'prepay-test',
    date: '2026-01-10',
    sourceName: 'Test FD',
    loanLabel: 'Home Loan',
    amountInBase: 200000,
    currency: 'INR',
    loanRatePct: 8.5,
    interestSaved: 45000,
    monthsSaved: 14,
    ...overrides,
  };
}

/** A portfolio with one holding and one prepayment by default. */
export function portfolio(overrides: Partial<PortfolioState> = {}): PortfolioState {
  return {
    profileId: 'custom',
    holdings: [holding()],
    prepayments: [prepayment()],
    ...overrides,
  };
}

export type StoredRecord = [key: string, value: string];

/** In-memory StorageAdapter; optionally seeded with pre-existing records. */
export function memoryStorage(seed: StoredRecord[] = []): StorageAdapter & { dump(): StoredRecord[] } {
  const store = new Map<string, string>(seed);
  return {
    getItem: (k) => (store.has(k) ? store.get(k)! : null),
    setItem: (k, v) => {
      store.set(k, v);
    },
    removeItem: (k) => {
      store.delete(k);
    },
    dump: () => [...store.entries()],
  };
}

export function storageAlwaysFailing(reason: 'unavailable' | 'quota' | 'invalid'): StorageAdapter {
  const err =
    reason === 'quota'
      ? new DOMException('quota', 'QuotaExceededError')
      : reason === 'unavailable'
        ? new DOMException('blocked', 'SecurityError')
        : new Error('bad write');
  return {
    getItem: () => null,
    setItem: () => {
      throw err;
    },
    removeItem: () => {
      throw err;
    },
  };
}

/** Builds a CSV File with Vestora's portfolio-sheet headers. */
export function csvFile(rows: Holding[]): File {
  const header = 'Instrument Name,Category,Institution,Invested Amount,Current Value,Interest Rate %,Purchase Date,Maturity Date,Currency';
  const lines = rows.map((h) =>
    [
      h.name,
      h.category,
      h.institution,
      String(h.investedAmount),
      String(h.currentValue),
      h.interestRatePct !== undefined ? String(h.interestRatePct) : '',
      h.purchaseDate,
      h.maturityDate ?? '',
      h.currency,
    ].join(',')
  );
  return new File([[header, ...lines].join('\n')], 'test-import.csv', { type: 'text/csv' });
}

/** Builds a Vestora JSON export File, with optional prepayments. */
export function jsonExportFile(
  holdings: Holding[],
  prepayments?: DebtPrepaymentRecord[],
  version: 1 | 2 = 2
): File {
  const body: Record<string, unknown> = {
    app: 'vestora',
    version,
    exportedAt: '2026-11-28T12:00:00.000Z',
    profileId: 'custom',
    holdings,
  };
  if (prepayments !== undefined) body.prepayments = prepayments;
  return new File([JSON.stringify(body)], 'test-backup.json', { type: 'application/json' });
}
