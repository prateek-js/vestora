import type { DebtPrepaymentRecord, Holding } from './wealth';

/**
 * The portfolio ledger a workspace slot owns: holdings plus any recorded
 * home-loan prepayment history. Pure data — no persistence, no UI.
 */
export interface PortfolioState {
  profileId: string;
  holdings: Holding[];
  prepayments: DebtPrepaymentRecord[];
}

/**
 * Which data slot the app is operating on. 'sample' is the built-in demo
 * portfolio; 'personal' is the visitor's own ledger. The two never mix.
 */
export type WorkspaceKind = 'sample' | 'personal';

/**
 * Full persisted workspace (v2). Either slot may be absent — a visitor who
 * has only explored samples has no personal ledger yet, and vice versa.
 */
export interface WorkspaceState {
  version: 2;
  active: WorkspaceKind;
  personal: PortfolioState | null;
  sample: PortfolioState | null;
}
