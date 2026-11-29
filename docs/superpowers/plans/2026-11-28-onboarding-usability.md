# Vestora Onboarding and Usability Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver the owner's 18 selected onboarding and usability features in the exact approved order, without changing Vestora's browser-local privacy model.

**Architecture:** Extend existing screens using small shared import, onboarding, workspace, scenario, and mutation modules. Establish non-mutating import review first, isolate sample/personal state next, and centralize reversible mutations before adding reconciliation and plan recording. Deliver four sequential batches; each task produces independently testable customer behavior.

**Tech Stack:** Existing React 19, TypeScript, Vite, Tailwind 4, XLSX, jsPDF, `node:test`, `node:assert/strict`, and `tsx`; no new dependencies required.

**Spec:** [Feature specification](../specs/2026-11-28-onboarding-usability-design.md). Read both documents before execution.

**Status:** Proposed for owner review. No product implementation authorized yet. Feature order is approved; these interfaces and scope defaults are proposed.

## Global Constraints

- Deliver features in the exact approved order; shared prerequisites belong to the first feature that needs them.
- No backend, login, cloud portfolio storage, external AI service, or financial trading integration.
- INR only; preserve existing legacy INR migration and existing recognized backup formats.
- Portfolio data, filenames, account identifiers, scenario names, search terms, and financial amounts must not be added to analytics, URLs, or externally shared diagnostics. New product events use fixed action/result enums only. Public scheme search is an explicitly initiated lookup, never a portfolio upload.
- Reuse the current React, TypeScript, Tailwind, XLSX, PDF, and Node-test stack. No new runtime or testing dependencies are required by this plan.
- Preserve Figtree, existing brand tokens, ink primary actions, and green status meaning. No new hardcoded colors, fonts, or inline styles for these features.
- Accessible labels, keyboard operation, modal focus trapping/restoration, reduced-motion support, and usable layouts at 360px and desktop widths are required.
- Version and validate new browser-storage records. Malformed or unavailable storage must not crash the app or silently destroy valid prior state.
- Every destructive write requires preview/confirmation. Sample and personal data must never be silently mixed.
- No claim that simulations place trades, ensure returns, or provide definitive tax advice.
- No commit, push, deployment, or dependency installation without the corresponding owner authorization.

Additional execution constraints:

- The approved original-feature sequence is **1, 2, 3, 4, 5, 6, 7, 19, 20, 17, 18, 15, 9, 10, 12, 13, 11, 16**.
- Original features 8 and 14 are excluded. Do not add custom column mapping or a separate backup-reminder product.
- Do not invoke an external design-generation service with project/customer details as part of this plan. Local text/UI design can use the existing design system.
- Work on a feature branch/worktree at execution time, not directly on `main`. Do not create it for this documentation-only task.
- If the owner chooses team orchestration, confirm each agent's model before starting it, use the configured named roster, and log outcomes in `/Users/pdesai/.claude/orchestrator/tasks.md`.
- Before any authorized commit, check repository-local identity: personal path requires `prateekdesai1990@gmail.com`; never modify global git configuration. Commit messages end with `Co-Authored-By: Claude Code <noreply@anthropic.com>`.

## Review Focus

1. **Existing wealth during onboarding:** canceled import, rejected restore, expired handoff, or sample switching must preserve the personal ledger. Tests belong to Tasks 1, 4, and 5.
2. **Storage corruption/quota/private mode:** old or malformed records must not crash, overwrite recoverable data, or imply drafts/history were saved. Tests belong to Tasks 3, 5, 12, and 16.
3. **Parallel/stale interactions:** an old file-read/search response, changed source holding, or repeated confirmation must not overwrite newer choices or apply twice. Tests belong to Tasks 1, 6, 9, 15, and 18.
4. **Financial/date interpretation:** missing/inferred units, unknown purchase dates, leap days, timezones, and partial reinvestment must not become false reported facts or lost capital. Tests belong to Tasks 9, 10, 17, and 18.
5. **Alternate mutation entry points:** chat, NAV refresh, resets, restore, and demo adapters must not bypass workspace isolation, review, or history. Tests belong to Tasks 5, 6, and 12; browser verification exercises each adapter.

---

## Delivery map and tracking

| Task | Original feature | Batch | State |
|---|---:|---|---|
| 1 | 1 | A: entry/activation | Not started |
| 2 | 2 | A | Not started |
| 3 | 3 | A | Not started |
| 4 | 4 | A | Not started |
| 5 | 5 | A | Not started |
| 6 | 6 | A | Not started |
| 7 | 7 | A | Not started |
| 8 | 19 | B: usage/understanding | Not started |
| 9 | 20 | B | Not started |
| 10 | 17 | B | Not started |
| 11 | 18 | B | Not started |
| 12 | 15 | C: recovery/data entry | Not started |
| 13 | 9 | C | Not started |
| 14 | 10 | C | Not started |
| 15 | 12 | C | Not started |
| 16 | 13 | C | Not started |
| 17 | 11 | C | Not started |
| 18 | 16 | D: financial plans | Not started |

Update a state only after actual implementation and verification. Stop for review after each task; the batch boundaries are broader integration checkpoints, not permission to skip task review.

## File responsibilities and conventions

**Existing entry/adapters:** `src/App.tsx`, `src/components/WelcomeScreen.tsx`, `Navbar.tsx`, `OverviewTab.tsx`, `AddHoldingModal.tsx`, `ValidatePortfolioModal.tsx`, `UploadStatementModal.tsx`, `PortfolioChatDrawer.tsx`, `RebalanceTab.tsx`, `ReinvestModal.tsx`, `MaturityRadarTab.tsx`, `MacroSimulatorTab.tsx`, `TaxAndInsightsTab.tsx`; demo adapters in `src/demo/DemoApp.tsx`, `src/demo/components/Editor.tsx`, `HoldingForm.tsx`, and `PersonalBanner.tsx`.

**Pure domain modules:** `src/utils/portfolioImport.ts`, `holdingValidation.ts`, `onboardingState.ts`, `portfolioHandoff.ts`, `portfolioWorkspace.ts`, `firstInsight.ts`, `ledgerViews.ts`, `portfolioScenarios.ts`, `calendarExport.ts`, `portfolioHealth.ts`, `glossary.ts`, `portfolioHistory.ts`, `portfolioCommands.ts`, `importReconciliation.ts`, `importReview.ts`, `fundSearch.ts`, `portfolioDrafts.ts`, `holdingFormSchema.ts`, `portfolioPlans.ts`.

**Focused new screens:** `src/components/OnboardingIntentPicker.tsx`, `SetupChecklist.tsx`, `PortfolioHandoffModal.tsx`, `WorkspaceSwitcher.tsx`, `ImportAssistant.tsx`, `FirstInsightCard.tsx`, `LedgerToolbar.tsx`, `QuickValuationEditor.tsx`, `SavedScenarioPanel.tsx`, `MaturityReminderModal.tsx`, `PortfolioHealthPanel.tsx`, `HelpPopover.tsx`, `PortfolioHistoryModal.tsx`, `ImportReconciliationPanel.tsx`, `ImportPreviewTable.tsx`, `FundSchemeCombobox.tsx`, `DraftRecoveryBanner.tsx`, `HoldingFields.tsx`, and `PortfolioPlansPanel.tsx`.

