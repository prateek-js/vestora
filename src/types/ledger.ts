import type { WorkspaceKind } from './portfolioWorkspace';

/** Ledger column sorting. */
export interface LedgerSort {
  key: 'name' | 'value' | 'maturity' | 'gain';
  direction: 'asc' | 'desc';
}

/** A named, saved combination of search, category filter, and sort. */
export interface LedgerView {
  id: string;
  name: string;
  /** Which data slot this view belongs to; sample views never appear in personal lists. */
  workspace: WorkspaceKind;
  query: string;
  category: string;
  sort: LedgerSort;
}
