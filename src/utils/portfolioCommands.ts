import type { WorkspaceState, WorkspaceKind } from '../types/portfolioWorkspace';
import type { Holding } from '../types/wealth';
import { validateHolding } from './holdingValidation';

/**
 * Command boundary for portfolio mutations (Task 12): every app change is a
 * validated, pure command against a WorkspaceState. The history layer (Task
 * 12) snapshots the state BEFORE dispatch so any command is reversible.
 *
 * Reasons are a fixed enum — they appear in history labels and analytics,
 * never financial details.
 */

export type CommandReason =
  | 'import'
  | 'restore'
  | 'nav-refresh'
  | 'rebalance'
  | 'reinvest'
  | 'manual'
  | 'chat'
  | 'workspace';

export type PortfolioCommand =
  | { type: 'replace-active'; next: Exclude<WorkspaceState['personal'], null> | Exclude<WorkspaceState['sample'], null>; reason: CommandReason }
  | { type: 'add-holding'; holding: Holding; reason: CommandReason }
  | { type: 'update-holding'; holding: Holding; reason: CommandReason }
  | { type: 'delete-holding'; holdingId: string; reason: CommandReason }
  | { type: 'switch-workspace'; target: WorkspaceKind }
  | { type: 'reset-sample'; sample: { profileId: string; holdings: Holding[]; prepayments: WorkspaceState['personal'] extends null ? never : import('../types/wealth').DebtPrepaymentRecord[] } }
  | { type: 'clear-active'; profileId: string };

function activeOf(state: WorkspaceState) {
  return state.active === 'personal' ? state.personal : state.sample;
}

function withActive(state: WorkspaceState, next: { profileId: string; holdings: Holding[]; prepayments: import('../types/wealth').DebtPrepaymentRecord[] }): WorkspaceState {
  return state.active === 'personal' ? { ...state, personal: next } : { ...state, sample: next };
}

/** Validates and applies a command; pure (returns a new state, never mutates). */
export function reducePortfolioCommand(state: WorkspaceState, command: PortfolioCommand): WorkspaceState {
  switch (command.type) {
    case 'replace-active': {
      if (!command.next || !Array.isArray(command.next.holdings) || !Array.isArray(command.next.prepayments)) {
        throw new Error('replace-active requires a complete portfolio state');
      }
      for (const h of command.next.holdings) {
        if (!validateHolding(h).valid) throw new Error('replace-active received an invalid holding');
      }
      return withActive(state, command.next);
    }
    case 'add-holding': {
      if (!validateHolding(command.holding).valid) throw new Error('add-holding received an invalid holding');
      const active = activeOf(state) ?? { profileId: 'custom', holdings: [], prepayments: [] };
      return withActive(state, { ...active, holdings: [command.holding, ...active.holdings] });
    }
    case 'update-holding': {
      if (!validateHolding(command.holding).valid) throw new Error('update-holding received an invalid holding');
      const active = activeOf(state);
      if (!active) return state;
      return withActive(state, {
        ...active,
        holdings: active.holdings.map((h) => (h.id === command.holding.id ? command.holding : h)),
      });
    }
    case 'delete-holding': {
      const active = activeOf(state);
      if (!active) return state;
      return withActive(state, { ...active, holdings: active.holdings.filter((h) => h.id !== command.holdingId) });
    }
    case 'switch-workspace':
      return { ...state, active: command.target };
    case 'reset-sample':
      return { ...state, active: 'sample', sample: command.sample };
    case 'clear-active':
      return withActive(state, { profileId: command.profileId, holdings: [], prepayments: [] });
    default: {
      const exhaustive: never = command;
      throw new Error(`Unknown command: ${JSON.stringify(exhaustive)}`);
    }
  }
}