**Shared types:** `src/types/onboarding.ts`, `portfolioWorkspace.ts`, `portfolioImport.ts`, `portfolioScenario.ts`, `rebalance.ts`, `portfolioPlan.ts`; optional metadata extends `src/types/wealth.ts` in Task 10.

**Tests:** pure helper test files under `src/utils/`; extend current `src/demo/*.test.ts` and `src/components/portfolioChatDrawer.test.ts` where relevant. Test fixtures below refer to `src/utils/testFixtures.ts`, established in Task 1 with typed `holding(overrides?: Partial<Holding>): Holding`, `portfolio(overrides?: Partial<PortfolioState>): PortfolioState`, `memoryStorage(): StorageAdapter`, `csvFile(rows: Holding[]): File`, and fixed date helpers. `PortfolioState` itself is introduced in Task 1; workspace isolation arrives only in Task 5.

New helpers that use storage consume `StorageAdapter = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>`. Persistent writes return `StorageResult = { ok: true } | { ok: false; reason: 'unavailable' | 'quota' | 'invalid' }`, defined in `src/utils/storageAdapter.ts` in Task 1. No success UI may ignore a failed result.

## Verification protocol for every task

Use the existing local test runner; do not add `npm test` or a DOM dependency just for this roadmap.

```bash
# Targeted RED/GREEN command: substitute the owning task's test file(s).
node --import tsx --test src/utils/portfolioImport.test.ts

# Full regression gate after each task.
node --import tsx --test src/demo/*.test.ts src/utils/*.test.ts src/components/*.test.ts
npm run lint
npm run build
```

Expected: targeted tests fail before implementation for the new behavior, then pass; full suite has no failures; lint/build exit 0. Record any pre-existing failure separately and do not call the gate green when it is not.

Browser checks run through the project's local app, not production. At execution time use the `run` skill and any applicable verification/accessibility guidance. Reuse `useDialogA11y` for new dialogs; do not assume pure-domain tests prove component behavior.

**Completion step used in every task:** review the diff, update this planner with test/browser outcomes, and, **only if separately authorized**, create a focused commit. Otherwise leave the verified change uncommitted and report it. No commits are authorized by writing this plan.

---

## Batch A — Entry and activation

### Task 1 / Feature 1: Welcome import and restore

**Files:** Create `src/types/portfolioWorkspace.ts` (only `PortfolioState` initially), `src/types/portfolioImport.ts`, `src/utils/storageAdapter.ts`, `src/utils/holdingValidation.ts`, `src/utils/portfolioImport.ts`, `src/utils/testFixtures.ts`, `src/utils/portfolioImport.test.ts`. Modify `WelcomeScreen.tsx`, `src/App.tsx`, `ValidatePortfolioModal.tsx`, and `src/utils/backupRestore.ts`.

**Interfaces:**
- `PortfolioState = { profileId: string; holdings: Holding[]; prepayments: DebtPrepaymentRecord[] }`.
- Import request/preview/intent/strategy types exactly as the specification's shared-contract section.
- `parsePortfolioFile(file: File, intent: ImportIntent): Promise<ImportPreview>` delegates to current spreadsheet/text/JSON parsers; validates and never saves.
- `applyImport(current: PortfolioState, preview: ImportPreview, strategy: ImportStrategy): PortfolioState` returns a new state. Replace resets incompatible prepayments for ordinary holdings imports; a complete JSON restore uses validated imported prepayments. Append retains existing prepayments and does not append backup prepayments.
- `validateHolding(h: unknown): { valid: boolean; errors: string[] }`; reject duplicate IDs when committing. New imports assign collision-free IDs when required without changing account references.
- `buildExport(profileId: string, holdings: Holding[], extras?: { prepayments?: DebtPrepaymentRecord[] }): PortfolioExport` and `parsePortfolioExport` gain optional prepayments, version-2 JSON export, backward-compatible version-1 import. Unknown future versions return an actionable error. Do not change CSV/XLSX to claim complete workspace backup.

- [ ] **Step 1 — RED tests:** Add workbook/text/JSON fixtures and assertions for parse-versus-commit, rejected future JSON versions, invalid amounts/categories/dates, and late file-read response cancellation. Core assertions:
  ```ts
  const current = portfolio();
  const before = structuredClone(current);
  const preview = await parsePortfolioFile(csvFile([holding({ id: 'incoming' })]), 'holdings');
  assert.deepEqual(current, before);
  assert.equal(preview.holdings.length, 1);
  assert.equal(applyImport(current, preview, 'replace').holdings.length, 1);
  assert.deepEqual(current, before);
  assert.equal(validateHolding({ ...holding(), currentValue: Infinity }).valid, false);
  ```
  Also assert version-2 prepayments restore exactly, version-1 without prepayments still restores, and no read calls storage writes.
- [ ] **Step 2 — Run RED:** `node --import tsx --test src/utils/portfolioImport.test.ts`; expect missing helpers/new assertions to fail.
- [ ] **Step 3 — Implement:** Add shared parsing/validation and request-token cancellation. Add welcome import/restore actions and reuse the existing validation dialog as a temporary preview adapter. Keep welcome mounted behind the dialog and lazy-load spreadsheet work; commit only on explicit Apply. Fix restore to use preview rather than direct replacement. Update JSON exporters in App to pass prepayments.
- [ ] **Step 4 — GREEN and browser:** Run targeted/full gates. Test fresh welcome import/apply/cancel, invalid JSON, existing data replacement cancellation, and two quick file selections; the newest preview wins. No portfolio is saved when the fresh welcome import is canceled.
- [ ] **Step 5 — Review/checkpoint:** Follow completion protocol; review migration and destructive-write behavior.

### Task 2 / Feature 2: Task-based onboarding

**Files:** Create `src/types/onboarding.ts`, `src/utils/onboardingState.ts`, `src/utils/onboardingState.test.ts`, `src/components/OnboardingIntentPicker.tsx`. Modify `src/App.tsx`, `WelcomeScreen.tsx`, `Navbar.tsx`, and `OnboardingTour.tsx` only where entry wiring/copy changes.

**Interfaces:** `OnboardingIntent = 'track' | 'fd' | 'loan' | 'stress'`; `WelcomeAction = 'sample' | 'scratch' | 'import' | 'restore'`. `intentTarget(intent: OnboardingIntent | null): AppTab` maps track/null → overview, fd → radar, loan → rebalance, stress → simulator. `OnboardingState = { version: 1; intent: OnboardingIntent | null; dismissed: boolean; milestones: Partial<Record<'holdings' | 'review' | 'insight' | 'backup', { completedAt: string; portfolioFingerprint: string }>> }`; storage key `vestora.onboarding.v1`. `loadOnboarding(storage): OnboardingState` and `saveOnboarding(storage, state): StorageResult` are validated and safe.

- [ ] **Step 1 — RED tests:** Assert all intent routes, null Skip, invalid persisted intent → safe default, and empty personal state yields add/import guidance rather than numerical claims.
  ```ts
  assert.equal(intentTarget('fd'), 'radar');
  assert.equal(intentTarget('loan'), 'rebalance');
  assert.equal(intentTarget('stress'), 'simulator');
  assert.equal(intentTarget(null), 'overview');
  ```
