# Vestora onboarding and usability — feature specification

**Date:** 2026-11-28
**Status:** Proposed for review. Feature selection and order are approved; the detailed behavior below is proposed, not yet approved for implementation.
**Companion planner:** [Implementation plan](../plans/2026-11-28-onboarding-usability.md)

## 1. Intent

Help first-time customers reach a useful result with their own investments, and help returning customers maintain those investments without confusion or accidental data loss. Extend the current browser-local product rather than introduce accounts, a backend, or an external AI service.

The owner requested: **plan → review → implement**. This document and its companion are the planning deliverables. Creating them does not authorize product implementation, installation, commits, or deployment.

## 2. Approved implementation order

The original feature numbers remain stable even though their implementation order changed.

| Delivery order | Original feature | Deliverable |
|---|---:|---|
| 1 | 1 | Import / restore directly from welcome |
| 2 | 2 | Task-based onboarding |
| 3 | 3 | Persistent setup checklist |
| 4 | 4 | Demo-to-app portfolio handoff |
| 5 | 5 | Protected sample-data sandbox |
| 6 | 6 | Unified import assistant |
| 7 | 7 | Guided first insight |
| 8 | 19 | Ledger sorting, saved views, and quick edits |
| 9 | 20 | Saved scenarios and maturity reminders |
| 10 | 17 | Data-health and freshness checks |
| 11 | 18 | Contextual explanations |
| 12 | 15 | Undo and local recovery history |
| 13 | 9 | Duplicate detection and import reconciliation |
| 14 | 10 | Editable import preview |
| 15 | 12 | Mutual-fund autocomplete |
| 16 | 13 | Draft recovery |
| 17 | 11 | Simplified, asset-specific holding forms |
| 18 | 16 | Separate plans from tracked holdings |

**Excluded original features:** 8 (custom spreadsheet column mapping) and 14 (a dedicated save/backup-status and reminder feature). Necessary import validation, failed-storage warnings, and destructive-action confirmations are safeguards, not an expansion to those excluded features.

## 3. Current behavior verified in the repository

- `src/components/WelcomeScreen.tsx` offers sample or scratch. `src/App.tsx` opens a four-step spotlight tour after either choice.
- App holdings and home-loan prepayments persist under `vestora.portfolio.v1`. Save failures are currently swallowed.
- `src/demo/DemoApp.tsx` reads a saved portfolio but does not write it. Personal demo edits live in memory; downloads are the current bridge to the app.
- `ValidatePortfolioModal` already supports workbook sheet selection, previews, skipped-row summaries, batch manual entry, and append/replace. `UploadStatementModal`, direct restore in `App`, demo imports, and chat imports have separate entry paths.
- `statementImport.ts` supports recognized spreadsheet/text structures, including CAS-style exports; it does not implement a general CAS PDF parser or arbitrary user-defined column mapping.
- The ledger already has text search and category filters. New work must extend them, not add a duplicate search UI.
- Stress Lab already has presets and baseline comparison; rebalance already has split review and before/after risk figures. What is missing is named persistence and separation of saved plans from actual holdings.
- NAV refresh already has scheme search and reports publication dates. Dates and unit provenance are not stored per holding.
- Demo editor has single-deletion undo. The full app has no unified multi-action recovery history.
- Currency is **INR-only**, despite older README wording about multiple currencies.
- Tests use `node:test`, `node:assert/strict`, and `tsx`. `npm run lint` is TypeScript checking, not a separate ESLint pass. There is no installed DOM component-test harness.

## 4. Approach and constraints

### Approaches considered

1. **Incremental browser-local delivery — recommended proposal.** Ship each feature in the approved order; share small tested domain modules and adapt existing screens. Preserves privacy, allows useful releases, and avoids a large rewrite.
2. **Single onboarding/workspace rewrite.** Replace the app shell, imports, forms, and state together. Easier to design in isolation, but delays useful delivery and creates avoidable migration and regression exposure.
3. **Account-based onboarding and cloud synchronization.** Makes cross-device continuation easier, but changes the product's privacy model and adds backend/authentication scope the owner did not request.

