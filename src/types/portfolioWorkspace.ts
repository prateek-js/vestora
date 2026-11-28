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