- [ ] **Step 2 — Run RED:** `node --import tsx --test src/utils/onboardingState.test.ts`.
- [ ] **Step 3 — Implement:** Wire a skippable picker after each successful welcome path. For empty portfolios, record the intent but show setup CTA on Overview until useful inputs exist. Remove automatic spotlight opening; keep explicit Tour/Help available. Returning saved sessions do not reopen the picker unless requested.
- [ ] **Step 4 — GREEN and browser:** Targeted/full gates; every intent, Skip, reload, keyboard selection, change intent, and empty FD/loan/stress flows.
- [ ] **Step 5 — Review/checkpoint:** Follow completion protocol; do not add a risk questionnaire or loan defaults described as customer data.

### Task 3 / Feature 3: Persistent setup checklist

**Files:** Extend `onboardingState.ts` and its tests; create `src/components/SetupChecklist.tsx`. Modify `src/App.tsx`, `OverviewTab.tsx`, `Navbar.tsx`, and `src/demo/exports.ts` only if export-completion signaling needs shared behavior.

**Interfaces:** `portfolioFingerprint(state: PortfolioState): string` canonicalizes financial holdings/prepayments by ID and stable fields. It detects changes; it is not a security hash and is never sent externally. `completeMilestone(state: OnboardingState, id: 'review' | 'insight' | 'backup', fingerprint: string, completedAt: string): OnboardingState`; `checklistStatus(state, portfolio: PortfolioState, mode: 'demo' | 'personal'): Record<'holdings' | 'review' | 'insight' | 'backup', boolean>`. Nonempty personal holdings derive the first milestone; other steps must match the current fingerprint.

- [ ] **Step 1 — RED tests:** Reload preserves progress; changed fingerprint invalidates data-dependent review/insight/backup; sample actions do not complete personal milestones; dismissed checklist retains state. Assert failing/quota storage produces `{ ok: false, ... }` without crashing.
  ```ts
  const state = completeMilestone(initial, 'review', portfolioFingerprint(personal), '2026-11-28T12:00:00Z');
  assert.equal(checklistStatus(state, personal, 'personal').review, true);
  assert.equal(checklistStatus(state, personal, 'demo').review, false);
  assert.equal(checklistStatus(state, changedPersonal, 'personal').review, false);
  ```
- [ ] **Step 2 — Run RED:** `node --import tsx --test src/utils/onboardingState.test.ts`.
- [ ] **Step 3 — Implement:** Checklist CTA opens the actual add/import/review/tool/export flow. Review requires explicit acknowledgement; backup records only successful browser handoff of JSON/CSV/XLSX, not PDF. Import preview may offer explicit review acknowledgement; do not equate file parsing with completed review. Insight CTA navigates to an existing insight section until Task 7. Add dismiss/reopen behavior.
- [ ] **Step 4 — GREEN and browser:** Targeted/full gates; complete two steps, reload, reopen after dismissal, failed export, sample visit, and portfolio replacement. Use truthful download wording.
- [ ] **Step 5 — Review/checkpoint:** Follow completion protocol; check that checklist side effects cannot mutate holdings.

### Task 4 / Feature 4: Demo-to-app handoff

**Files:** Create `src/utils/portfolioHandoff.ts`, `src/utils/portfolioHandoff.test.ts`, `src/components/PortfolioHandoffModal.tsx`. Modify `src/demo/DemoApp.tsx`, `src/demo/components/PersonalBanner.tsx`, and `src/App.tsx`.

**Interfaces:** `HandoffRecord = { version: 1; id: string; createdAt: string; expiresAt: string; holdings: Holding[] }`. `stageHandoff(storage: StorageAdapter, holdings: Holding[], now: Date): StorageResult`; `readHandoff(storage, now): HandoffRecord | null`; `discardHandoff(storage): StorageResult`; key `vestora.handoff.v1`, 30-minute TTL. IDs use `crypto.randomUUID()` with injectable ID factory for pure tests. The commit adapter uses Task 1 `applyImport`; it checks latest staged ID before writing and marks the handoff consumed only after successful apply.

- [ ] **Step 1 — RED tests:** Validate expiry boundary, invalid dates/holdings, exactly-once consumption, cancellation retaining the ledger, and unavailable session storage fallback.
  ```ts
  assert.equal(stageHandoff(storage, [holding()], new Date('2026-11-28T12:00:00Z')).ok, true);
  assert.ok(readHandoff(storage, new Date('2026-11-28T12:29:59Z')));
  assert.equal(readHandoff(storage, new Date('2026-11-28T12:30:00Z')), null);
  ```
- [ ] **Step 2 — Run RED:** `node --import tsx --test src/utils/portfolioHandoff.test.ts`.
- [ ] **Step 3 — Implement:** Only personal demo edits can stage; navigate same-origin to the app with a fixed marker, no financial query/hash payload. App processes handoff before ordinary welcome, previews incoming/existing data, and confirms Add/Replace/Cancel. Add warns duplicates are not yet resolved. Preserve staged data on refresh; explicit Cancel discards it. A failed storage write stays in demo with file-export fallback.
- [ ] **Step 4 — GREEN and browser:** Targeted/full gates; demo personal → existing app portfolio → Cancel; then Add/Replace; refresh at confirmation; double-click Apply; expired handoff. Inspect URL/network for absence of holdings.
- [ ] **Step 5 — Review/checkpoint:** Follow completion protocol; do not weaken the demo's read-only saved-portfolio guarantee.

### Task 5 / Feature 5: Protected sample workspace

**Files:** Extend `src/types/portfolioWorkspace.ts`; create `src/utils/portfolioWorkspace.ts`, `src/utils/portfolioWorkspace.test.ts`, `src/components/WorkspaceSwitcher.tsx`. Modify `src/utils/portfolioStorage.ts`, its tests, `src/App.tsx`, `Navbar.tsx`, `OverviewTab.tsx`, and demo saved-portfolio lookup. Adapt every mutation callback passed to chat/import/rebalance/reinvest/NAV.

**Interfaces:** `WorkspaceKind = 'sample' | 'personal'`; `WorkspaceState = { version: 2; active: WorkspaceKind; personal: PortfolioState | null; sample: PortfolioState | null }`. `loadWorkspace(storage): WorkspaceState | null`, `saveWorkspace(storage, state): StorageResult`, `switchWorkspace(state, target): WorkspaceState`, `updateActivePortfolio(state, update: (p: PortfolioState) => PortfolioState): WorkspaceState`. Lazily initialize missing sample slot from `sampleHoldingsFor`; never initialize personal from sample. `loadPersistedPortfolio()` compatibility facade returns the active slot with its matching mode; add `loadPersonalPortfolio()` for demo's saved path. New key `vestora.workspace.v2`; v1 migration retains original data until valid v2 write succeeds.

- [ ] **Step 1 — RED tests:** Migrate legacy personal/sample/removed-profile records; invalid v2 and valid v1 do not lose v1; quota failure preserves prior serialized data. Core isolation assertions:
  ```ts
  const before = structuredClone(workspace.personal);
  const sampleWorkspace = switchWorkspace(workspace, 'sample');
  const edited = updateActivePortfolio(sampleWorkspace, p => ({ ...p, holdings: [] }));
  assert.deepEqual(edited.personal, before);
  assert.deepEqual(switchWorkspace(edited, 'personal').personal, before);
  ```
  Add adapter contract tests for chat clear/reset, import, NAV, and rebalance using the active slot.