The implementation planner uses approach 1. This is an assistant proposal pending owner review, not a claimed owner decision.

### Global constraints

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

### Proposed scope defaults

- Task-based onboarding is skippable and has four intents: `track`, `fd`, `loan`, and `stress`; no mandatory risk questionnaire.
- The existing spotlight tour remains available on demand; new intent/checklist guidance replaces its automatic interruption for fresh entry.
- Cross-page handoff uses same-origin session storage with a **30-minute expiry**, not URL-encoded holdings. It remains staged until confirmed in the app.
- Saved views and scenarios are scoped to sample or personal workspace; sample artifacts cannot appear in personal lists.
- Calendar reminders use downloaded `.ics` files, default offsets **30, 7, and 1 days**. No promise of background browser delivery.
- Recovery history keeps at most **20 snapshots**, with a **2 MiB serialized history budget**. It is local convenience, not a permanent backup.
- Drafts are opt-in on resume, expire after **7 days**, and are bounded to **1 MiB total serialized draft records**. Raw uploaded files are not persisted.
- Tax rules and risk methodology are not redesigned here; explanations expose assumptions and limitations rather than assert new eligibility.

## 5. Shared domain boundaries

Proposed files live beside the current components/utilities. Large existing screens receive adapter wiring; they are not rewritten wholesale.

### Contracts established incrementally

- `src/types/onboarding.ts`: `OnboardingIntent = 'track' | 'fd' | 'loan' | 'stress'`; `WelcomeAction = 'sample' | 'scratch' | 'import' | 'restore'`; milestone IDs `holdings`, `review`, `insight`, `backup`.
- `src/types/portfolioWorkspace.ts`: `WorkspaceKind = 'sample' | 'personal'`; `PortfolioState = { profileId: string; holdings: Holding[]; prepayments: DebtPrepaymentRecord[] }`; `WorkspaceState = { version: 2; active: WorkspaceKind; personal: PortfolioState | null; sample: PortfolioState | null }`.
- `src/types/portfolioImport.ts`: `ImportIntent = 'holdings' | 'restore'`; `ImportStrategy = 'replace' | 'append'`; `ImportRequest = { intent: ImportIntent; source: 'welcome' | 'toolbar' | 'ledger' | 'demo' | 'chat' }`; `ImportPreview = { holdings: Holding[]; prepayments?: DebtPrepaymentRecord[]; sourceFormat: 'workbook' | 'text' | 'json'; skipped: { row: number; reason: string; raw: string }[]; warnings: string[] }`. Parsing is non-mutating. Later row-edit and reconciliation types extend, not replace, this contract.
- `src/utils/holdingValidation.ts`: common runtime validation for input and restored records; `validateHolding(h: unknown): { valid: boolean; errors: string[] }`. Current finite numeric values, known categories/tags, nonnegative values, well-formed optional dates, and unique IDs are checked; legacy migration happens before strict validation. UI field validation is more specific and remains reusable.
- `src/types/portfolioScenario.ts`: discriminated `SavedScenario` union with common `id`, `name`, `workspace`, `createdAt`, `portfolioFingerprint`; kind `macro` has `MacroParameters` and `PortfolioAllocation`; kind `rebalance` has source holding ID, move amount, and destinations. Move the existing `RebalanceDestination` type from component ownership to `src/types/rebalance.ts` without changing its fields.
- `src/types/wealth.ts`: optional `meta` added at feature 17: origin `manual | import | demo | recorded`; cost basis `reported | estimated | unknown`; purchase date quality `reported | estimated | unknown`; unit kind `reported | inferred`; valuation `{ source: 'manual' | 'import' | 'nav' | 'simulation'; asOf?: string; updatedAt?: string }`. Missing legacy metadata means unknown, not verified.
- `src/utils/portfolioCommands.ts` at feature 15: all app mutations pass through one `dispatch(command)` boundary; history stores full workspace snapshots, later including recorded plans. UI preferences, raw files, drafts, and calendar exports are not history snapshots.
- Saved scenarios store **inputs**, not a second hidden portfolio ledger. Saved financial plans at feature 16 have their own reviewed/recorded lifecycle.

