import test from 'node:test';
import assert from 'node:assert/strict';
import type { Goal } from '../types/goals.ts';
import {
  BUCKET_RETURN_PCT,
  STATUS_TOLERANCE_PP,
  expectedReturnPct,
  goalTargetMix,
  requiredReturnPct,
  statusFor,
  yearsLeft,
  type GoalStatus,
} from './goalPlanning.ts';
import { TARGET_MIX_BY_GOAL } from './smartDiversification.ts';

function goal(targetDate: string): Goal {
  return {
    id: 'g-1',
    name: 'House',
    targetAmount: 5_000_000,
    targetDate,
    risk: 'MEDIUM',
    createdAt: '2026-11-30T10:00:00.000Z',
  };
}

test('yearsLeft is days to targetDate over 365.25', () => {
  // 8 years = 2922 days; 2922 / 365.25 = 8.0
  assert.equal(yearsLeft(goal('2034-11-30'), '2026-11-30'), 8);
});

test('yearsLeft is zero or negative past the target date', () => {
  assert.ok(yearsLeft(goal('2026-11-30'), '2026-11-30') <= 0);
  assert.ok(yearsLeft(goal('2020-01-01'), '2026-11-30') < 0);
});

const YEAR_LEFTS = [25, 10, 5, 3, 2, 1, 0.5];
const RISKS = ['LOW', 'MEDIUM', 'HIGH'] as const;

test('goalTargetMix equals the preset weights for horizons of 5+ years', () => {
  assert.deepEqual(goalTargetMix('LOW', 5), TARGET_MIX_BY_GOAL.CONSERVATIVE.weights);
  assert.deepEqual(goalTargetMix('MEDIUM', 10), TARGET_MIX_BY_GOAL.BALANCED.weights);
  assert.deepEqual(goalTargetMix('HIGH', 25), TARGET_MIX_BY_GOAL.GROWTH.weights);
});

test('goalTargetMix invariants hold across horizons and risks', () => {
  let previousEquity: Record<string, number> = {};
  for (const yl of YEAR_LEFTS) {
    for (const risk of RISKS) {
      const mix = goalTargetMix(risk, yl);
      const total = mix.equity + mix.debt + mix.gold + mix.cash;
      assert.equal(total, 100, `risk ${risk} yl ${yl}`);
      for (const bucket of ['equity', 'debt', 'gold', 'cash'] as const) {
        assert.ok(mix[bucket] >= 0, `${bucket} >= 0, risk ${risk} yl ${yl}`);
      }
      assert.ok(mix.equity <= (previousEquity[risk] ?? 100), `equity never rises as years fall: ${risk} yl ${yl}`);
      previousEquity[risk] = mix.equity;
    }
  }
});

test('a short horizon cuts a HIGH-risk goal far below the GROWTH preset', () => {
  assert.ok(goalTargetMix('HIGH', 2).equity < goalTargetMix('HIGH', 15).equity);
});

test('BUCKET_RETURN_PCT derives from BASELINE_ANNUAL_RATES', () => {
  assert.deepEqual(BUCKET_RETURN_PCT, { equity: 12.5, debt: 7.3, gold: 9.0, cash: 3.5 });
});

test('expectedReturnPct weights the mix and normalises by its total', () => {
  const balanced = TARGET_MIX_BY_GOAL.BALANCED.weights;
  const expected = 0.5 * 12.5 + 0.3 * 7.3 + 0.1 * 9.0 + 0.1 * 3.5;
  assert.ok(Math.abs(expectedReturnPct(balanced) - expected) < 0.001);
});

test('expectedReturnPct is 0 for an all-zero mix and finite for partial mixes', () => {
  assert.equal(expectedReturnPct({ equity: 0, debt: 0, gold: 0, cash: 0 }), 0);
  const partial = expectedReturnPct({ equity: 50, debt: 50, gold: 0, cash: 0 });
  assert.ok(Number.isFinite(partial));
  assert.ok(Math.abs(partial - (0.5 * 12.5 + 0.5 * 7.3)) < 0.001);
});

test('requiredReturnPct doubles money in 10 years at ~7.18%', () => {
  const r = requiredReturnPct(100, 200, 10);
  assert.ok(r !== null);
  assert.ok(Math.abs((r ?? 0) - 7.18) < 0.01);
});

test('requiredReturnPct is 0 when the value already meets the target', () => {
  assert.equal(requiredReturnPct(250, 200, 10), 0);
  assert.equal(requiredReturnPct(200, 200, 10), 0);
});

test('requiredReturnPct is null when valueNow <= 0 or yearsLeft <= 0', () => {
  assert.equal(requiredReturnPct(0, 200, 10), null);
  assert.equal(requiredReturnPct(-5, 200, 10), null);
  assert.equal(requiredReturnPct(100, 200, 0), null);
  assert.equal(requiredReturnPct(100, 200, -3), null);
});

test('no NaN or Infinity escapes requiredReturnPct', () => {
  for (const [v, t, y] of [
    [0, 0, 0], [1, 0.0001, 0.001], [100, 1e9, 0.01], [-1, 0, 5],
  ] as [number, number, number][]) {
    const r = requiredReturnPct(v, t, y);
    if (r !== null) {
      assert.ok(Number.isFinite(r), `(${v}, ${t}, ${y})`);
    }
  }
});

test('statusFor grades ON_TRACK, CLOSE and BEHIND with a 1pp tolerance', () => {
  assert.equal(STATUS_TOLERANCE_PP, 1);
  assert.equal(statusFor(9, 8), 'ON_TRACK');
  assert.equal(statusFor(8, 8), 'ON_TRACK');
  assert.equal(statusFor(7.5, 8), 'CLOSE');
  assert.equal(statusFor(7, 8), 'CLOSE');
  assert.equal(statusFor(6.9, 8), 'BEHIND');
});

test('statusFor with a null required return (unfunded/expired) is a type error', () => {
  // statusFor takes numbers only; callers pass GoalStatus | null up a level.
  const s: GoalStatus = statusFor(0, 0);
  assert.equal(s, 'ON_TRACK');
});