- [ ] **Step 2 — Run RED:** `node --import tsx --test src/utils/portfolioWorkspace.test.ts src/utils/portfolioStorage.test.ts`.
- [ ] **Step 3 — Implement:** App owns workspace state instead of independently flipping mode on every edit. Preserve personal data/preferences on sample switches. Add/import in sample explicitly chooses sample edit or personal switch; never retain sample rows while changing mode. Handoff always targets personal confirmation, not whichever slot is visible. Keep demo writes staged only.
- [ ] **Step 4 — GREEN and browser:** Full gates; personal → sample → edit/reset/import via chat → personal; holdings and prepayments match original exactly. Test first visit and legacy restore. Confirm missing/corrupt storage never writes a blank portfolio automatically.
- [ ] **Step 5 — Review/checkpoint:** Follow completion protocol; inspect all App mutation callbacks, not only the new switcher.

### Task 6 / Feature 6: Unified import assistant

**Files:** Create `src/components/ImportAssistant.tsx`; extend `portfolioImport.ts` and tests. Modify App, Navbar, WelcomeScreen, OverviewTab, ValidatePortfolioModal, UploadStatementModal, PortfolioChatDrawer, `src/utils/localChatEngine.ts`, demo Editor and DemoApp, and their relevant tests.

**Interfaces:** `ImportAssistant` consumes `request: ImportRequest | null`, `current: PortfolioState`, `onCancel(): void`, `onApply(preview: ImportPreview, strategy: ImportStrategy): void`, and `onOpenManualBatch(): void`. Source adapters control the commit destination. `parsePortfolioFile` remains the single file parser. For chat file drop, add `onRequestImport?: (file: File) => void` to the drawer; route it into the assistant rather than embedding a second mutation preview. Retain legacy parsing functions as tested delegates where external callers still use them; do not delete an API without updating references.

- [ ] **Step 1 — RED tests:** Equivalent workbook/text/JSON gives identical holdings from welcome/toolbar/demo/chat adapters; unsupported PDF returns format guidance; stale file read cannot replace selected worksheet. Assert cancel/error never invokes `onApply` in browser verification.
  ```ts
  const fromWelcome = await parsePortfolioFile(file, 'holdings');
  const fromChat = await parsePortfolioFile(file, 'holdings');
  assert.deepEqual(fromChat, fromWelcome);
  ```
- [ ] **Step 2 — Run RED:** `node --import tsx --test src/utils/portfolioImport.test.ts src/demo/personalPortfolio.test.ts src/components/portfolioChatDrawer.test.ts`.
- [ ] **Step 3 — Implement:** Extract shared Choose/Review/Apply shell while preserving templates, sheet selection, skipped rows, manual batch link, restore mode, and scoped confirmation. Replace direct restore/upload commits with adapters. Add truthful provider instructions and unsupported-PDF guidance. Demo adapter updates memory only. Add wrapper tests consistent with the repository's current harness; no claim of DOM coverage if tests inspect only pure contracts/source.
- [ ] **Step 4 — GREEN and browser:** Full gates; apply/cancel/retry from all five entry points, JSON restore, worksheet change, chat file drop, and sample scope. Ordinary chat add/edit/navigation still works.
- [ ] **Step 5 — Review/checkpoint:** Follow completion protocol; remove duplicate import UI only after every call site is migrated.

### Task 7 / Feature 7: Guided first insight

**Files:** Create `src/utils/firstInsight.ts`, `src/utils/firstInsight.test.ts`, `src/components/FirstInsightCard.tsx`. Modify OverviewTab, App, and onboarding milestone wiring; reuse maturity/concentration helpers.

**Interfaces:** `FirstInsight = { id: string; kind: 'matured' | 'maturing' | 'concentration' | 'missing-detail' | 'summary'; holdingId?: string; target: AppTab; title: string; description: string }`. `selectFirstInsight(holdings: Holding[], today: string): FirstInsight | null` follows specification priority. Tie-break by earliest maturity then ID. `null` means show setup guidance, not a zero-value insight. Dismissal stores fingerprint in onboarding state as an optional field, separate from actual viewed milestone.

- [ ] **Step 1 — RED tests:** Matured beats concentration; 30 days included, 31 excluded; missing target cannot be linked; empty is null; neutral summary is allowed without tax-saving claims.
  ```ts
  assert.equal(selectFirstInsight([matured, concentrated], '2026-11-28')?.kind, 'matured');
  assert.equal(selectFirstInsight([], '2026-11-28'), null);
  ```
- [ ] **Step 2 — Run RED:** `node --import tsx --test src/utils/firstInsight.test.ts`.
- [ ] **Step 3 — Implement:** Mount after personal review, select only one insight, route to target/holding, and record seen only when shown. Keep existing multi-insight sections available; avoid repeated modal interruption. Portfolio changes invalidate dismissal/seen fingerprint.
- [ ] **Step 4 — GREEN and browser:** Full gates; mature FD import, healthy portfolio, missing date, dismissal/reload, empty portfolio, sample mode. Confirm factual wording and correct navigation.
- [ ] **Step 5 — Review/checkpoint:** Follow completion protocol; conduct Batch A integration review of every first-run path.

## Batch B — Everyday usage and understanding

### Task 8 / Feature 19: Ledger sorting, saved views, quick valuation edits

**Files:** Create `src/utils/ledgerViews.ts`, `src/utils/ledgerViews.test.ts`, `src/components/LedgerToolbar.tsx`, `src/components/QuickValuationEditor.tsx`. Modify OverviewTab and App update adapter; reuse holding validation.

**Interfaces:** `LedgerSort = { key: 'name' | 'value' | 'maturity' | 'gain'; direction: 'asc' | 'desc' }`; `LedgerView = { id: string; name: string; workspace: WorkspaceKind; query: string; category: string; sort: LedgerSort }`. `sortHoldings(holdings: Holding[], sort: LedgerSort): Holding[]` returns a copy; unknown maturity always last. `withCurrentValue(holding: Holding, value: number): Holding` validates/recomputes gains, preserving other fields. Load/save views under `vestora.ledgerViews.v1` using validated records and `StorageResult`; view name max 80 characters.

- [ ] **Step 1 — RED tests:** Both sort directions, missing dates last, deterministic ties, original order unchanged, views isolated, zero valid, negative/NaN/Infinity rejected.
  ```ts
  assert.equal(withCurrentValue(holding({ investedAmount: 100 }), 0).unrealizedGain, -100);
  assert.throws(() => withCurrentValue(holding(), Infinity));
  assert.equal(sortHoldings([noDate, dated], { key: 'maturity', direction: 'desc' })[1].id, noDate.id);
  ```
- [ ] **Step 2 — Run RED:** `node --import tsx --test src/utils/ledgerViews.test.ts`.
- [ ] **Step 3 — Implement:** Extend existing filters/search instead of duplicating them. Add Save/Rename/Delete view, accessible sort controls, and current-value-only inline Save/Cancel. Warn before filter/view changes drop an unsaved edit. Saved views never save holdings or edit drafts.
- [ ] **Step 4 — GREEN and browser:** Full gates; 50-holding fixture, mobile table usability, saved-view reload, keyboard editing, cancel, zero valuation, and sample/personal switch.
- [ ] **Step 5 — Review/checkpoint:** Follow completion protocol; verify calculations and no invisible array reordering.