### Storage migration

At feature 5, add `vestora.workspace.v2`. Load it first; migrate `vestora.portfolio.v1` into the matching slot when no valid v2 record exists. Do not delete v1 or write an empty v2 record when migration validation fails. Keep a compatibility facade for `loadPersistedPortfolio()` so the demo's read-only path and existing tests can evolve without a flag-day rewrite.

Other proposed keys: `vestora.onboarding.v1`, `vestora.handoff.v1` (session storage only), `vestora.ledgerViews.v1`, `vestora.scenarios.v1`, `vestora.history.v1`, `vestora.drafts.v1`, `vestora.plans.v1`. Helpers receive a storage adapter where practical so pure tests never need a real browser.

## 6. Feature details, in delivery order

### Delivery 1 — Original feature 1: Import / restore on welcome

**Customer benefit:** Start with real investments or a prior backup immediately.

**Behavior:** Add “Import my portfolio” and “Restore a backup” beside sample/scratch. Open a staged import preview without committing a welcome choice. Import accepts supported spreadsheet/text exports; restore additionally accepts Vestora JSON. Show accepted formats accurately, holding count, incoming total, and skipped rows. Cancel returns to welcome unchanged. Apply confirms replacement before writing. If an existing portfolio was reached through another route, apply follows its normal confirmation rather than bypassing it.

**Acceptance:** Valid XLSX/CSV/JSON follows the correct path; JSON restore preserves available prepayments once versioned backup support is introduced; invalid files leave existing data unchanged; canceled fresh entry creates no saved portfolio; file selection alone never dismisses welcome or starts the tour.

**Touchpoints:** `WelcomeScreen`, `App`, `ValidatePortfolioModal`, `backupRestore`, `statementImport`; new shared parsing/validation utilities. Workbook parsing remains lazy-loaded from welcome.

### Delivery 2 — Original feature 2: Task-based onboarding

**Customer benefit:** Find the relevant tool without learning every tab first.

**Behavior:** After sample/scratch or a successful welcome import, show skippable intent selection. “Track my investments” leads to Overview; “Plan an FD reinvestment” to Radar; “Compare loan prepayment” to Rebalance; “Stress-test my portfolio” to Stress Lab. Empty personal workspaces get an add/import action before numeric guidance. Intent changes guidance only; it does not invent goals, holdings, risk profiles, or loan amounts. Returning visitors can change intent from Help.

**Acceptance:** Each intent routes correctly; Skip goes to Overview; selection persists locally; empty portfolios are not sent into a dead-end numerical flow; ordinary returning visits do not replay onboarding.

### Delivery 3 — Original feature 3: Persistent setup checklist

**Customer benefit:** Resume onboarding rather than start over.

**Behavior:** Show four milestones: add/import holdings, confirm a data review, view the first insight, download a backup. Derive the first from nonempty personal holdings; record explicit review and real user actions for the others. Download completion means handed to the browser, not proof of a file being saved to disk. A PDF report alone is not a restorable backup. Checklist is dismissible and reopenable; incomplete milestones can be completed later. Sample actions never mark the personal checklist complete.

**Acceptance:** Partial completion survives reload; canceled dialogs and failed downloads do not mark milestones; clearing/replacing personal data invalidates data-dependent milestones; dismissal does not erase progress.

### Delivery 4 — Original feature 4: Demo-to-app handoff

**Customer benefit:** Keep investments entered during the demo without an export/import detour.

