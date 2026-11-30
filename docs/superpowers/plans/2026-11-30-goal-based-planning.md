# Goal-based planning Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let users add several optional goals (amount, horizon, risk), link holdings to them with percent splits, and see per-goal status, per-goal rebalancing and a projected after-rebalancing chart.

**Architecture:** A pure, tested domain layer (`goalState`, `goalStorage`, `goalPlanning`, `goalSummary`, `goalProjection`, `goalRebalance`) sits beside the existing utils. The existing diversification engine gets one small generalisation (explicit target mix) with no behaviour change. UI is additive: a new Goals tab, a goal control on ledger rows, and one optional onboarding step. The existing Rebalance view is untouched.

**Tech Stack:** React 19, TypeScript, Tailwind, Recharts, `node:test` + `tsx`. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-11-30-goal-based-planning-design.md`

## Global Constraints

- Everything runs in the browser. No backend, accounts, trading or external AI service. No new runtime dependencies.
- INR only. XIRR is out of scope. The Overview trend chart is synthetic and is not reused or fixed.
- Goals are stored under the new key `vestora.goals.v1`, per workspace (sample and personal never share goals). Malformed or unavailable storage must not crash the app and must not delete valid prior state.
- Analytics events use fixed enums only. Goal names, amounts and holding names never go into analytics, URLs or diagnostics.
- Users with no goals, and the demo, see no behaviour change. `RebalanceTab`'s existing flow is not reworked.
- Every projected figure is labelled as an estimate from assumed returns, not a promise.
- Code rules: fonts only in `index.css` as already arranged, Tailwind classes only, no inline styles without approval, no hardcoded colours (use existing brand tokens such as `bg-equity`, `text-ink`), no `any`, no deep relative imports.
- Accessible labels, keyboard operation, modal focus handling via `useDialogA11y`, and usable layouts at 360px and desktop.
- Tests: `node:test`, `node:assert/strict`, imports with `.ts` extensions, fixtures from `src/utils/testFixtures.ts` (`holding`, `portfolio`, `memoryStorage`, `storageAlwaysFailing`). Run one file with `node --import tsx --test <file>`. Full suite: `node --import tsx --test src/demo/*.test.ts src/utils/*.test.ts src/components/*.test.ts`. Type check: `npm run lint`.
- Commit steps run only once the owner has authorised commits. Before the first commit, confirm `git config user.email` is `prateekdesai1990@gmail.com` (repo-local; never change global config). No push, deploy or dependency install without authorisation.

## Review Focus

- A holding's splits total more than 100% (UI and `setHoldingSplits` reject it with a clear message). Pinned in Task 1 and Task 8.
- A goal with no linked holdings, or a linked holding worth zero: no `NaN`/`Infinity` anywhere, "Link holdings to start tracking" instead. Pinned in Task 4 and Task 5.
- A goal already worth more than its target, a horizon under one year, and a goal past its target date. Pinned in Task 3 and Task 4.
- Corrupt, partial or unavailable `vestora.goals.v1` storage, and a holding or goal deleted while linked. Pinned in Task 1 and Task 6.
- A backup made before this feature restores without goals and without error. Pinned in Task 7.

## File Structure

| File | Responsibility |
|---|---|
| `src/types/goals.ts` (new) | `Goal`, `GoalSplit`, `GoalAllocations`, `GoalsState`, `GoalRisk` |
| `src/utils/goalState.ts` (new) | Pure add/update/delete/split/prune operations and input validation |
| `src/utils/goalStorage.ts` (new) | Versioned per-workspace load/save, `parseGoalsState` |
| `src/utils/goalPlanning.ts` (new) | Years left, target mix, expected and required return, status |
| `src/utils/goalSummary.ts` (new) | Goal-weighted holding slices and `summarizeGoal` |
| `src/utils/goalProjection.ts` (new) | Projection series and whole-portfolio inputs |
| `src/utils/goalRebalance.ts` (new) | Per-goal plans and move-conflict detection |
| `src/utils/smartDiversification.ts` (modify) | Export bucket helpers; optional explicit target mix |
| `src/utils/simulationEngine.ts` (modify) | Export existing baseline rates (no behaviour change) |
| `src/utils/backupRestore.ts` (modify) | Optional `goals` in export and restore |
| `src/utils/tabRouting.ts`, `src/utils/seo.ts`, `src/components/Navbar.tsx` (modify) | New `goals` tab |
| `src/components/GoalsTab.tsx`, `GoalCard.tsx`, `GoalForm.tsx`, `GoalRebalancePanel.tsx`, `GoalProjectionChart.tsx`, `HoldingGoalControl.tsx`, `OnboardingGoalsStep.tsx` (new) | UI |
| `src/App.tsx`, `src/components/OverviewTab.tsx`, `src/types/onboarding.ts`, `src/utils/onboardingState.ts` (modify) | Wiring |

---

### Task 1: Goal model, state operations and storage

**Files:**
- Create: `src/types/goals.ts`, `src/utils/goalState.ts`, `src/utils/goalStorage.ts`
- Test: `src/utils/goalState.test.ts`, `src/utils/goalStorage.test.ts`

**Interfaces:**
- Produces (types): `GoalRisk = 'LOW' | 'MEDIUM' | 'HIGH'`; `Goal { id; name; targetAmount; targetDate /* YYYY-MM-DD */; risk: GoalRisk; createdAt }`; `GoalSplit { goalId: string; pct: number }`; `GoalAllocations = Record<string /* holdingId */, GoalSplit[]>`; `GoalsState { version: 1; goals: Goal[]; allocations: GoalAllocations }`; `EMPTY_GOALS: GoalsState`.
- Produces (`goalState.ts`): `GOAL_NAME_MAX = 80`; `type GoalInput = { name: string; targetAmount: number; horizonYears: number; risk: GoalRisk }`; `validateGoalInput(i: GoalInput): { valid: true } | { valid: false; errors: string[] }`; `targetDateFromYears(today: string, years: number): string`; `addGoal(s: GoalsState, i: GoalInput, today: string, id: string): GoalsState`; `updateGoal(s, goalId, i: GoalInput, today): GoalsState`; `deleteGoal(s, goalId): GoalsState`; `setHoldingSplits(s, holdingId, splits: GoalSplit[]): { ok: true; state: GoalsState } | { ok: false; error: string }`; `assignAllToGoal(s, goalId, holdingIds: string[]): GoalsState`; `pruneHoldings(s, liveHoldingIds: string[]): GoalsState`.
- Produces (`goalStorage.ts`): `GOALS_KEY = 'vestora.goals.v1'`; `parseGoalsState(raw: unknown): GoalsState | null`; `loadGoals(storage: StorageAdapter, workspace: WorkspaceKind): GoalsState`; `saveGoals(storage, workspace, state): StorageResult`.

- [ ] **Step 1: Write failing tests in `goalState.test.ts`.** Assert: `targetDateFromYears('2026-11-30', 8) === '2034-11-30'` (days = `Math.round(years * 365.25)`); `validateGoalInput` rejects empty name, name over 80 chars, `targetAmount <= 0` or non-finite, `horizonYears <= 0` or over 60; `addGoal` appends with derived `targetDate` and the given `id`; `updateGoal` re-derives `targetDate`; `deleteGoal` removes the goal and every split that names it (a holding left with no splits loses its entry); `setHoldingSplits` returns `{ ok: false }` for a total over 100, a split naming an unknown goal, a duplicate goal in one list, or `pct <= 0`; accepts exactly 100 and 60+40; an empty list clears the entry; `assignAllToGoal` sets `[{ goalId, pct: 100 }]` for each id, replacing earlier splits; `pruneHoldings` drops entries for ids not in the live list.
- [ ] **Step 2: Run** `node --import tsx --test src/utils/goalState.test.ts`. Expected: FAIL (modules missing).
- [ ] **Step 3: Implement** `src/types/goals.ts` and `goalState.ts` per the signatures. Operations are immutable (return new state).
- [ ] **Step 4: Run the same command.** Expected: PASS.
- [ ] **Step 5: Write failing tests in `goalStorage.test.ts`** following `portfolioScenarios.test.ts`. The stored record is `{ version: 1, sample: GoalsState | null, personal: GoalsState | null }`. Assert: empty storage loads `EMPTY_GOALS`; save then load round-trips per workspace and the other slot is unaffected; saving `personal` preserves a valid `sample` slot; invalid JSON, a wrong `version`, or a slot with a malformed goal (bad risk, non-finite amount, bad date, split referencing an unknown goal) loads `EMPTY_GOALS` **without writing to storage** (`memoryStorage().dump()` unchanged); `storageAlwaysFailing('quota')` makes `saveGoals` return `{ ok: false, reason: 'quota' }`.
- [ ] **Step 6: Run** `node --import tsx --test src/utils/goalStorage.test.ts`. Expected: FAIL.
- [ ] **Step 7: Implement** `goalStorage.ts` (use `tryStorageWrite`). `parseGoalsState` is strict and is reused by Task 7.
- [ ] **Step 8: Run both test files.** Expected: PASS.
- [ ] **Step 9: Commit** `feat: goal model, state operations and storage`.

---

### Task 2: Generalise the diversification engine (no behaviour change)

**Files:**
- Modify: `src/utils/smartDiversification.ts`, `src/utils/simulationEngine.ts`
- Test: `src/utils/smartDiversification.test.ts` (new)

**Interfaces:**
- Produces: exported `classifyHoldingBucket(h: Holding): MacroBucket`; `bucketValues(holdings: Holding[]): BucketMix` (rupee value per bucket, NPS split 50/50, exactly as `analyzeAllocationProfile` does today); `SmartDiversificationPreferences` gains optional `targetMix?: BucketMix` and `targetLabel?: string`; `analyzeAllocationProfile(holdings, goal, targetMix?: BucketMix)`; in `simulationEngine.ts`, `export const BASELINE_ANNUAL_RATES = { equities: 0.125, fixedIncome: 0.073, gold: 0.09, retirement: 0.082, cash: 0.035 }` used by `runMacroSimulation` in place of its local copy.

- [ ] **Step 1: Write a characterization test first** (`smartDiversification.test.ts`): for a fixture of 5 mixed holdings (equity MF, FD, gold bond, cash, NPS), and each of `CONSERVATIVE`/`BALANCED`/`GROWTH`, assert `generateSmartDiversificationPlans(holdings, prefs, null)` deep-equals an inline expected snapshot. Capture the expected values by running the function once on current code and pasting them in.
- [ ] **Step 2: Run** `node --import tsx --test src/utils/smartDiversification.test.ts`. Expected: PASS on the unmodified code. This is the safety net.
- [ ] **Step 3: Implement** the exports and optional parameters. When `targetMix` is absent the code path must be identical. Everywhere `generateSmartDiversificationPlans` builds text from `TARGET_MIX_BY_GOAL[prefs.goal].label` (for example the rationale near line 569), use `prefs.targetLabel ?? TARGET_MIX_BY_GOAL[prefs.goal].label`. Also export `BASELINE_ANNUAL_RATES` and use it inside `runMacroSimulation`.
- [ ] **Step 4: Add tests:** `bucketValues` sums to the total current value and puts NPS half in equity, half in debt; with `targetMix` passed, `analysis.targetPct` equals it and `gapPct` is computed against it; with `targetLabel: 'House'` no rationale string contains "Balanced".
- [ ] **Step 5: Run** the new test file, then the full suite. Expected: all PASS, including existing `splitEngine`, `planLines` and `storyGame` tests.
- [ ] **Step 6: Commit** `refactor: explicit target mix for diversification engine`.

---

### Task 3: Goal rules (target mix, returns, status)

**Files:**
- Create: `src/utils/goalPlanning.ts`
- Test: `src/utils/goalPlanning.test.ts`

**Interfaces:**
- Consumes: `TARGET_MIX_BY_GOAL`, `BucketMix`, `MacroBucket` (Task 2 file), `BASELINE_ANNUAL_RATES`, `Goal`, `GoalRisk`.
- Produces: `yearsLeft(goal: Goal, today: string): number` (days to `targetDate` divided by 365.25; may be zero or negative); `goalTargetMix(risk: GoalRisk, yearsLeft: number): BucketMix`; `BUCKET_RETURN_PCT: Record<MacroBucket, number>` (12.5, 7.3, 9.0, 3.5, derived from `BASELINE_ANNUAL_RATES`); `expectedReturnPct(mix: BucketMix): number` (weighted by mix, normalised by its total, 0 for an all-zero mix); `requiredReturnPct(valueNow: number, targetAmount: number, yearsLeft: number): number | null`; `STATUS_TOLERANCE_PP = 1`; `type GoalStatus = 'ON_TRACK' | 'CLOSE' | 'BEHIND'`; `statusFor(expectedPct: number, requiredPct: number): GoalStatus`.

- [ ] **Step 1: Write failing tests.** Pin exact values: for `yearsLeft >= 5`, `goalTargetMix('LOW'|'MEDIUM'|'HIGH', y)` equals `TARGET_MIX_BY_GOAL` `CONSERVATIVE`/`BALANCED`/`GROWTH` weights. Pin invariants over `yearsLeft` of 0.5, 1, 2, 3, 5, 10, 25 for all risks: each mix sums to 100, no bucket is negative, equity never rises as `yearsLeft` falls, and `goalTargetMix('HIGH', 2).equity < goalTargetMix('HIGH', 15).equity`. `requiredReturnPct(100, 200, 10)` is about 7.18 (within 0.01); returns `0` when `valueNow >= target`; returns `null` when `valueNow <= 0` or `yearsLeft <= 0`; no `NaN`/`Infinity` for any of those inputs. `statusFor(9, 8)` is `ON_TRACK`; `statusFor(8, 8)` is `ON_TRACK`; `statusFor(7.5, 8)` is `CLOSE`; `statusFor(7, 8)` is `CLOSE`; `statusFor(6.9, 8)` is `BEHIND`. `expectedReturnPct` of the `BALANCED` weights equals `0.5*12.5 + 0.3*7.3 + 0.1*9 + 0.1*3.5` (within 0.001).
- [ ] **Step 2: Run** `node --import tsx --test src/utils/goalPlanning.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Glide rule (documented in a comment): start from the risk's preset; when `yearsLeft < 5`, scale equity by `max(yearsLeft, 0.5) / 5` and move the removed equity 75% to debt and 25% to cash; never round in a way that breaks the sum of 100 (round, then put the remainder into debt).
- [ ] **Step 4: Run** the test file. Expected: PASS.
- [ ] **Step 5: Commit** `feat: goal planning rules`.