### Task 9 / Feature 20: Saved scenarios and calendar reminders

**Files:** Create `src/types/rebalance.ts`, `src/types/portfolioScenario.ts`, `src/utils/portfolioScenarios.ts`, `src/utils/portfolioScenarios.test.ts`, `src/utils/calendarExport.ts`, `src/utils/calendarExport.test.ts`, `src/components/SavedScenarioPanel.tsx`, `src/components/MaturityReminderModal.tsx`. Modify RebalanceTab, MacroSimulatorTab, MaturityRadarTab, and App.

**Interfaces:** Move `RebalanceDestination` unchanged to the domain type file; re-export from RebalanceTab temporarily if required. `SavedScenario` union from spec; `validateScenario(s: unknown): SavedScenario | null`; `scenarioStatus(s: SavedScenario, p: PortfolioState): 'current' | 'changed' | 'missing-source' | 'overdrawn'`; load/save scenario lists under `vestora.scenarios.v1`. `buildMaturityCalendar(holdings: Holding[], offsets: number[], today: string): string` emits valid CRLF `.ics` with `VALUE=DATE` DTSTART, one event per future/current maturity, stable UIDs, privacy-safe generic summary, escaped/folded lines, and relative DISPLAY alarms. Offsets unique integers 0–365, default `[30, 7, 1]`. Downloads are explicit user actions.

- [ ] **Step 1 — RED tests:** Scenario reload, changed fingerprint, missing source, overdrawn allocations, no ledger mutation, scoped lists; calendar leap day/invalid date, stable UID, timezone independence, CRLF/folding, and no account/amount leakage.
  ```ts
  assert.equal(scenarioStatus(rebalanceScenario, withoutSource), 'missing-source');
  const ics = buildMaturityCalendar([holding({ maturityDate: '2028-02-29', accountNumberMask: 'SECRET' })], [30, 7, 1], '2028-02-01');
  assert.ok(ics.includes('DTSTART;VALUE=DATE:20280229'));
  assert.ok(!ics.includes('SECRET'));
  assert.equal((ics.match(/BEGIN:VALARM/g) ?? []).length, 3);
  ```
- [ ] **Step 2 — Run RED:** `node --import tsx --test src/utils/portfolioScenarios.test.ts src/utils/calendarExport.test.ts`.
- [ ] **Step 3 — Implement:** Two independent substeps: save/reopen scenario inputs; then add calendar export using existing radar holdings. Reopening recomputes results and blocks invalid source application; no transaction lifecycle yet. Explain cloud-calendar disclosure and that the calendar provider, not Vestora, delivers reminders.
- [ ] **Step 4 — GREEN and browser:** Full gates; save/rename/reopen both kinds, mutate source then reopen, download/select reminders, inspect ICS. Validate import in an available calendar viewer without publishing personal data; otherwise report that external calendar import was not tested.
- [ ] **Step 5 — Review/checkpoint:** Follow completion protocol; confirm no background notification promise or cloud-calendar API.

### Task 10 / Feature 17: Data-health and value provenance

**Files:** Extend `src/types/wealth.ts`; create `src/utils/portfolioHealth.ts`, `src/utils/portfolioHealth.test.ts`, `src/components/PortfolioHealthPanel.tsx`. Modify navRefresh, statementImport, backupRestore, portfolioStorage, holding validation, AddHoldingModal, demo holdingDraft, OverviewTab, FirstInsightCard selection, and full-app/demo exports.

**Interfaces:** `Holding.meta` uses the exact optional metadata values in the spec. `HealthIssue = { id: string; holdingId: string; field: 'purchaseDate' | 'maturityDate' | 'units' | 'schemeCode' | 'costBasis' | 'valuation'; severity: 'warning' | 'info'; code: string }`. `checkPortfolioHealth(holdings: Holding[], today: string): HealthIssue[]` is non-mutating; stale NAV means >7 calendar days. `valuationLabel(holding: Holding, today: string): string` distinguishes unknown/manual/import/NAV/simulation. Add optional metadata columns to CSV/XLSX and parse them; JSON retains metadata. Backwards compatibility remains for files without metadata.

- [ ] **Step 1 — RED tests:** Legacy unknown, 7 days current/8 stale, publication date different from refresh time, inferred units, estimated import defaults, no mutation, full export/import metadata roundtrip. Mock fetch for NAV tests; never use live networks in unit tests.
  ```ts
  assert.equal(checkPortfolioHealth([navAsOf('2026-11-21')], '2026-11-28').some(i => i.code === 'stale-nav'), false);
  assert.equal(checkPortfolioHealth([navAsOf('2026-11-20')], '2026-11-28').some(i => i.code === 'stale-nav'), true);
  assert.ok(checkPortfolioHealth([holding({ meta: undefined })], '2026-11-28').some(i => i.code === 'unknown-valuation-date'));
  ```
- [ ] **Step 2 — Run RED:** `node --import tsx --test src/utils/portfolioHealth.test.ts src/demo/roundTrip.test.ts`.
- [ ] **Step 3 — Implement:** Store quote publication date/refresh time and reported/inferred units separately; preserve prior metadata on failures. Mark parser fallbacks rather than treat fabricated today/cost as reported. Add actionable health panel/freshness labels and extend first-insight missing-detail selection. Do not change financial/tax algorithms in this task.
- [ ] **Step 4 — GREEN and browser:** Full gates; legacy file, missing units, stale NAV, offline failed refresh, edit correction, JSON/XLSX/CSV roundtrip. Check that a new inline valuation edit marks manual source and its update timestamp, without inventing an as-of date.
- [ ] **Step 5 — Review/checkpoint:** Follow completion protocol; carefully audit existing defaulting logic and truthful labels.

### Task 11 / Feature 18: Contextual glossary and assumptions

**Files:** Create `src/utils/glossary.ts`, `src/utils/glossary.test.ts`, `src/components/HelpPopover.tsx`. Modify relevant labels in AddHoldingModal, OverviewTab, NavRefreshModal, TaxAndInsightsTab, MacroSimulatorTab, RebalanceTab, and demo HoldingForm/FactorPanel.

**Interfaces:** `GlossaryTerm = 'nav' | 'units' | 'invested-value' | 'current-value' | 'maturity' | 'tax-tag' | 'risk-score' | 'nominal-value' | 'real-value' | 'assumed-return'`; `GlossaryEntry = { title: string; definition: string; example?: string; limitation: string }`; `GLOSSARY: Record<GlossaryTerm, GlossaryEntry>`. `HelpPopover` consumes `term: GlossaryTerm`, uses labeled button/dialog semantics, and restores trigger focus.

- [ ] **Step 1 — RED tests:** All ten terms have definitions and limitations; risk/return entries deny suitability/guarantee; tax-tag entry names financial-year/regime assumptions and distinguishes balances from contributions. Add exact assertions for these required concepts, not a vague nonempty-copy test only.
  ```ts
  assert.match(GLOSSARY['risk-score'].limitation, /not.*suitability/i);
  assert.match(GLOSSARY['tax-tag'].limitation, /financial year/i);
  assert.match(GLOSSARY['tax-tag'].limitation, /regime/i);
  ```