**Behavior:** Demo adds “Continue in the full app” for personal demo data. Write a validated, versioned staged handoff into same-origin session storage and navigate to the app. App shows incoming counts/value, existing personal counts/value, and explicit “Replace,” “Add,” and “Cancel.” Before feature 9, Add does not promise deduplication and warns about overlaps. Clear the handoff only on successful apply or explicit discard. Refreshing the confirmation does not apply it twice. On session-storage failure, remain in the demo and offer the existing file export.

**Acceptance:** Existing personal holdings are untouched before confirmation; malformed/expired records are rejected; a consumed handoff is not replayed; no holdings or financial details appear in the URL; demo sample content is never silently promoted as personal.

### Delivery 5 — Original feature 5: Sample-data sandbox

**Customer benefit:** Try tools without risking saved investments.

**Behavior:** Persist separate sample and personal slots. Switching to sample does not clear personal holdings, prepayments, onboarding, scenarios, or views. Show a persistent “Sample portfolio” label and “Return to my portfolio” action. Add/import in sample asks whether to keep the work in sample or switch to personal; it cannot flip the mode and silently retain sample holdings. “Start my portfolio” uses the personal slot with confirmation if it already exists. All mutation paths, including chat, reset, restore, reinvestment, and rebalance, respect active scope. Demo still does not mutate either slot directly.

**Acceptance:** Sample editing/reset survives independently; returning to personal restores exact holdings/prepayments; a legacy sample/personal portfolio migrates into the correct slot; switching does not reset selected personal onboarding intent.

### Delivery 6 — Original feature 6: Unified import assistant

**Customer benefit:** One predictable way to bring investments into Vestora.

**Behavior:** Use one import dialog shell: Choose file → Review → Apply. Restore is a labeled mode of the same shell. Provide source-specific instructions for spreadsheet/text exports from CAMS/KFintech, MF Central, banks, and Vestora. Existing recognizable formats, templates, sheet selection, skips, append/replace, and manual batch entry remain available. Toolbar, ledger, welcome, demo, and chat route to shared parsing/review. Demo retains an in-memory commit adapter. JSON validation and restoration are not routed through a CSV parser. Unsupported PDFs explain that an Excel/CSV export is required; no PDF extraction is added.

**Acceptance:** Equivalent files parse equivalently from every entry point; all entry points review before mutation; cancel is non-mutating; legacy upload/restore UI is removed or reduced to a thin adapter; unrelated chat commands keep existing semantics.

### Delivery 7 — Original feature 7: Guided first insight

**Customer benefit:** Understand what to do after import.

**Behavior:** Show one dismissible factual insight after the first personal data review. Priority: matured holding → maturity within 30 days → concentration warning → missing useful detail → neutral portfolio summary. Use existing maturity/concentration calculations; do not automatically lead with tax-saving claims. Link to the relevant holding or tab. Replacing the portfolio invalidates a stale insight; routine renders do not create repeated popups. At feature 17, extend missing-detail selection with health checks.

**Acceptance:** One relevant result, correct holding target, empty data produces setup guidance, and no unsupported promised saving or guaranteed return. Mark “insight” only when actually viewed.

### Delivery 8 — Original feature 19: Ledger sorting, saved views, quick edits

**Customer benefit:** Maintain a larger portfolio with fewer steps.

**Behavior:** Extend existing search/category filters with ascending/descending name, current value, maturity date, and gain percentage sorts. Missing maturity dates sort last in either direction; ties remain deterministic by ID. Save named local views containing query, category, and sort; names are trimmed, nonempty, at most 80 characters. Inline edit current valuation only in this delivery; invested amount, category, and dates still use the full form. Validate finite nonnegative amounts, recalculate gains, and offer Save/Cancel. Preserve original holdings array order outside the view.

**Acceptance:** Views survive reload and stay workspace-scoped; zero is valid, negative/NaN/Infinity are not; cancel does not mutate; changing filters does not discard an unsaved edit without warning; keyboard focus remains usable on save/cancel.

### Delivery 9 — Original feature 20: Saved scenarios and maturity reminders

**Customer benefit:** Revisit comparisons and act on maturity dates outside the app.