---

### Task 4: Goal slices and summaries

**Files:**
- Create: `src/utils/goalSummary.ts`
- Test: `src/utils/goalSummary.test.ts`

**Interfaces:**
- Consumes: Task 1 types, Task 2 `bucketValues`, Task 3 functions.
- Produces: `goalSlice(holdings: Holding[], allocations: GoalAllocations, goalId: string): Holding[]` (each linked holding scaled by `pct / 100`: `currentValue`, `investedAmount`, `unrealizedGain`, `units`; same `id`; slices with zero value omitted); `unassignedSlice(holdings, allocations): Holding[]` (the remaining share of each holding); `type GoalState = 'UNFUNDED' | 'ACTIVE' | 'DATE_REACHED'`; `interface GoalSummary { goalId; state: GoalState; valueNow; fundedPct; yearsLeft; requiredReturnPct: number | null; currentMix: BucketMix; currentReturnPct: number; currentStatus: GoalStatus | null; targetMix: BucketMix; afterReturnPct: number; afterStatus: GoalStatus | null }`; `summarizeGoal(goal: Goal, holdings: Holding[], allocations: GoalAllocations, today: string): GoalSummary`.

- [ ] **Step 1: Write failing tests.** `goalSlice` with a 60/40 split returns 60% and 40% of `currentValue`, and the two slices plus `unassignedSlice` sum back to the original value. `summarizeGoal` pins: a funded goal at 1,000,000 against a target of 2,000,000 in 10 years gives `state: 'ACTIVE'`, `fundedPct: 50`, a non-null `requiredReturnPct`, and both statuses non-null; `afterReturnPct` equals `expectedReturnPct(targetMix)` (the "after rebalancing" mix is the goal's target mix, a design call); no linked holdings gives `state: 'UNFUNDED'`, null statuses, null required return, and every number finite; `targetDate` before `today` gives `state: 'DATE_REACHED'` with `fundedPct` still computed and null statuses (this check wins over `UNFUNDED`); value above target gives `ACTIVE`, `requiredReturnPct: 0`, `fundedPct` above 100, status `ON_TRACK`; a linked holding with `currentValue: 0` behaves as unfunded.
- [ ] **Step 2: Run** `node --import tsx --test src/utils/goalSummary.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** `currentMix` is `bucketValues(slice)` normalised to percentages.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: goal slices and summaries`.

---

### Task 5: Projection series

**Files:**
- Create: `src/utils/goalProjection.ts`
- Test: `src/utils/goalProjection.test.ts`

**Interfaces:**
- Consumes: Tasks 1, 3, 4; `TARGET_MIX_BY_GOAL`, `DiversificationGoal`.
- Produces: `DEFAULT_PROJECTION_YEARS = 5`; `MAX_PORTFOLIO_PROJECTION_YEARS = 30`; `interface ProjectionPoint { year: number; asIsValue: number; afterValue: number; asIsReturnPct: number; afterReturnPct: number }`; `projectSeries(i: { baseValue: number; costBase: number; asIsReturnPct: number; afterReturnPct: number; years: number }): ProjectionPoint[]` (integer years 0 to `ceil(years)`, compounding annually; return % is relative to `costBase`, and `0` when `costBase <= 0`); `interface PortfolioProjectionInputs { baseValue; costBase; asIsReturnPct; afterReturnPct; years; costBasisReliable: boolean }`; `portfolioProjectionInputs(holdings: Holding[], goals: GoalsState, today: string, generalPreset: DiversificationGoal): PortfolioProjectionInputs`.

- [ ] **Step 1: Write failing tests.** `projectSeries` year 0 equals `baseValue` for both lines; year 1 equals `baseValue * (1 + rate/100)`; return % at year 0 is `(baseValue - costBase) / costBase * 100`; `costBase: 0` gives finite values; `years: 0` still returns the single year-0 point. `portfolioProjectionInputs` with no goals: `years === 5`, `asIsReturnPct` is the expected return of the whole current mix, and `afterReturnPct` is the expected return of `TARGET_MIX_BY_GOAL[generalPreset].weights`. With two funded goals plus unassigned money, `afterReturnPct` is the value-weighted average of each goal's target-mix return and the preset's return for the unassigned part, and `years` is the longest active goal's years left, capped at 30. `costBasisReliable` is false only when some holding has `meta.costBasis === 'unknown'` or `investedAmount <= 0` (a design call: legacy holdings with no `meta` count as reliable, otherwise the chart would always fall back).
- [ ] **Step 2: Run** `node --import tsx --test src/utils/goalProjection.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: goal projection series`.

---

### Task 6: Per-goal rebalancing and move conflicts

**Files:**
- Create: `src/utils/goalRebalance.ts`
- Test: `src/utils/goalRebalance.test.ts`

**Interfaces:**
- Consumes: Task 2 (`generateSmartDiversificationPlans`, `SmartDiversificationPreferences`, `AllocationProfileAnalysis`, `SmartDiversificationPlan`, `LiveMarketBenchmarks`), Tasks 3–4.
- Produces: `type GoalRebalanceResult = { analysis: AllocationProfileAnalysis; plans: SmartDiversificationPlan[] }`; `goalRebalance(goal: Goal, holdings: Holding[], allocations: GoalAllocations, today: string, prefs: Omit<SmartDiversificationPreferences, 'goal' | 'targetMix' | 'targetLabel'>, benchmarks: LiveMarketBenchmarks | null): GoalRebalanceResult` (runs on the goal's slice with `targetMix = goalTargetMix(...)`, `targetLabel = goal.name`, and `goal` set to the matching preset only to satisfy the type); `interface MoveConflict { holdingId: string; sellingGoalId: string; wantingGoalId: string }`; `findMoveConflicts(goals: Goal[], allocations: GoalAllocations, results: Record<string, GoalRebalanceResult>): MoveConflict[]`.

- [ ] **Step 1: Write failing tests.** `goalRebalance` for a goal whose slice is all cash returns `analysis.targetPct` equal to `goalTargetMix(...)` and at least one plan whose `sourceHolding.id` is the cash holding; plan move amounts never exceed that goal's slice value of the source holding; an unfunded goal returns no plans and does not throw. `findMoveConflicts`: holding X is split 50/50 across goals A and B; A's plan sources X (bucket `equity`) while B's `analysis.gapPct.equity > 0` (B is underweight equity) gives one conflict `{ holdingId: X, sellingGoalId: A, wantingGoalId: B }`; no conflict when X belongs to only one goal; no conflict when B is not underweight in that bucket.
- [ ] **Step 2: Run** `node --import tsx --test src/utils/goalRebalance.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** The bucket of a plan's source is `classifyHoldingBucket(plan.sourceHolding)`.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: per-goal rebalance and conflict detection`.

---

### Task 7: Backups include goals (optional)

**Files:**
- Modify: `src/utils/backupRestore.ts`
- Test: `src/utils/backupRestore.test.ts` (extend if present, otherwise create)

**Interfaces:**
- Consumes: `GoalsState`, `parseGoalsState` (Task 1).
- Produces: `PortfolioExport.goals?: GoalsState`; `buildExport(profileId, holdings, extras?: { prepayments?; goals?: GoalsState })` (omit the field when there are no goals); `RestoreResult.goals?: GoalsState`.

- [ ] **Step 1: Write failing tests:** an export built with goals restores the same goals; an export with no goals has no `goals` key; a **version-2 backup file written before this feature** (no `goals` field) restores with `goals` undefined and no error; a backup with malformed `goals` still restores the holdings and returns `goals` undefined; goal splits that name holding ids absent from the backup are dropped via `pruneHoldings`.
- [ ] **Step 2: Run** `node --import tsx --test src/utils/backupRestore.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** with no change to `EXPORT_VERSION` (the field is optional).
- [ ] **Step 4: Run** the file and the full suite. Expected: PASS.
- [ ] **Step 5: Commit** `feat: include goals in backups`.

---

### Task 8: Goals tab, goal form and app wiring

**Files:**
- Create: `src/components/GoalsTab.tsx`, `GoalCard.tsx`, `GoalForm.tsx`
- Modify: `src/utils/tabRouting.ts`, `src/utils/seo.ts`, `src/components/Navbar.tsx` (both the desktop and mobile entries), `src/App.tsx`
- Test: `src/utils/tabRouting.test.ts` (extend)

**Interfaces:**
- Consumes: Tasks 1, 4, 7.
- Produces: `AppTab` gains `'goals'`; `GoalForm` props `{ initial?: Goal; onSubmit: (input: GoalInput) => void; onCancel: () => void }` (fields: name, target amount in ₹, years, risk as three radio buttons, with inline validation from `validateGoalInput`); `GoalCard` props `{ goal: Goal; summary: GoalSummary; onEdit: () => void; onDelete: () => void; onRebalance: () => void }`; `GoalsTab` props `{ goals: GoalsState; holdings: Holding[]; today: string; onAdd(input: GoalInput): void; onUpdate(id: string, input: GoalInput): void; onDelete(id: string): void; … }`.

- [ ] **Step 1: Write failing routing tests:** `tabFromHash('#goals') === 'goals'`; `planUrlSync('goals', '')` returns `{ seoView: 'goals', nextHash: '#goals' }`; unknown hashes still land on Overview.
- [ ] **Step 2: Run** `node --import tsx --test src/utils/tabRouting.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement routing**, add a `goals` entry to the SEO view metadata in `seo.ts` (match the existing entries' shape; the type checker will point at every place that needs it), and add Goals to both Navbar menus.
- [ ] **Step 4: Wire goals state in `App.tsx`:** load with `loadGoals(storage, workspace.active)` and reload when `workspace.active` changes; persist with `saveGoals` on change; call `pruneHoldings` when holdings change; surface a failed `saveGoals` result the same way the app already surfaces failed portfolio saves. Pass the Goals state into backup export and apply `RestoreResult.goals` on restore. Fire fixed-enum events `goal_added`, `goal_updated`, `goal_deleted` with no payload values.
- [ ] **Step 5: Build `GoalForm`, `GoalCard`, `GoalsTab`.** Card layout as in the spec: name, `₹ target in N yrs`, status badge, value now and required return, current mix return → after-rebalancing return, and buttons Rebalance for this goal and Edit goal. Status uses text plus icon as well as colour. States: `UNFUNDED` shows "Link holdings to start tracking" and no return figures; `DATE_REACHED` shows "Goal date reached", percent funded and an Edit goal button; no goals shows a short explanation and an "Add a goal" button. Delete asks for confirmation. Estimate wording: "Estimates use assumed returns by asset type. They are not promises."
- [ ] **Step 6: Verify.** Run `npm run lint` (Expected: no errors) and `node --import tsx --test src/utils/tabRouting.test.ts` (Expected: PASS). Run the app (use the `run` skill), add two goals, reload, confirm they persist; switch to the sample workspace and confirm the goals do not appear; check at 360px and desktop widths.
- [ ] **Step 7: Commit** `feat: goals tab`.

---

### Task 9: Link holdings to goals

**Files:**
- Create: `src/components/HoldingGoalControl.tsx`
- Modify: `src/components/OverviewTab.tsx` (ledger row actions, near the `onEditHolding` button around line 1570), `src/App.tsx`

**Interfaces:**
- Consumes: Task 1 `setHoldingSplits`, `GoalsState`.
- Produces: `HoldingGoalControl` props `{ holding: Holding; goals: Goal[]; splits: GoalSplit[]; onChange: (splits: GoalSplit[]) => { ok: true } | { ok: false; error: string } }`. A "Goal" select (options: Unassigned plus each goal) that sets a single 100% split; a "Split" link that opens percent inputs per goal with a running total and the error message when the total exceeds 100%. The control is hidden when there are no goals, so the ledger is unchanged for users without goals.

- [ ] **Step 1: Build the control** and pass `goals`, `allocations` and an `onChangeSplits(holdingId, splits)` handler (calling `setHoldingSplits`) from `App` through `OverviewTab`.
- [ ] **Step 2: Verify** with `npm run lint` (no errors), then in the running app: with no goals the ledger looks as before; with goals, assigning a holding changes that goal's value on the Goals tab; entering 70 and 50 shows the over-100% message and keeps the previous splits; deleting a linked holding removes its link; deleting a linked goal moves its share to Unassigned; keyboard-only operation works.
- [ ] **Step 3: Commit** `feat: link holdings to goals`.

---

### Task 10: Goal rebalance panel and projection chart

**Files:**
- Create: `src/components/GoalRebalancePanel.tsx`, `src/components/GoalProjectionChart.tsx`
- Modify: `src/components/GoalsTab.tsx`, `src/App.tsx`

**Interfaces:**
- Consumes: Tasks 4–6 outputs; the plan-card entry point `RebalanceTab` already uses for smart plans (find where `SmartDiversificationPlan` cards hand off, and reuse it through `rebalanceSourceId` and `setActiveTab('rebalance')` in `App`).
- Produces: `GoalRebalancePanel` props `{ goal: Goal; result: GoalRebalanceResult; conflicts: MoveConflict[]; goalNames: Record<string, string>; onOpenPlan: (plan: SmartDiversificationPlan) => void }`, showing current versus target mix, plans in plain language, and for each conflict the line "This holding also funds {other goal}, which suggests the opposite move." `GoalProjectionChart` props `{ view: 'portfolio' | { goalId: string }; … }` with a selector (Whole portfolio plus each funded goal) and a Recharts line chart using existing brand tokens.

- [ ] **Step 1: Build `GoalRebalancePanel`**, opened from "Rebalance for this goal". Fetch benchmarks the same way `RebalanceTab` does, or pass `null` and say plans use fallback rates; the builder picks whichever avoids duplicating the fetch.
- [ ] **Step 2: Build `GoalProjectionChart`.** Whole portfolio: return % lines, as-is versus after rebalancing, using `portfolioProjectionInputs` and `projectSeries`; when `costBasisReliable` is false, plot ₹ value and show why. Single goal: ₹ value lines plus a dashed target line, with a toggle to return % (target line at target ÷ value now − 1). Unfunded goals show "Link holdings to start tracking" instead of a chart. Always show the estimate note and list the assumed returns per asset type. Add an accessible text summary of the end values under the chart.
- [ ] **Step 3: Verify** with `npm run lint` and `npm run build` (no errors). In the running app: with no goals the portfolio chart appears with a 5-year horizon; with goals the selector switches views; the after line ends at or above the as-is line only when the target mix returns more; the chart reads correctly at 360px; a goal with 100% in one holding and a goal sharing a holding show the conflict note when the Task 6 condition holds.
- [ ] **Step 4: Commit** `feat: goal rebalance panel and projection chart`.

---

### Task 11: Optional onboarding step

**Files:**
- Create: `src/components/OnboardingGoalsStep.tsx`
- Modify: `src/types/onboarding.ts`, `src/utils/onboardingState.ts`, `src/App.tsx`
- Test: `src/utils/onboardingState.test.ts` (extend)

**Interfaces:**
- Produces: `OnboardingState.goalsStepSeen?: boolean` (optional, so existing stored records stay valid); `markGoalsStepSeen(state: OnboardingState): OnboardingState`; `OnboardingGoalsStep` props `{ open: boolean; hasHoldings: boolean; onSubmit: (inputs: GoalInput[], assignAll: boolean) => void; onSkip: () => void }`, reusing `GoalForm`, with "Add another goal" and, only when exactly one goal was entered and `hasHoldings` is true, an "Assign all my holdings to this goal" checkbox.

- [ ] **Step 1: Write failing tests:** `markGoalsStepSeen` sets the flag and keeps the other fields; `loadOnboarding` of a record without the flag still loads; a stored `goalsStepSeen: true` round-trips.
- [ ] **Step 2: Run** `node --import tsx --test src/utils/onboardingState.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** the type, helper and the step. In `App.tsx`, `handlePickIntent` opens the step after the intent is resolved only when `goalsStepSeen` is falsy and no goals exist; both Submit and Skip call `markGoalsStepSeen` and persist. Skip leaves the user on the intent's target tab exactly as today. The step uses `useDialogA11y` and must not delay or block the sample, scratch, import or restore paths.
- [ ] **Step 4: Run** the test file and the full suite. Expected: PASS.
- [ ] **Step 5: Verify** in the running app: a fresh browser with the sample portfolio sees the step once after the intent picker; Skip lands where it did before this feature; adding one goal with "assign all" links every holding at 100%; reopening the intent picker from Help does not show the step again; layout works at 360px.
- [ ] **Step 6: Commit** `feat: optional goals step in onboarding`.

---

### Task 12: End-to-end verification

**Files:** none (fixes only if something fails).

- [ ] **Step 1: Run** `npm run lint`, `npm run build`, and the full test suite. Expected: all pass.
- [ ] **Step 2: Regression walk with no goals** in the running app: welcome, sample, scratch, import and restore paths; Overview, Rebalance, Radar, Tax and Simulator tabs; the demo at `/demo`. Expected: no visible change apart from the new Goals nav entry.
- [ ] **Step 3: Goal walk:** add three goals, split one holding 60/40, rebalance one goal, read the chart for the portfolio and each goal, export a backup, clear storage, restore it, and confirm goals and links return. Restore an old backup file and confirm no error.
- [ ] **Step 4: Failure walk:** with devtools, make `vestora.goals.v1` invalid JSON and reload (the app loads with no goals and the corrupt value is not overwritten until the user saves). Block storage writes and add a goal (a failure message appears).
- [ ] **Step 5: Report** results with evidence. If anything fails, fix it under the owning task's tests and re-run this task.

---

## Self-review notes

- **Spec coverage:** data and storage (Task 1); rules, time countdown and date-reached state (Tasks 3–4); additive rebalance and unassigned preset (Tasks 2, 5, 6); tracking (Task 4, 8); conflict notes (Tasks 6, 10); chart bases and fallbacks (Tasks 5, 10); onboarding order and sample with no demo goals (Task 11, none seeded); backups (Task 7); edge cases (Review Focus). XIRR is excluded.
- **Calls this plan makes that the spec left open** (flag at review): the "after rebalancing" mix is the goal's target mix; whole-portfolio projection horizon is the longest active goal's years left, capped at 30, else 5; legacy holdings without `meta` count as having reliable cost basis; conflicts mean "one goal sells from a shared holding in a bucket another sharing goal is underweight in"; goals are a new `goals` tab; backups carry goals as an optional field without a version bump.