- [ ] **Step 2 — Run RED:** `node --import tsx --test src/utils/glossary.test.ts`.
- [ ] **Step 3 — Implement:** Centralize entries and reuse help UI across both surfaces. Align surrounding definitive-sounding copy with illustrative limitations without changing tax formulas. No network lookup or AI-generated per-user advice.
- [ ] **Step 4 — GREEN and browser:** Full gates; keyboard-only/touch help, Escape/focus restore, mobile overflow, unknown provenance labels, and tax/risk assumptions readable beside results.
- [ ] **Step 5 — Review/checkpoint:** Follow completion protocol; Batch B integration review of saved scenarios, freshness, and help.

## Batch C — Recovery and better data entry

### Task 12 / Feature 15: Unified undo/redo and local history

**Files:** Create `src/utils/portfolioCommands.ts`, `src/utils/portfolioCommands.test.ts`, `src/utils/portfolioHistory.ts`, `src/utils/portfolioHistory.test.ts`, `src/components/PortfolioHistoryModal.tsx`. Modify App mutation adapters and Navbar; adapt demo Editor's existing single-delete undo without making demo persistent.

**Interfaces:** `PortfolioCommand` discriminated union: `replace-active` with next PortfolioState; `add-holding`, `update-holding`, `delete-holding`; `switch-workspace`; `reset-sample`; `clear-active`; each carries a fixed `reason` enum where appropriate (`import`, `restore`, `nav-refresh`, `rebalance`, `reinvest`, `manual`, `chat`). `reducePortfolioCommand(state: WorkspaceState, command: PortfolioCommand): WorkspaceState` validates and is pure. `HistoryEntry = { id: string; at: string; label: string; snapshot: WorkspaceState }`; `PortfolioHistory = { version: 1; past: HistoryEntry[]; future: HistoryEntry[] }`. `recordHistory(history, previous: WorkspaceState, label: string, at: string): PortfolioHistory`; `undoHistory(history, current): { history: PortfolioHistory; workspace: WorkspaceState }`; `redoHistory` same return. Persist with 20 entries and 2 MiB UTF-8 byte budget, excluding raw files and drafts.

- [ ] **Step 1 — RED tests:** Immutable snapshots, complete workspace/prepayment restore, redo invalidated on new command, old-entry eviction, oversize snapshot, corrupt/quota records, recomputed maturity, and every mutation reason mapped to history. Core:
  ```ts
  const recorded = recordHistory(emptyHistory, previous, 'Import', '2026-11-28T12:00:00Z');
  const undone = undoHistory(recorded, next);
  assert.deepEqual(undone.workspace.personal?.prepayments, previous.personal?.prepayments);
  assert.deepEqual(redoHistory(undone.history, undone.workspace).workspace, next);
  assert.notEqual(recorded.past[0].snapshot, previous);
  ```
- [ ] **Step 2 — Run RED:** `node --import tsx --test src/utils/portfolioCommands.test.ts src/utils/portfolioHistory.test.ts`.
- [ ] **Step 3 — Implement:** One App dispatch boundary records validated pre-change state then applies. Integrate chat, imports/restores, NAV, reset/clear, quick edits, rebalance, and reinvestment. Add history list/Undo/Redo. If recovery cannot persist, warn before destructive commits; retain immediate memory recovery where possible. Recalculate maturity and checklist validity after restore; stale scenario status is recomputed, not overwritten. History labels contain fixed actions, not financial details.
- [ ] **Step 4 — GREEN and browser:** Full gates; perform/undo each mutation route, sample/personal switches, undo after reload, new change clearing redo, quota failure, and existing demo delete undo. No false persistent-recovery success message.
- [ ] **Step 5 — Review/checkpoint:** Follow completion protocol; read all old mutation handlers to ensure none bypass dispatch.

### Task 13 / Feature 9: Duplicate detection and reconciliation

**Files:** Create `src/utils/importReconciliation.ts`, `src/utils/importReconciliation.test.ts`, `src/components/ImportReconciliationPanel.tsx`. Extend portfolioImport and ImportAssistant; adjust handoff Add to use the same review decisions.

**Interfaces:** `ImportMatch = { incomingId: string; existingIds: string[]; confidence: 'exact-id' | 'strong-reference' | 'possible-name'; withinFile: boolean }`; `ReconciliationDecision = { incomingId: string; action: 'update' | 'keep-both' | 'skip'; targetId?: string }`; `findImportMatches(existing: Holding[], incoming: Holding[], sourceFormat: ImportPreview['sourceFormat']): ImportMatch[]`; `reconcileImport(existing, incoming, decisions): { holdings: Holding[]; added: number; updated: number; skipped: number }`. Multiple rows updating the same existing holding are a blocking conflict unless explicitly reduced to a single winner; no last-row-wins behavior. IDs generated for keep-both are injectable in tests.

- [ ] **Step 1 — RED tests:** Same JSON IDs, same scheme different folios, blank reference, name-only ambiguity, incoming duplicates, target collisions, absent incoming notes, no mutation, and unresolved decisions blocking Apply.
  ```ts
  const result = reconcileImport([existing], [incoming], [{ incomingId: incoming.id, action: 'update', targetId: existing.id }]);
  assert.equal(result.holdings.length, 1);
  assert.equal(result.holdings[0].id, existing.id);
  assert.equal(result.holdings[0].notes, existing.notes); // incoming notes absent
  assert.throws(() => reconcileImport([existing], ambiguous, []));
  ```
- [ ] **Step 2 — Run RED:** `node --import tsx --test src/utils/importReconciliation.test.ts`.
- [ ] **Step 3 — Implement:** Identity rules exactly as spec; blank/name-only references never auto-merge. Review per-row choices and added/updated/skipped totals. Apply once through history dispatch. Handoff preview uses the same rules, with incoming provenance `json` only for compatible exact-ID data, not arbitrary guessed IDs.
- [ ] **Step 4 — GREEN and browser:** Full gates; repeated export import, two folios in one fund, ambiguous bank deposits, keep-both/skip/update, cancellation, and undo import.
- [ ] **Step 5 — Review/checkpoint:** Follow completion protocol; check reconciliation totals and no accidental aggregation.

### Task 14 / Feature 10: Editable import rows and rejected-row repair

**Files:** Create `src/utils/importReview.ts`, `src/utils/importReview.test.ts`, `src/components/ImportPreviewTable.tsx`. Extend portfolioImport types, statementImport parsers/tests, ImportAssistant, and reconciliation wiring.

**Interfaces:** `ImportReviewRow = { id: string; sourceRow: number; raw: Record<string, string>; holding: Partial<Holding>; included: boolean; errors: Record<string, string> }`; `ImportReview = { rows: ImportReviewRow[]; sourceFormat: ImportPreview['sourceFormat']; activeSheet?: string; decisions: ReconciliationDecision[] }`; `updateImportRow(review, rowId: string, patch: Partial<Holding>): ImportReview`; `validateImportReview(review): { valid: boolean; rows: ImportReviewRow[]; holdings: Holding[] }`. Add `reviewRows` to ImportPreview as an optional compatibility field; new assistant always supplies it. Parsing returns relevant rejected rows instead of discarding their raw values; existing `skipped` callers still receive summaries.