**Behavior — scenarios:** Save named Stress Lab inputs and rebalance splits; list, rename, reopen, and delete them. Use maximum 80-character names. Store inputs and a deterministic portfolio fingerprint; if current data differs, show “Portfolio changed — results have been recalculated.” A missing rebalance source or allocations exceeding its current value block application and invite reselection. Opening a scenario does not mutate holdings or record a transaction.

**Behavior — reminders:** Choose valid maturity holdings and offsets (0–365 days; default 30/7/1). Download one `.ics` calendar with all-day maturity events and reminder alarms. Dates are calendar dates, not timezone-shifted instants. Escape line breaks/separators and use stable event UIDs derived from holding ID and maturity date. Default calendar content uses a generic title, excludes balances/account identifiers, and warns that importing it into a cloud calendar shares its content with that provider. Past maturities are shown separately and excluded by default.

**Acceptance:** Reload restores scenario inputs; stale/missing-source cases are explicit; sample scenarios never leak into personal. Calendar import works with valid dates including leap days and special characters; duplicate UIDs are stable; no claim of notification delivery while the app is closed.

### Delivery 10 — Original feature 17: Data-health and freshness checks

**Customer benefit:** Know which numbers are reported, estimated, or outdated.

**Behavior:** Add optional holding metadata and an actionable health list. Highlight missing purchase dates, deposit maturity dates, MF units/scheme codes, inferred units, estimated cost basis, unknown as-of dates, and stale NAV quotes. “Stale” means publication date more than **7 calendar days** before today; unknown is separate. Imported date/cost defaults must be labeled estimated/unknown rather than reported. NAV refresh stores publication date separately from refresh time and marks adopted units inferred. Display a local as-of label; never call an old cached quote “live.” Health warnings guide correction without preventing users from viewing an incomplete portfolio.

**Acceptance:** Legacy holdings load with unknown provenance; refresh failures preserve prior data and dates; weekend dates use the 7-day rule; metadata survives JSON and supported CSV/XLSX round trips; health checks do not silently change amounts or tax calculations.

### Delivery 11 — Original feature 18: Contextual explanations

**Customer benefit:** Interpret the tool without finance jargon.

**Behavior:** Add accessible help beside NAV, units, invested/current value, maturity, tax tags, risk score, nominal/real value, and assumed return. Each explanation includes a short definition, an example where useful, and the limitation relevant to Vestora. Risk is a modeled allocation indicator, not a suitability assessment. Tax text names illustrative assumptions and financial-year/regime dependencies; it does not present balances as verified annual contributions. Popovers/dialogs work with keyboard/touch and do not rely on hover alone. Centralize the glossary rather than duplicate divergent explanations across app and demo.

**Acceptance:** Help is reachable at mobile widths and keyboard-only; opening/closing restores focus; unknown metadata remains honestly unknown; no tax-methodology or external AI expansion.

### Delivery 12 — Original feature 15: Undo and local recovery history

**Customer benefit:** Recover from mistaken changes across the portfolio.

**Behavior:** Route all portfolio mutations through typed commands. Capture full pre-change workspace state for add/update/delete, imports/restores, clears/resets, NAV refresh, reinvestment, rebalance, and chat equivalents. Offer Undo/Redo plus a local history dialog showing timestamp and fixed operation label. Use 20-snapshot/2-MiB limits; evict oldest entries. If a single snapshot exceeds the budget, require confirmation that persistent recovery is unavailable and keep immediate in-memory undo where possible. Undo/redo restore holdings, prepayments, active workspace, and later recorded-plan lifecycle; never restore sample state over personal state. A new change after undo clears redo. History is not exported as a permanent backup and can be explicitly cleared.

**Acceptance:** Every mutation route participates; arrays are deeply copied; restored maturity countdowns are recalculated; corrupted history is ignored safely; storage/quota failure is surfaced rather than implying recovery was saved. Undo updates checklist validity and stale scenarios coherently.

