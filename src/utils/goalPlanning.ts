/**
 * Goal rules (spec section 6.2): horizon countdown, target mix with a
 * de-risking glide path, assumed returns, required return and status.
 * Pure functions — callers pass `today`; nothing here reads the clock.
 */
import type { Goal, GoalRisk } from '../types/goals.ts';
import { TARGET_MIX_BY_GOAL, type BucketMix } from './smartDiversification.ts';

const DAY_MS = 86_400_000;
const YEAR_DAYS = 365.25;

/** Years remaining until the goal's target date; may be zero or negative. */
export function yearsLeft(goal: Goal, today: string): number {
  const days =
    (Date.parse(goal.targetDate + 'T00:00:00.000Z') - Date.parse(today + 'T00:00:00.000Z')) /
    DAY_MS;
  return days / YEAR_DAYS;
}

const PRESET_BY_RISK: Record<GoalRisk, keyof typeof TARGET_MIX_BY_GOAL> = {
  LOW: 'CONSERVATIVE',
  MEDIUM: 'BALANCED',
  HIGH: 'GROWTH',
};

/** Buckets that absorb equity removed by the glide path. */
const GLIDE_TO_DEBT_SHARE = 0.75;

/**
 * Target mix from risk and years left. Starting points are the existing
 * presets (LOW→Conservative, MEDIUM→Balanced, HIGH→Growth). Glide rule:
 * when years left is below 5, scale equity by max(yearsLeft, 0.5) / 5 and
 * move the removed equity 75% to debt and 25% to cash; gold is untouched.
 * Rounding never breaks the sum of 100: round each bucket, then put the
 * remainder into debt.
 */
export function goalTargetMix(risk: GoalRisk, yearsLeft: number): BucketMix {
  const preset = TARGET_MIX_BY_GOAL[PRESET_BY_RISK[risk]].weights;
  if (yearsLeft >= 5) return { ...preset };

  const equityScale = Math.max(yearsLeft, 0.5) / 5;
  const equity = preset.equity * equityScale;
  const removed = preset.equity - equity;
  const debt = preset.debt + removed * GLIDE_TO_DEBT_SHARE;
  const cash = preset.cash + removed * (1 - GLIDE_TO_DEBT_SHARE);

  const rounded = {
    equity: Math.round(equity),
    debt: Math.round(debt),
    gold: preset.gold,
    cash: Math.round(cash),
  };
  const remainder = 100 - (rounded.equity + rounded.debt + rounded.gold + rounded.cash);
  rounded.debt += remainder;
  return rounded;
}

/** Assumed annual return per macro bucket, in percent. */
export const BUCKET_RETURN_PCT = {
  equity: 12.5,
  debt: 7.3,
  gold: 9.0,
  cash: 3.5,
};

/** Weighted annual return of a mix, normalised by the mix's total (0 when empty). */
export function expectedReturnPct(mix: BucketMix): number {
  const total = mix.equity + mix.debt + mix.gold + mix.cash;
  if (total <= 0) return 0;
  const weighted =
    (mix.equity * BUCKET_RETURN_PCT.equity +
      mix.debt * BUCKET_RETURN_PCT.debt +
      mix.gold * BUCKET_RETURN_PCT.gold +
      mix.cash * BUCKET_RETURN_PCT.cash) /
    total;
  return Math.round(weighted * 100) / 100;
}

/**
 * Annual rate (%) that grows valueNow to targetAmount over yearsLeft.
 * Null when there is no meaningful answer (nothing invested, or no time left).
 */
export function requiredReturnPct(
  valueNow: number,
  targetAmount: number,
  yearsLeft: number
): number | null {
  if (valueNow <= 0) return null;
  if (targetAmount <= valueNow) return 0;
  if (yearsLeft <= 0) return null;
  const ratio = targetAmount / valueNow;
  // Geometric growth: valueNow * (1 + r)^years = target
  const rate = (Math.pow(ratio, 1 / yearsLeft) - 1) * 100;
  return Number.isFinite(rate) ? Math.round(rate * 100) / 100 : null;
}

export const STATUS_TOLERANCE_PP = 1;

export type GoalStatus = 'ON_TRACK' | 'CLOSE' | 'BEHIND';

export function statusFor(expectedPct: number, requiredPct: number): GoalStatus {
  if (expectedPct >= requiredPct) return 'ON_TRACK';
  if (requiredPct - expectedPct <= STATUS_TOLERANCE_PP) return 'CLOSE';
  return 'BEHIND';
}
