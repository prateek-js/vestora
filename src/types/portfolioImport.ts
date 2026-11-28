import type { DebtPrepaymentRecord, Holding } from './wealth';

/** Why an import is happening: bring holdings in, or restore a full backup. */
export type ImportIntent = 'holdings' | 'restore';

/** Replace wipes the current ledger; append adds to it. */
export type ImportStrategy = 'replace' | 'append';

/** Where the import was initiated from — drives commit routing, not parsing. */
export type ImportSource = 'welcome' | 'toolbar' | 'ledger' | 'demo' | 'chat';

export interface ImportRequest {
  intent: ImportIntent;
  source: ImportSource;
}

/** One skipped source row, with its raw text for later repair features. */
export interface ImportSkippedRow {
  row: number;
  reason: string;
  raw: string;
}

/**
 * The result of parsing a file. Parsing is pure: it never touches storage or
 * app state. Commit happens only through applyImport after an explicit
 * confirmation.
 */
export interface ImportPreview {
  holdings: Holding[];
  /** Full-backup restore only; undefined for ordinary holdings imports. */
  prepayments?: DebtPrepaymentRecord[];
  sourceFormat: 'workbook' | 'text' | 'json';
  skipped: ImportSkippedRow[];
  warnings: string[];
}