### Delivery 13 — Original feature 9: Duplicate detection and reconciliation

**Customer benefit:** Repeated uploads do not double-count wealth.

**Behavior:** Compare incoming rows with current holdings and other incoming rows. Use exact holding ID for compatible Vestora backups; otherwise use category + institution + scheme/account reference when available. Names alone create a possible-match suggestion, never automatic merging. Distinct account/folio references remain separate. For each match choose Update existing, Keep both, or Skip. No automatic resolution of ambiguity. Updates retain existing ID and user notes when incoming notes are absent; keep-both creates collision-free IDs. Preview added/updated/skipped totals and final value. Replace still requires confirmation. Blank references do not count as strong identities.

**Acceptance:** Reimporting the same export with Update preserves count; same scheme in different folios remains separate; ambiguous matches block apply until resolved; no partial writes; undo restores the pre-import snapshot.

### Delivery 14 — Original feature 10: Editable import preview

**Customer benefit:** Repair imports without leaving the tool.

**Behavior:** Preserve row provenance and raw field values in a staged import model. Edit name, category, invested/current value, purchase/maturity dates, units, scheme code, and tax tag; exclude a row or repair a rejected row. Use shared validation and show field-level errors. Earlier import behavior may drop rejected rows, so parsers now expose every relevant source row and its errors. Recompute totals and reconciliation after every correction. Once a strong identity changes, clear that row's previous reconciliation decision. Preserve chosen worksheet; changing worksheets resets row edits with confirmation. Raw values remain only in memory until the optional draft feature arrives.

**Acceptance:** Corrected rejected rows become importable; unresolved invalid included rows block apply; valid excluded rows are not imported; reconciliation is never based on stale row identities; currency conversion/custom column mapping/PDF parsing remain out of scope.

### Delivery 15 — Original feature 12: Mutual-fund autocomplete

**Customer benefit:** Select the exact scheme while adding it.

**Behavior:** Add searchable scheme selection to app entry, demo entry, and row editing. Reuse `searchFunds`, debounce **300 ms** with minimum **3 characters**, show exact plan/option names, and store scheme code on selection. Abort or ignore older requests and show network/no-result states. Selection does not invent invested amount, units, or current value. If the name is edited after selection, require reconfirmation or clear the mapping. Manual entry still works offline. Explain that scheme search sends the entered scheme query to the public data provider.

**Acceptance:** Older results cannot overwrite newer input; keyboard/touch selection works; scheme codes survive save/import/export; changing category away from MF clears incompatible mapping only after warning if other MF details would be lost.

### Delivery 16 — Original feature 13: Draft recovery

**Customer benefit:** Resume unfinished entry or import corrections.

**Behavior:** Persist versioned local drafts for app add/edit forms, manual batch rows, and the unified import review. Offer Resume/Discard on return; never silently apply. Debounce writes **500 ms**; remove the draft only after successful commit or explicit discard. Scope by workspace and flow. Store normalized rows and necessary field errors, not raw workbook buffers, File objects, account export files, or financial URLs. Recovered import previews can apply repaired rows, but cannot switch original worksheets without reselecting the source file. Edit drafts referencing deleted/changed holdings need a conflict warning and re-review; they cannot overwrite newer data blindly. Demo remains ephemeral by default and does not persist personal demo drafts as a side effect.

**Acceptance:** Valid drafts resume accurately within 7 days; malformed/expired/over-budget records are safely handled; cancellation retains the draft unless discarded; storage failure explains that recovery is unavailable; submitted drafts do not reappear.

### Delivery 17 — Original feature 11: Asset-specific holding forms

**Customer benefit:** Enter investments with fewer irrelevant fields and safer defaults.

