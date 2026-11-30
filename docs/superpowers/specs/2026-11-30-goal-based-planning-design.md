# Goal-based planning — design

**Date:** 2026-11-30
**Status:** Draft for owner review. The owner has decided the scope items in section 4; items marked *(assistant's call)* are proposals the owner has not confirmed.
**Builds on:** [Onboarding and usability](2026-11-28-onboarding-usability-design.md). That document's global constraints still apply (browser-local only, INR only, versioned storage, fixed-enum analytics, no new hardcoded colours or fonts, 360px layouts, accessibility).

## 1. Intent and why

Vestora tells people what their portfolio looks like and suggests rebalancing moves, but it has no idea what the money is *for*. A user saving for a house in 8 years and a user saving for retirement in 25 years get the same advice. The owner wants users to be able to say what they are saving for, how much, by when, and how much risk they accept. Rebalancing and tracking should then follow from that.

The goal is **simple, clear use**. Goals are optional. A user who skips them gets today's behaviour, unchanged.

## 2. Goals, non-goals, anti-goals

**Goals**
- Users can add zero or more goals. Each has a name, a target amount (INR), a horizon in years and a risk level (Low, Medium, High).
- Users can link holdings to goals. A holding can be split across several goals by percent.
- For each goal, show a target mix, how the current mix compares, and an On track / Close / Behind status.
- Rebalancing suggestions can be run per goal.
- A chart projects absolute return, as-is versus after rebalancing.

**Non-goals**
- **XIRR is not part of this build.** There is no transaction or price history, so XIRR would be an estimate built from one date and one amount per holding. It is deferred until past data exists. Nothing in this design should block adding it later.
- No historical performance chart. The existing Overview trend chart is synthetic (hardcoded monthly multipliers in `portfolioMetrics.ts`). This feature does not rely on it and does not fix it.
- No Monte Carlo or probability-of-success figures.
- No backend, accounts, trading or external AI service.
- No contribution (SIP) planning, and no tax optimisation per goal.

**Anti-goals** (failure even if it technically works)
- A user who skips goals sees any new friction or changed behaviour.
- Projected figures read as guarantees. Every projected number is labelled as an estimate from stated assumptions.
- The goal screens need explanation before they are usable. If a screen needs a tutorial, it is too complicated.

## 3. Current state (verified in the repository)

- A "goal" exists only as `DiversificationGoal = 'CONSERVATIVE' | 'BALANCED' | 'GROWTH'` in `src/utils/smartDiversification.ts`. `TARGET_MIX_BY_GOAL` maps each to bucket weights (equity, debt, gold, cash). `RebalanceTab` shows current mix against that target and suggests moves. The demo (`src/demo/splitEngine.ts`, `planLines.ts`) also uses it.
- Holdings are bucketed into equity, debt, gold and cash by `classifyHoldingBucket` (currently not exported). NPS counts as 50% equity and 50% debt.
- `src/utils/simulationEngine.ts` already holds baseline expected annual returns per asset class and projects net worth over years. It is the natural source of assumed returns.
- Holdings, workspaces (sample versus personal) and prepayments are stored under `vestora.workspace.v2`. Saved plans, scenarios and history have their own versioned keys. A portfolio fingerprint is used elsewhere to detect "the portfolio changed since this was saved".
- Onboarding has a skippable intent picker (`OnboardingIntentPicker`, `src/types/onboarding.ts`) with intents `track`, `fd`, `loan`, `stress`, and a setup checklist.
- Recharts is already a dependency.

## 4. What the owner decided

- Goals are **optional** and a user can have **several**.
- Each goal has a **target amount, time horizon and risk level**.
- Goals can be given at onboarding.
- If goals are given, rebalancing and tracking are goal-based. If not, they work as now.
- Holdings can be **split across goals**.
- Goal logic is **rules-based** (option A of the three considered).
- XIRR is **on hold**.
- A chart shows absolute return with a simulated after-rebalancing line.
- The whole thing must be simple to use, with a clear journey.

## 5. Approaches considered

**How goals drive rebalancing**
- **A. Rules-based plan — chosen by the owner.** Horizon and risk choose the target mix. Target amount gives the required annual return, compared with the expected return of the current mix and the after-rebalancing mix. Deterministic, explainable in one line, local to the browser, and builds on existing target-mix code.
- B. Monte Carlo probability of success. Rejected: needs volatility assumptions the user cannot judge, and a precise-looking percentage overstates what is known.
- C. Track only, with no rebalancing change. Rejected: does not deliver goal-based rebalancing.

**How holdings link to goals**
- 1. Whole holding to one goal. Simple, but a large fund cannot be shared.
- **2. Percent split per holding — chosen** *(assistant's call; the owner said "splits" and did not choose between options)*. Whole-holding assignment is the 100% case, so the UI can stay as simple as option 1.
- 3. Split the whole portfolio by percent with no link to holdings. Rejected: cannot produce per-goal rebalancing moves because it is unknown which holdings back which goal.

## 6. Design

### 6.1 Data

New types in `src/types/goals.ts`:

- `Goal`: `id`, `name`, `targetAmount` (INR, positive), `targetDate` (ISO date), `risk` (`'LOW' | 'MEDIUM' | 'HIGH'`), `createdAt`. *(Assistant's call.)* The user enters a horizon in years. The app stores it as a **target date** (today plus those years) so the horizon counts down as time passes. The UI shows "years left", derived from the target date. Editing the years resets the target date. The target amount is in today's rupees as typed. It is not inflation-adjusted, and the UI says so.
- `GoalAllocation`: a map from holding id to a list of `{ goalId, pct }`. For each holding the percents sum to at most 100. The remainder is "general portfolio" (unassigned).
- `GoalsState`: `{ version: 1; goals: Goal[]; allocations: GoalAllocation }`.

Storage: a new versioned key, `vestora.goals.v1`, kept **per workspace** (sample and personal never share goals), following the pattern of the existing scenario and plan stores. Malformed or unavailable storage must not crash the app and must not delete valid prior state. If a holding is deleted, its allocation entries are removed. If a goal is deleted, its allocations move to unassigned.

Goals are **inputs**. Derived numbers (status, projections) are always recomputed and never stored.

### 6.2 Rules engine (pure, tested, no UI)

New module `src/utils/goalPlanning.ts`. All functions are pure.

- **Goal value now:** sum over holdings of `currentValue × pct / 100`.
- **Time:** every function that depends on the horizon takes `today` as a parameter and derives years left from `targetDate`. The engine never reads the clock itself, so tests stay deterministic. A goal whose target date has passed is in a **"Goal date reached"** state: it shows funded percent against the target, with no required-return figure and no projection. It offers "Edit goal" to set a new date.
- **Target mix:** from `risk` and years left. Risk sets the starting mix and horizon pulls it towards debt and cash as the goal gets closer. Starting points reuse `TARGET_MIX_BY_GOAL` (Low = Conservative, Medium = Balanced, High = Growth). *(Assistant's call on the glide.)* As a starting proposal, the equity share is reduced as the horizon falls below about 5 years and a minimum equity is kept for horizons beyond 10 years. The exact breakpoints are left to the builder, and must be documented in code and tested. The same mix must not be a bigger risk for a 2-year goal than for a 15-year goal.
- **Required return:** the annual rate that grows the goal's current value to the target amount over the horizon. If the goal value is zero, show "Link holdings to start tracking" instead of a number. If the value already meets or exceeds the target, the status is On track with required return 0%.
- **Expected return of a mix:** weighted average of assumed annual returns per bucket, taken from the baseline rates in `simulationEngine.ts` (reuse, do not duplicate).
- **Status:** On track if expected return is at least the required return. Close if it is within a small tolerance below it (proposed: 1 percentage point). Behind otherwise. Status is shown for the current mix and for the after-rebalancing mix.
- **Rebalancing for a goal:** use the goal's holdings (their goal-weighted values) as the portfolio and the goal's target mix as the target. Reuse the existing allocation analysis and suggested-move machinery in `smartDiversification.ts` rather than writing a second engine. If that machinery is tied to the three-way `DiversificationGoal` type, generalise it to accept an explicit target mix. Existing behaviour, tests and the demo must not change for users with no goals.
- **Projection:** per goal and for the whole portfolio, grow the value year by year at the expected return of the current mix (as-is) and of the after-rebalancing mix. No contributions are modelled. Return a series of year, value, absolute return % (relative to invested amount for the portfolio, relative to goal value now for a goal).

Every projected figure carries a plain-language note: it is an estimate from assumed returns, not a promise.

### 6.3 Screens

**Onboarding.** One optional step with Skip. It asks for name, target amount, years and risk, with "Add another goal". If the user adds exactly one goal, offer "Assign all my holdings to this goal" as a one-tap default. It sits alongside the existing intent picker and must not make the intent picker or the sample/scratch/import paths harder to reach.

**Goals view** *(placement is the builder's call: a new tab or a section within Rebalance)*. One card per goal:

```
House down payment        ₹50L in 8 yrs        ● Close
Now ₹21.4L · needs 11.0%/yr
Today's mix ~9.2%/yr  →  after rebalancing ~10.8%/yr
[Rebalance for this goal]    [Edit goal]
```

Empty state: a short explanation and an "Add a goal" button. Goals can also be added, edited and deleted here, not only at onboarding.

**Linking holdings.** Each holding shows one "Goal" dropdown, defaulting to unassigned. A small "Split" link opens percent sliders (or inputs) that must not exceed 100% in total. Unassigned money counts as "general portfolio" and is still included in portfolio totals.

**Chart.** A Recharts line chart of projected absolute return over years: one line as-is, one after rebalancing, and a dashed line at the goal amount when viewing a single goal. A selector switches between the whole portfolio and each goal. With no goals it still works for the whole portfolio using a default horizon *(assistant's call: 5 years)*. Colours come from existing brand tokens, not hardcoded values. The chart is labelled as an estimate and lists its assumptions.

### 6.4 How goals fit with existing rebalancing and tracking *(assistant's calls)*

- **Additive, not a rework.** The existing whole-portfolio Rebalance view and its three-way preset stay as they are, with the same behaviour. Goals add a per-goal rebalance on top of it. Users with no goals, and the demo, see no difference. Reworking `RebalanceTab` is out of scope.
- **Unassigned money** has no goal, so it uses the existing whole-portfolio preset. It is not rebalanced by any goal.
- **"Tracking"** means, for each goal: value now, percent funded (value now ÷ target), required return, expected return of the current mix and of the after-rebalancing mix, years left, and the status. There is no history of past progress, because there is no past data.
- **Per-goal moves are advice for that goal.** They are shown at holding level for that goal's share of each holding. There is no netting across goals in this build. If a holding is split across goals and two goals suggest opposite moves on it, show a short note on both ("This holding also funds Retirement, which suggests the opposite move"). The user decides.

### 6.5 Onboarding order and the sample workspace *(assistant's calls)*

- The goals step comes **after** the user has chosen sample, scratch or import. It attaches to whichever workspace they entered. "Assign all my holdings to this goal" only appears when that workspace already has holdings.
- Users who start from scratch can add goals later from the Goals view and link holdings as they add them.
- The sample workspace ships with **no** demo goals, so users see the same sample as before. They can add goals to it like any other workspace.

### 6.6 Chart bases *(assistant's calls)*

- **Whole-portfolio view:** projected absolute return %, relative to total invested amount.
- **Single-goal view:** projected value in rupees against a dashed target line, which makes the target line directly comparable. A toggle switches to return % relative to the goal's value now, with the target line drawn as target ÷ value now − 1.
- **Unfunded goals** (value now is zero) show "Link holdings to start tracking" instead of a chart.
- If invested amount is unreliable because of unknown cost basis, the portfolio view falls back to showing projected value in rupees and says why.

### 6.7 Edge cases to handle

- Percent splits that exceed 100% for a holding (reject with a clear message).
- Goal with no linked holdings; goal whose value already exceeds the target; horizon of less than one year; a goal past its target date; zero or negative inputs.
- Holdings with a current value of zero or matured holdings.
- Deleting a holding or goal that is linked.
- Switching between sample and personal workspace (goals do not carry over).
- Restore from a Vestora backup: decide whether goals are included. Backups made before this feature must still restore.

## 7. Constraints

- Everything runs in the browser. No new runtime dependencies.
- Analytics events, if any, use fixed enums only. Goal names, amounts and holding names must never go into analytics, URLs or diagnostics.
- Follow the project's code rules: fonts only in `index.scss`/`index.css` as already arranged, Tailwind classes only, no inline styles without approval, no hardcoded colours, no `any`, no deep relative imports.
- Tests use `node:test`, `node:assert/strict` and `tsx`, as the rest of the repo does. The rules engine and storage get unit tests. There is no DOM test harness, so screens are verified by running the app.
- Do not commit, push, deploy or install dependencies without the owner's authorisation.

## 8. Left to the builder

- Exact glide-path breakpoints and the Close tolerance, within the principles above.
- Where the Goals view lives, and the exact onboarding placement.
- Whether the percent split uses sliders or number inputs.
- Whether backups include goals, provided older backups still restore.
- Exact wording of estimate notes.
- Delivery order and task breakdown. A suggested order: types and storage, rules engine, goals view, linking holdings, goal rebalancing, chart, onboarding step.

## 9. Open for the owner

- Confirm the percent-split choice (option 2).
- Confirm the proposed default chart horizon of 5 years when no goal exists.
- Review the assistant's calls in sections 6.1 and 6.4–6.6, especially that goal rebalancing is **added alongside** the existing Rebalance view rather than replacing it.