- [ ] **Step 1 — RED tests:** Invalid value repair, rejected maturity repair, excluded row omission, invalid included row block, identity edits clear decisions, gain recalculation, and worksheet reset requiring explicit confirmation.
  ```ts
  const repaired = updateImportRow(review, badRowId, { currentValue: 25000 });
  assert.equal(validateImportReview(repaired).valid, true);
  const changedIdentity = updateImportRow(decidedReview, rowId, { schemeCode: 123456 });
  assert.equal(changedIdentity.decisions.some(d => d.incomingId === rowId), false);
  ```
- [ ] **Step 2 — Run RED:** `node --import tsx --test src/utils/importReview.test.ts src/utils/portfolioImport.test.ts`.
- [ ] **Step 3 — Implement:** Preserve provenance in every recognized parser; add field-level editing, include/exclude, errors, corrected totals, and recalculated reconciliation. Validate against current portfolio immediately before commit; cancel changes only staged data. Do not implement arbitrary column mapping or non-INR conversion.
- [ ] **Step 4 — GREEN and browser:** Full gates; real-format fixtures with one bad row, repair, exclude, identity correction, worksheet change/cancel, mobile editing, and undo after Apply.
- [ ] **Step 5 — Review/checkpoint:** Follow completion protocol; verify rejected rows are no longer irretrievably lost.

### Task 15 / Feature 12: Mutual-fund scheme autocomplete

**Files:** Create `src/utils/fundSearch.ts`, `src/utils/fundSearch.test.ts`, `src/components/FundSchemeCombobox.tsx`. Modify AddHoldingModal, demo HoldingForm/holdingDraft, ImportPreviewTable, holding validation, and navRefresh search adapter if needed.

**Interfaces:** `FundScheme = { schemeCode: number; schemeName: string }`; reuse `searchFunds(query: string): Promise<FundScheme[]>`. `createFundSearch(fetcher: (query: string) => Promise<FundScheme[]>): { search(query: string): Promise<{ stale: boolean; results: FundScheme[] }>; invalidate(): void }` manages request sequence and returns empty results without fetching below 3 trimmed characters; UI owns the 300-ms debounce. Combobox consumes `value: FundScheme | null`, `onSelect(scheme: FundScheme): void`, `onClear(): void`; selection updates name/code only. Pure tests inject promise resolution order; no real network.

- [ ] **Step 1 — RED tests:** Older response marked stale, <3 characters no fetch, failure recoverable, invalidate on category/name change, exact code/name stored without changing amounts/units.
  ```ts
  const first = controller.search('HDFC');
  const second = controller.search('HDFC index');
  resolveSecond([{ schemeCode: 123456, schemeName: 'HDFC Index Direct Growth' }]);
  assert.equal((await second).stale, false);
  resolveFirst([{ schemeCode: 654321, schemeName: 'Other plan' }]);
  assert.equal((await first).stale, true);
  ```
- [ ] **Step 2 — Run RED:** `node --import tsx --test src/utils/fundSearch.test.ts`.
- [ ] **Step 3 — Implement:** Search with explicit provider disclosure; debounce and stale-response suppression; accessible combobox keyboard/touch controls; offline manual fallback. Clear/reconfirm mapping after manual name edits. Extend demo draft type so scheme code survives form save and export. Do not automatically calculate units from a quote.
- [ ] **Step 4 — GREEN and browser:** Full gates; fast typing, arrow/Enter/Escape, provider failure, exact Direct/Regular and Growth/IDCW labels, mapped edit, manual fallback, and export roundtrip.
- [ ] **Step 5 — Review/checkpoint:** Follow completion protocol; confirm only scheme query, not holdings/account data, is sent to provider.

### Task 16 / Feature 13: Local draft recovery

**Files:** Create `src/utils/portfolioDrafts.ts`, `src/utils/portfolioDrafts.test.ts`, `src/components/DraftRecoveryBanner.tsx`. Modify AddHoldingModal, ValidatePortfolioModal manual batch, ImportAssistant, ImportPreviewTable, App, and draft-aware cancellation callbacks.

**Interfaces:** `DraftRecord = { version: 1; id: string; workspace: WorkspaceKind; flow: 'holding-add' | 'holding-edit' | 'manual-batch' | 'import-review'; updatedAt: string; expiresAt: string; baselineFingerprint: string; holdingId?: string; payload: Record<string, unknown> }`. Flow-specific validators narrow payloads; no blind casting to Holding. `saveDraft(storage, draft): StorageResult`, `loadDrafts(storage, workspace, now: Date): DraftRecord[]`, `discardDraft(storage, id): StorageResult`, `draftConflict(draft, portfolio): 'none' | 'portfolio-changed' | 'holding-missing'`. Seven-day TTL, 500-ms UI debounce, 1-MiB total record budget; no raw file buffers. Do not evict valid drafts silently: refuse over-budget save and show warning.

- [ ] **Step 1 — RED tests:** Resume/discard, expiry boundary, malformed flow payload, storage failure, too-large review, workspace isolation, submission cleanup, and deleted/changed edit target.
  ```ts
  assert.equal(draftConflict(editDraft, withoutTarget), 'holding-missing');
  assert.equal(loadDrafts(storage, 'personal', expiryTime).length, 0);
  assert.equal(saveDraft(quotaStorage, validDraft).ok, false);
  ```
- [ ] **Step 2 — Run RED:** `node --import tsx --test src/utils/portfolioDrafts.test.ts`.
- [ ] **Step 3 — Implement:** Debounced normalized local drafts and explicit Resume/Discard. Form/import Close retains draft; explicit discard clears. Successful commit removes it. Recovered import rows use stored active-sheet label only; selecting another sheet requires file re-upload. Conflict forces review instead of blind overwrite. Keep demo ephemeral.
- [ ] **Step 4 — GREEN and browser:** Full gates; close/reopen/reload in three flow families, cleared source file, changed target, sample switch, expired draft, storage denial. Inspect stored payload for absence of raw workbook/file objects.
- [ ] **Step 5 — Review/checkpoint:** Follow completion protocol; make clear that browser-local drafts are not backups.

### Task 17 / Feature 11: Shared asset-specific forms

**Files:** Create `src/utils/holdingFormSchema.ts`, `src/utils/holdingFormSchema.test.ts`, `src/components/HoldingFields.tsx`. Modify AddHoldingModal, demo HoldingForm/holdingDraft, holding validation, portfolioDrafts migration, and contextual-help wiring.

**Interfaces:** `HoldingField = 'name' | 'investedAmount' | 'currentValue' | 'institution' | 'purchaseDate' | 'maturityDate' | 'interestRatePct' | 'units' | 'navOrPrice' | 'schemeCode' | 'accountNumberMask' | 'taxTag' | 'notes'`; `fieldsForCategory(category: AssetCategory): { primary: HoldingField[]; advanced: HoldingField[]; suggestedTaxTag: TaxTag }`; `changeDraftCategory(draft: Partial<Holding>, next: AssetCategory, confirmed: boolean): { draft: Partial<Holding>; requiresConfirmation: boolean }`; `holdingFromForm(draft: Partial<Holding>, existing?: Holding): Holding` preserves existing metadata and validates. Persist unknown purchase date as empty date plus `meta.purchaseDateQuality='unknown'`; derive tax-held-duration only for known valid dates. Update tax audit to exclude unknown/estimated purchase dates from definitive holding-period eligibility, without redesigning other tax rules.