**Behavior:** Shared category schema drives app and demo forms. Common required fields are name, invested amount, and current value; institution optional. FDs/RDs show interest rate and maturity; MFs show scheme/units/NAV; stocks show quantity/price; retirement shows balance fields and optional tax context; bonds/SGB show coupon and maturity where applicable. Account reference, notes, purchase date, and tax overrides live under More details. Purchase date has an explicit “Unknown” path rather than defaulting to today as a reported fact. Provide suggested tax tags as editable assumptions with help, not definitive eligibility. Retain existing metadata on edit. Category changes preserve common values and require confirmation before dropping incompatible details. Stored drafts from the previous form shape migrate.

**Acceptance:** Only relevant controls render; shared validation is consistent across forms; manual/selected MF paths both work; existing holdings round-trip without losing fields; unknown dates do not create bogus tax holding periods. Amounts remain INR-only.

### Delivery 18 — Original feature 16: Plans separate from tracked holdings

**Customer benefit:** Explore changes without recording trades that never happened.

**Behavior:** Rebalance and reinvestment default to “Save plan,” leaving holdings unchanged. A financial plan stores workspace, source/inputs, reviewed baseline fingerprint, creation time, and status `draft | reviewed | recorded`. A separate “Record a completed change” flow asks for date, actual amounts, and final preview; it states that Vestora places no trades. Revalidate source existence/value and destination sum at recording time, reject negative/nonfinite/overdrawn amounts, and conserve invested cost proportionally and current value within **₹0.01** rounding tolerance for investment destinations. Home-loan portions are represented as prepayment records and included in the conservation check. Partial reinvestment leaves the unmoved source balance. Record once only; duplicate confirmation cannot apply twice. Undo restores both the portfolio and plan's recorded state. Ordinary saved scenarios from feature 20 remain exploratory until explicitly promoted to a reviewed plan.

**Acceptance:** Save/open/compare never mutates tracked holdings; recording changes them once after confirmation; stale plans require re-review; sample plans stay in sample; prepayments and plan state survive full JSON backup/restore; all actions are reversible through history.

## 7. Delivery boundaries and dependency handling

Use four reviewable batches, but retain the exact order inside and between them:

1. **Entry and activation:** deliveries 1–7.
2. **Everyday navigation and understanding:** deliveries 8–11.
3. **Recovery and better data entry:** deliveries 12–17.
4. **Financial plan lifecycle:** delivery 18.

Feature 1 establishes non-mutating parsing and confirmed commit; feature 5 strengthens it into workspace isolation; feature 6 consolidates every entry point. Feature 20 saves scenarios without creating the financial plan lifecycle early. Feature 17 adds provenance without rewriting tax rules. Feature 15 centralizes mutations before reconciliation/editable preview depend on recovery. Feature 16 builds on scenarios and history rather than introducing a second unrelated planner.

No batch should claim later safeguards exist before they are delivered. In particular, early handoff Add warns about duplicates, pre-feature-15 mutations require confirmation but have no promised persistent undo, and scenario reopening does not claim transaction recording.

## 8. Validation and completion definition

For each feature:

- Add failing pure-domain tests first, run them, implement, and run them again.
- Run `npm run lint`, `npm run build`, and `node --import tsx --test src/demo/*.test.ts src/utils/*.test.ts src/components/*.test.ts`.
- Verify the customer flow in the local browser at 360px and a desktop viewport, including keyboard focus, cancel/retry, existing personal data, and storage/network failure when relevant.
- Review the diff for privacy, migration safety, regressions, and exact feature scope.
- Update the planner checkboxes with actual outcomes, not predictions; note skipped checks or failed tests.

Planning completion means these documents cover every selected feature. Implementation completion additionally requires all corresponding acceptance criteria, fresh checks, and owner-authorized integration. No implementation is included in this documentation task.

## 9. Review decisions

Please review the proposed local-only defaults, onboarding intents, sample isolation, 30-minute handoff expiry, calendar privacy behavior, 20-entry recovery budget, 7-day draft expiry, and explicit plan/record separation. Changing these defaults is a specification update before the relevant feature is built.

- [ ] Owner approves detailed feature specification.
- [ ] Owner approves implementation planner and execution approach.
- [ ] Begin delivery 1 only after both approvals.
