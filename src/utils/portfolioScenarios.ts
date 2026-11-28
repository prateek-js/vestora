import type { PortfolioState } from '../types/portfolioWorkspace';
import type { MacroScenario, RebalanceScenario, SavedScenario } from '../types/portfolioScenario';
import type { StorageAdapter, StorageResult } from './storageAdapter';
import { tryStorageWrite } from './storageAdapter';

/**
 * Saved scenarios (Task 9): named, reusable inputs for the Stress Lab and
 * the Rebalance split. Scenarios store INPUTS plus the portfolio fingerprint
 * they were created against — never a second ledger, and opening one never
 * mutates holdings.
 */

export const SCENARIOS_KEY = 'vestora.scenarios.v1';
export const SCENARIO_NAME_MAX = 80;

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null;
}

function isValidFactors(v: unknown): boolean {
  if (!isRecord(v)) return false;
  return (
    typeof v.inflationRatePct === 'number' &&
    typeof v.interestRateHikeBps === 'number' &&
    typeof v.geopoliticalShockIndex === 'number' &&
    typeof v.equityMarketShockPct === 'number' &&
    typeof v.projectionHorizonYears === 'number'
  );
}

function isValidAllocation(v: unknown): boolean {
  if (!isRecord(v)) return false;
  return (
    typeof v.equities === 'number' &&
    typeof v.fixedIncome === 'number' &&
    typeof v.goldCommodity === 'number' &&
    typeof v.retirementPensions === 'number' &&
    typeof v.liquidCash === 'number'
  );
}

function isValidDestinations(v: unknown): boolean {
  if (!Array.isArray(v)) return false;
  return v.every(
    (d) =>
      isRecord(d) &&
      typeof d.id === 'string' &&
      typeof d.title === 'string' &&
      typeof d.allocatedInBase === 'number' &&
      Number.isFinite(d.allocatedInBase)
  );
}

function parseScenario(v: unknown): SavedScenario | null {
  if (!isRecord(v)) return null;
  if (
    typeof v.id !== 'string' || v.id.length === 0 ||
    typeof v.name !== 'string' || v.name.trim().length === 0 || v.name.length > SCENARIO_NAME_MAX ||
    (v.workspace !== 'sample' && v.workspace !== 'personal') ||
    typeof v.createdAt !== 'string' ||
    typeof v.portfolioFingerprint !== 'string'
  ) {
    return null;
  }
  const common = {
    id: v.id,
    name: v.name,
    workspace: v.workspace as SavedScenario['workspace'],
    createdAt: v.createdAt,
    portfolioFingerprint: v.portfolioFingerprint,
  };
  if (v.kind === 'macro') {
    if (!isValidFactors(v.factors) || !isValidAllocation(v.allocation)) return null;
    return {
      ...common,
      kind: 'macro',
      factors: v.factors as MacroScenario['factors'],
      allocation: v.allocation as MacroScenario['allocation'],
    };
  }
  if (v.kind === 'rebalance') {
    if (
      typeof v.sourceHoldingId !== 'string' ||
      typeof v.sourceHoldingName !== 'string' ||
      typeof v.moveAmountInBase !== 'number' || !Number.isFinite(v.moveAmountInBase) ||
      !isValidDestinations(v.destinations)
    ) {
      return null;
    }
    return {
      ...common,
      kind: 'rebalance',
      sourceHoldingId: v.sourceHoldingId,
      sourceHoldingName: v.sourceHoldingName,
      moveAmountInBase: v.moveAmountInBase,
      destinations: v.destinations as RebalanceScenario['destinations'],
    };
  }
  return null;
}

/** Loads scenarios; malformed records and broken entries degrade safely. */
export function loadScenarios(storage: StorageAdapter): SavedScenario[] {
  try {
    const raw = storage.getItem(SCENARIOS_KEY);
    if (raw === null) return [];
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data.map(parseScenario).filter((s): s is SavedScenario => s !== null);
  } catch {
    return [];
  }
}

/** Inserts or updates a scenario by ID; invalid records report cleanly. */
export function saveScenario(storage: StorageAdapter, scenario: SavedScenario): StorageResult {
  if (validateScenario(scenario) === null) return { ok: false, reason: 'invalid' };
  return tryStorageWrite(() => {
    const rest = loadScenarios(storage).filter((s) => s.id !== scenario.id);
    storage.setItem(SCENARIOS_KEY, JSON.stringify([...rest, scenario]));
  });
}

export function deleteScenario(storage: StorageAdapter, id: string): StorageResult {
  return tryStorageWrite(() => {
    const rest = loadScenarios(storage).filter((s) => s.id !== id);
    storage.setItem(SCENARIOS_KEY, JSON.stringify(rest));
  });
}

/** Validates an unknown value as a SavedScenario; null when unusable. */
export function validateScenario(s: unknown): SavedScenario | null {
  return parseScenario(s);
}

export type ScenarioStatus = 'current' | 'changed' | 'missing-source' | 'overdrawn';

/**
 * Live status of a saved scenario against the portfolio on screen:
 * - current: fingerprint matches, source exists, allocations sane.
 * - changed: the portfolio differs from when the scenario was saved
 *   (results must be recalculated — inputs still apply).
 * - missing-source: the source holding no longer exists (cannot apply).
 * - overdrawn: destinations exceed the source holding's current value or
 *   contain invalid amounts (cannot apply).
 */
export function scenarioStatus(scenario: SavedScenario, portfolio: PortfolioState): ScenarioStatus {
  if (scenario.kind === 'rebalance') {
    const source = portfolio.holdings.find((h) => h.id === scenario.sourceHoldingId);
    if (!source) return 'missing-source';
    const total = scenario.destinations.reduce((acc, d) => acc + d.allocatedInBase, 0);
    if (scenario.destinations.some((d) => d.allocatedInBase < 0) || total > source.currentValue + 0.01) {
      return 'overdrawn';
    }
  }
  return scenario.portfolioFingerprint === fingerprintOf(portfolio) ? 'current' : 'changed';
}

/** Portfolio fingerprint (same canonicalization as onboarding milestones). */
function fingerprintOf(p: PortfolioState): string {
  const holdingPart = p.holdings
    .map((h) => [h.id, h.name, h.category, h.investedAmount, h.currentValue, h.maturityDate ?? '', h.purchaseDate].join('|'))
    .sort()
    .join(';');
  const prepayPart = p.prepayments
    .map((pp) => [pp.id, pp.date, pp.amountInBase, pp.interestSaved, pp.monthsSaved].join('|'))
    .sort()
    .join(';');
  return `${p.holdings.length}#${holdingPart}#${p.prepayments.length}#${prepayPart}`;
}
