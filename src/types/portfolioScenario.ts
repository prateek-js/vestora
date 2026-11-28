import type { MacroParameters, PortfolioAllocation } from './wealth';
import type { RebalanceDestination } from './rebalance';

/**
 * A saved scenario stores INPUTS (not a second ledger) plus the portfolio
 * fingerprint it was created against, so reopening can say "portfolio
 * changed — results recalculated" honestly.
 */
export type SavedScenario = MacroScenario | RebalanceScenario;

interface ScenarioCommon {
  id: string;
  /** Trimmed, 1–80 characters. */
  name: string;
  workspace: 'sample' | 'personal';
  createdAt: string;
  portfolioFingerprint: string;
}

export interface MacroScenario extends ScenarioCommon {
  kind: 'macro';
  factors: MacroParameters;
  allocation: PortfolioAllocation;
}

export interface RebalanceScenario extends ScenarioCommon {
  kind: 'rebalance';
  sourceHoldingId: string;
  sourceHoldingName: string;
  moveAmountInBase: number;
  destinations: RebalanceDestination[];
}