- [ ] **Step 1 — RED tests:** Category field lists, common required fields, MF scheme preservation, existing notes/meta preservation, unknown purchase date, category-change loss confirmation, and legacy draft migration.
  ```ts
  assert.ok(fieldsForCategory('FIXED_DEPOSIT').primary.includes('maturityDate'));
  assert.ok(!fieldsForCategory('SAVINGS_CASH').primary.includes('schemeCode'));
  assert.equal(changeDraftCategory(mappedMf, 'FIXED_DEPOSIT', false).requiresConfirmation, true);
  assert.equal(holdingFromForm(unknownDateDraft).meta?.purchaseDateQuality, 'unknown');
  ```
  Assert unknown/estimated dates never qualify solely because an earlier parser substituted today.
- [ ] **Step 2 — Run RED:** `node --import tsx --test src/utils/holdingFormSchema.test.ts src/demo/holdingDraft.test.ts src/utils/portfolioDrafts.test.ts`.
- [ ] **Step 3 — Implement:** Shared schema/fields across app/demo with More details, asset-specific fields, suggested editable tags, and explicit Unknown purchase date. Preserve metadata and existing nonedited values. Audit date consumers for empty/unknown handling; update eligible-period filtering as above. Reuse autocomplete/help/drafts; do not rewrite import UI.
- [ ] **Step 4 — GREEN and browser:** Full gates; every category, app/demo edit roundtrip, hidden fields, unknown date, category switch confirm/cancel, and recovered pre-schema draft.
- [ ] **Step 5 — Review/checkpoint:** Follow completion protocol; Batch C integration review of recovery, row repair, autocomplete, and forms.

## Batch D — Financial plan lifecycle

### Task 18 / Feature 16: Save plans; record only completed changes

**Files:** Create `src/types/portfolioPlan.ts`, `src/utils/portfolioPlans.ts`, `src/utils/portfolioPlans.test.ts`, `src/components/PortfolioPlansPanel.tsx`. Modify RebalanceTab, ReinvestModal, App, portfolioCommands/history, portfolioScenarios adapters, backupRestore, and JSON export tests.

**Interfaces:** `FinancialPlan = { id: string; workspace: WorkspaceKind; kind: 'rebalance' | 'reinvest'; createdAt: string; status: 'draft' | 'reviewed' | 'recorded'; baselineFingerprint: string; sourceHoldingId: string; moveAmount: number; destinations: RebalanceDestination[]; recordedAt?: string }`. Reinvest is normalized to the same destination shape. `PlanRecordInput = { completedDate: string; actualMoveAmount: number; actualDestinations: RebalanceDestination[] }`; `reviewPlan(plan, portfolio): FinancialPlan`; `recordCompletedPlan(plan, portfolio, input): { plan: FinancialPlan; portfolio: PortfolioState }`. Reject stale/nonreviewed/recorded plans and invalid sum/source/date. `PortfolioState` gains optional `plans?: FinancialPlan[]`; migrated legacy states normalize to an empty plan list. Saved plans persist with full portfolio state and mirror/list via `vestora.plans.v1` only if needed for UI indexing; the portfolio-owned list is authoritative, never two independent ledgers. Prefer no mirror if the UI can read state directly.

- [ ] **Step 1 — RED tests:** Save/review no holdings mutation; record once; stale fingerprint/source blocks; partial reinvest retains source; exact investment/prepayment conservation; prepayments and plan status undo together; complete JSON backup roundtrip.
  ```ts
  const reviewed = reviewPlan(draftPlan, original);
  assert.deepEqual(original, beforeReview);
  const recorded = recordCompletedPlan(reviewed, original, actual);
  assert.equal(recorded.plan.status, 'recorded');
  assert.throws(() => recordCompletedPlan(recorded.plan, recorded.portfolio, actual));
  assert.ok(Math.abs(totalHoldings(recorded.portfolio) + newPrepayments(recorded.portfolio) - totalHoldings(original)) <= 0.01);
  assert.equal(recorded.portfolio.holdings.find(h => h.id === source.id)?.currentValue, source.currentValue - actual.actualMoveAmount);
  ```
  Add proportionally retained invested cost, no negative/nonfinite amounts, missing/duplicate destinations, overdrawn loan portions, and repeat-confirmation tests. New fixture totals are defined locally in this test; do not introduce production helpers solely for tests.
- [ ] **Step 2 — Run RED:** `node --import tsx --test src/utils/portfolioPlans.test.ts src/utils/portfolioHistory.test.ts src/utils/portfolioImport.test.ts`.
- [ ] **Step 3 — Implement:** Replace ambiguous Execute buttons with Save plan and separate Record a completed change. Use completed date/actual inputs and final preview. Pure recording transform fixes current partial-reinvestment full-source-removal behavior. Extend command/history snapshots and JSON backups to contain plans and recorded lifecycle; older backups still work. Promote scenarios to reviewed plans only on explicit action. Sample recording stays sample. CSV/XLSX remain holdings exports, not complete plan/history backups.
- [ ] **Step 4 — GREEN and browser:** Full gates; save without mutation; actual partial rebalance/reinvest; loan portion; stale source; double-click record; Undo/Redo of record restores status and holdings; reload/JSON backup restore. Copy states “Vestora does not place trades.”
- [ ] **Step 5 — Review/checkpoint:** Follow completion protocol; end-to-end review of the complete roadmap, fresh all-tests/build/typecheck, and owner-authorized integration only.

---

## Plan self-review record

- **Coverage:** Tasks 1–18 map one-to-one to the approved order. Feature 20 includes both scenarios and reminders. Feature 19 extends existing search/filter instead of rebuilding it. Excluded original features 8/14 remain excluded.
- **Interfaces:** Parsing/commit contracts start in Task 1; workspace scoping Task 5; scenario destination type Task 9; optional metadata Task 10; dispatch/history Task 12; reconciliation Task 13; editable rows Task 14; draft/form compatibility Tasks 16–17; plans Task 18. Later tasks consume these interfaces rather than introduce competing implementations.
- **Safeguards:** Confirmation exists from Task 1; persistent undo is not claimed until Task 12. Before Task 13, append warns about duplicates. Saved scenarios do not record transactions before Task 18.
- **Test coverage:** Each Review Focus risk has a named owning task and explicit assertions/browser checks. Pure tests do not stand in for focus, responsive behavior, or all click paths.
- **Proportion:** This plan specifies files, contracts, values, and tests, not application bodies. Detailed user behavior lives in the linked feature specification.
- **Pending:** Owner review of specification/plan and execution method. No implementation checks have run for this documentation-only task.

## Execution handoff

- [ ] Owner reviews the feature specification.
- [ ] Owner reviews this implementation plan.
- [ ] Choose execution: **Native** (implement task-by-task in this session) or **Subagent-driven** (fresh implementer/reviewer per task, with model confirmation before each named team agent).
- [ ] Start Task 1 after explicit approval; do not implement all 18 in one unattended pass.

**Recommendation:** Start with Native execution for Task 1 and review the working welcome import/restore flow before continuing. The ordered features share state and migration interfaces, so small sequential deliveries will be easier to review than a broad parallel build. The owner may choose subagent-driven execution for stronger independent per-task review at higher context cost.
