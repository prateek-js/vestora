/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DebtPrepaymentRecord, Holding, ReinvestmentSolution } from './types/wealth';
import { DEMO_PROFILES, CURATED_REINVESTMENT_SOLUTIONS } from './data/mockData';
import { Navbar } from './components/Navbar';
import { OverviewTab } from './components/OverviewTab';
import { RebalanceDestination, RebalanceTab } from './components/RebalanceTab';
import { MaturityRadarTab } from './components/MaturityRadarTab';
import { TaxAndInsightsTab } from './components/TaxAndInsightsTab';
import { MacroSimulatorTab } from './components/MacroSimulatorTab';
import { AddHoldingModal } from './components/AddHoldingModal';
import { UploadStatementModal } from './components/UploadStatementModal';
import { ValidatePortfolioModal } from './components/ValidatePortfolioModal';
import { ReinvestModal } from './components/ReinvestModal';
import {
  clearPersistedPortfolio,
  sampleHoldingsFor,
} from './utils/portfolioStorage';
import {
  loadWorkspace,
  saveWorkspace,
  switchWorkspace,
  updateActivePortfolio,
} from './utils/portfolioWorkspace';
import { PortfolioHistoryModal } from './components/PortfolioHistoryModal';
import {
  EMPTY_HISTORY,
  clearHistory,
  loadHistory,
  recordHistory,
  saveHistory,
  undoHistory,
  redoHistory,
  type PortfolioHistory,
} from './utils/portfolioHistory';
import type { WorkspaceKind, WorkspaceState } from './types/portfolioWorkspace';
import { isoFromToday, todayIso, withDerivedMaturity } from './utils/maturity';
import { trackEvent } from './utils/analytics';
import { NavRefreshModal } from './components/NavRefreshModal';
import { buildExport, downloadPortfolioExport, parsePortfolioExport } from './utils/backupRestore';
import type { GoalsState } from './types/goals.ts';
import { EMPTY_GOALS, addGoal, assignAllToGoal, deleteGoal, pruneHoldings, setHoldingSplits, updateGoal, type GoalInput } from './utils/goalState.ts';
import { loadGoals, saveGoals } from './utils/goalStorage.ts';
import { findMoveConflicts, goalRebalance } from './utils/goalRebalance.ts';
import { GoalsTab } from './components/GoalsTab';
import { OnboardingGoalsStep } from './components/OnboardingGoalsStep';
import {
  exportHoldingsToCsv,
  exportHoldingsToExcel,
  importExcelBuffer,
  importStatement,
} from './utils/statementImport';
import { generatePortfolioPdfReport } from './utils/pdfReport';
import { OnboardingTour } from './components/OnboardingTour';
import { OnboardingIntentPicker } from './components/OnboardingIntentPicker';
import { SetupChecklist } from './components/SetupChecklist';
import { FirstInsightCard } from './components/FirstInsightCard';
import { WelcomeScreen } from './components/WelcomeScreen';
import { selectFirstInsight } from './utils/firstInsight';
import type { OnboardingState } from './types/onboarding';
import { intentTarget } from './types/onboarding';
import type { MilestoneId } from './types/onboarding';
import {
  checklistStatus,
  completeMilestone,
  loadOnboarding,
  markFirstInsightSeen,
  markGoalsStepSeen,
  pickIntent,
  portfolioFingerprint,
  saveOnboarding,
  setChecklistDismissed,
} from './utils/onboardingState';
import type { StorageAdapter } from './utils/storageAdapter';
import { consumeHandoff, discardHandoff, readHandoff, type HandoffRecord } from './utils/portfolioHandoff';
import { PortfolioHandoffModal } from './components/PortfolioHandoffModal';
import { ImportAssistant } from './components/ImportAssistant';
import type { ImportRequest, ImportStrategy, ImportPreview } from './types/portfolioImport';
import { applyImport } from './utils/portfolioImport';
import { PortfolioChatDrawer } from './components/PortfolioChatDrawer';
import { ContactMakerModal, type ContactTopicId } from './components/ContactMaker';
import { syncDocumentSeo } from './utils/seo';
import { AppTab, planUrlSync, tabFromHash } from './utils/tabRouting';
import { RotateCcw, Download, Upload, ShieldCheck, FileSpreadsheet, FileText, CheckCircle2, AlertTriangle, X } from 'lucide-react';

/** Browser storage as a StorageAdapter; null when unavailable (SSR/tests). */
function windowLocalStorageAdapter(): StorageAdapter | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

/** Session storage as a StorageAdapter; null when unavailable. */
function windowSessionStorage(): StorageAdapter | null {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

/** Persists onboarding when storage exists; failures are silent (guidance data only). */
function persistOnboarding(state: OnboardingState): void {
  const storage = windowLocalStorageAdapter();
  if (storage) saveOnboarding(storage, state);
}

export default function App() {
  // Hydrate the workspace (v2: separate sample and personal slots) when this
  // browser has saved data; first visit boots empty behind the welcome gate.
  // The welcome choice — sample via handleResetToSample / scratch via
  // handleStartBlank — is what writes the first slot through the save effect.
  const initial = useMemo(() => {
    const storage = windowLocalStorageAdapter();
    const persisted = storage ? loadWorkspace(storage) : null;
    if (persisted) {
      return { workspace: persisted, needsWelcome: false };
    }
    return {
      workspace: {
        version: 2 as const,
        active: 'personal' as const,
        personal: null,
        sample: null,
      },
      needsWelcome: true,
    };
  }, []);

  const [activeTab, setActiveTab] = useState<AppTab>(() =>
    typeof window !== 'undefined' ? tabFromHash(window.location.hash) : 'overview',
  );

  useEffect(() => {
    const onHashChange = () => setActiveTab(tabFromHash(window.location.hash));
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const { seoView, nextHash } = planUrlSync(activeTab, window.location.hash);
    syncDocumentSeo(seoView);
    if (nextHash) window.history.replaceState(null, '', nextHash);
  }, [activeTab]);
  const [workspace, setWorkspace] = useState<WorkspaceState>(initial.workspace);
  // Latest workspace for pre-mutation history snapshots (Task 12).
  const workspaceRef = useRef(workspace);
  useEffect(() => {
    workspaceRef.current = workspace;
  }, [workspace]);
  // Active-slot views. Every mutation below routes through mutateActive so
  // the inactive slot's data is never touched.
  const portfolioMode: 'demo' | 'personal' = workspace.active === 'sample' ? 'demo' : 'personal';
  const holdings = (workspace.active === 'sample' ? workspace.sample?.holdings : workspace.personal?.holdings) ?? [];
  const prepayments = (workspace.active === 'sample' ? workspace.sample?.prepayments : workspace.personal?.prepayments) ?? [];
  const currentProfileId = (workspace.active === 'sample' ? workspace.sample?.profileId : workspace.personal?.profileId) ?? 'custom';
  const [rebalanceSourceId, setRebalanceSourceId] = useState<string | null>(null);
  const [goalRebalanceId, setGoalRebalanceId] = useState<string | null>(null);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const [restoreError, setRestoreError] = useState('');
  const [restoreNotice, setRestoreNotice] = useState('');
  const restoreInputRef = useRef<HTMLInputElement>(null);
  const [isTourOpen, setIsTourOpen] = useState<boolean>(false);
  const [welcomeOpen, setWelcomeOpen] = useState<boolean>(initial.needsWelcome);
  const [welcomeChoice, setWelcomeChoice] = useState<'sample' | 'scratch' | null>(null);
  // Welcome import/restore: staged preview over the welcome gate. No portfolio
  // is written until the visitor explicitly applies in the dialog.
  const [welcomeImportIntent, setWelcomeImportIntent] = useState<'holdings' | 'restore' | null>(null);
  // Task-based onboarding: intent picker shown after a successful welcome
  // path (once per fresh entry); the choice steers the landing tab only.
  const [onboarding, setOnboarding] = useState<OnboardingState>(() => {
    const storage = windowLocalStorageAdapter();
    return storage ? loadOnboarding(storage) : { version: 1, intent: null, dismissed: false, milestones: {} };
  });
  const [intentPickerOpen, setIntentPickerOpen] = useState(false);
  // Goal-based planning (spec 2026-11-30): per-workspace goals under
  // `vestora.goals.v1`. Empty until the visitor adds goals — everything in
  // the app works unchanged without them.
  const [goals, setGoals] = useState<GoalsState>(() => {
    const storage = windowLocalStorageAdapter();
    return storage ? loadGoals(storage, initial.workspace.active) : EMPTY_GOALS;
  });
  const [goalsSaveError, setGoalsSaveError] = useState(false);
  // Demo-to-app handoff (Task 4): staged by the demo in sessionStorage; read
  // on boot (and after refresh at the confirmation) before ordinary flow.
  const [handoffRecord, setHandoffRecord] = useState<HandoffRecord | null>(() => {
    const storage = windowSessionStorage();
    return storage ? readHandoff(storage, new Date()) : null;
  });
  const [isContactOpen, setIsContactOpen] = useState(false);
  const [contactTopic, setContactTopic] = useState<ContactTopicId>('question');

  const openContact = (topic: ContactTopicId = 'question') => {
    setContactTopic(topic);
    setIsContactOpen(true);
  };

  const handleCloseTour = () => {
    setIsTourOpen(false);
    try {
      window.localStorage.setItem('vestora_tour_seen_v1', '1');
    } catch {
      // Ignore storage restrictions
    }
  };

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingHolding, setEditingHolding] = useState<Holding | null>(null);
  const [draftHolding, setDraftHolding] = useState<Holding | null>(null);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  // Unified import assistant (Task 6): all file-import entry points route here.
  const [importRequest, setImportRequest] = useState<ImportRequest | null>(null);
  const [isValidateModalOpen, setIsValidateModalOpen] = useState(false);
  const [validateInitialTab, setValidateInitialTab] = useState<'excel' | 'manual' | 'reset'>('excel');
  const [isNavRefreshOpen, setIsNavRefreshOpen] = useState(false);
  const [reinvestHolding, setReinvestHolding] = useState<Holding | null>(null);
  const [reinvestSolution, setReinvestSolution] = useState<ReinvestmentSolution | null>(null);

  const openAddModal = (draft?: Holding) => {
    setEditingHolding(null);
    setDraftHolding(draft ?? null);
    setIsAddModalOpen(true);
  };

  const openEditModal = (holding: Holding) => {
    setDraftHolding(null);
    setEditingHolding(holding);
    setIsAddModalOpen(true);
  };

  const closeAddEditModal = () => {
    setIsAddModalOpen(false);
    setEditingHolding(null);
    setDraftHolding(null);
  };

  const openValidateModal = (tab: 'excel' | 'manual' | 'reset' = 'excel') => {
    setValidateInitialTab(tab);
    setIsValidateModalOpen(true);
  };

  // ---- Recovery history (Task 12) ----
  const [history, setHistory] = useState<PortfolioHistory>(() => {
    const storage = windowLocalStorageAdapter();
    return storage ? loadHistory(storage) : EMPTY_HISTORY;
  });
  const historyRef = useRef(history);
  useEffect(() => {
    historyRef.current = history;
  }, [history]);

  const persistHistory = (next: PortfolioHistory) => {
    setHistory(next);
    const storage = windowLocalStorageAdapter();
    if (storage) {
      const result = saveHistory(storage, next);
      if (!result.ok && next.past.length > 0) {
        // Persistence failed — recovery still works in memory for this
        // session; never claim it was saved.
        console.warn('Vestora: recovery history could not be saved (storage unavailable).');
      }
    }
  };

  /** Records the CURRENT workspace into history before a mutation is applied. */
  const recordBeforeMutation = (label: string) => {
    persistHistory(recordHistory(historyRef.current, workspaceRef.current, label, new Date().toISOString()));
  };

  const handleUndo = () => {
    const undone = undoHistory(historyRef.current, workspaceRef.current);
    if (undone.history === historyRef.current && undone.workspace === workspaceRef.current) return;
    setWorkspace(undone.workspace);
    const storage = windowLocalStorageAdapter();
    if (storage) saveWorkspace(storage, undone.workspace);
    setHistory(undone.history);
    trackEvent('history_undo', { past_left: undone.history.past.length });
  };

  const handleRedo = () => {
    const redone = redoHistory(historyRef.current, workspaceRef.current);
    if (redone.history === historyRef.current && redone.workspace === workspaceRef.current) return;
    setWorkspace(redone.workspace);
    const storage = windowLocalStorageAdapter();
    if (storage) saveWorkspace(storage, redone.workspace);
    setHistory(redone.history);
    trackEvent('history_redo', { future_left: redone.history.future.length });
  };

  const [isHistoryOpen, setIsHistoryOpen] = useState(false);

  // ---- Workspace mutation boundary (Task 5) ----
  // Every portfolio change routes here: it applies to the ACTIVE slot only
  // and persists the whole workspace. `setHoldings`/`setPrepayments`/
  // `setPortfolioMode` from the pre-workspace design are replaced by
  // `mutateActive` + explicit workspace updates. Task 12 records history
  // before the change so every route is reversible.
  const mutateActive = (update: (p: { profileId: string; holdings: Holding[]; prepayments: DebtPrepaymentRecord[] }) => { profileId: string; holdings: Holding[]; prepayments: DebtPrepaymentRecord[] }, reasonLabel?: string) => {
    if (reasonLabel) recordBeforeMutation(reasonLabel);
    setWorkspace((prev) => {
      const next = updateActivePortfolio(prev, update);
      const storage = windowLocalStorageAdapter();
      if (storage) saveWorkspace(storage, next);
      return next;
    });
  };

  const setHoldings = (value: Holding[] | ((prev: Holding[]) => Holding[])) => {
    mutateActive((p) => ({
      ...p,
      holdings: typeof value === 'function' ? (value as (prev: Holding[]) => Holding[])(p.holdings) : value,
    }));
  };

  const setPrepayments = (value: DebtPrepaymentRecord[] | ((prev: DebtPrepaymentRecord[]) => DebtPrepaymentRecord[])) => {
    mutateActive((p) => ({
      ...p,
      prepayments: typeof value === 'function' ? (value as (prev: DebtPrepaymentRecord[]) => DebtPrepaymentRecord[])(p.prepayments) : value,
    }));
  };

  const setPortfolioMode = (mode: 'demo' | 'personal') => {
    setWorkspace((prev) => {
      const next = switchWorkspace(prev, mode === 'demo' ? 'sample' : 'personal');
      const storage = windowLocalStorageAdapter();
      if (storage) saveWorkspace(storage, next);
      return next;
    });
  };

  const setCurrentProfileId = (id: string) => {
    mutateActive((p) => ({ ...p, profileId: id }));
  };

  // Goal handlers: fixed-enum analytics only — no goal names, amounts or ids.
  const handleAddGoal = (input: GoalInput) => {
    setGoals((prev) => addGoal(prev, input, new Date().toISOString().slice(0, 10), `g-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`));
    trackEvent('goal_added');
  };
  const handleUpdateGoal = (id: string, input: GoalInput) => {
    setGoals((prev) => updateGoal(prev, id, input, new Date().toISOString().slice(0, 10)));
    trackEvent('goal_updated');
  };
  const handleDeleteGoal = (id: string) => {
    setGoals((prev) => deleteGoal(prev, id));
    trackEvent('goal_deleted');
  };
  const handleRebalanceGoal = (goalId: string) => {
    setGoalRebalanceId(goalId);
  };
  const handleOpenGoalPlanInRebalance = (sourceHoldingId: string) => {
    setRebalanceSourceId(sourceHoldingId);
    setActiveTab('rebalance');
  };

  // Per-goal rebalance runs and move conflicts, computed lazily on the Goals tab.
  const goalRebalanceResults = useMemo(() => {
    const results: Record<string, import('./utils/goalRebalance.ts').GoalRebalanceResult> = {};
    for (const g of goals.goals) {
      results[g.id] = goalRebalance(g, holdings, goals.allocations, new Date().toISOString().slice(0, 10), {
        taxSlabPct: 30,
        hasHomeLoan: false,
        homeLoanRatePct: 0,
        homeLoanPrincipal: 0,
        homeLoanYearsLeft: 0,
      }, null);
    }
    return results;
  }, [goals, holdings]);

  const goalConflicts = useMemo(
    () => findMoveConflicts(goals.goals, goals.allocations, goalRebalanceResults),
    [goals, goalRebalanceResults]
  );

  const [goalProjectionView, setGoalProjectionView] = useState<'portfolio' | { goalId: string }>('portfolio');

  // Persist the whole workspace to browser localStorage; never sent to any
  // backend server. Paused while the first-run welcome is up, so no slot is
  // written before the visitor picks a path. (Mutations also persist inline;
  // this effect catches any state drift, e.g. the sample-slot lazy init.)
  useEffect(() => {
    if (welcomeOpen) return;
    const storage = windowLocalStorageAdapter();
    if (storage) saveWorkspace(storage, workspace);
  }, [welcomeOpen, workspace]);

  // Goals: reload when the workspace slot changes (sample and personal never
  // share goals), prune links whose holdings vanished, persist on change.
  // A failed save surfaces a warning banner; the in-memory state stays usable.
  useEffect(() => {
    const storage = windowLocalStorageAdapter();
    if (storage) setGoals(loadGoals(storage, workspace.active));
  }, [workspace.active]);

  useEffect(() => {
    const liveIds = holdings.map((h) => h.id);
    setGoals((prev) => pruneHoldings(prev, liveIds));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [holdings]);

  useEffect(() => {
    if (welcomeOpen) return;
    const storage = windowLocalStorageAdapter();
    if (!storage) return;
    const result = saveGoals(storage, workspace.active, goals);
    setGoalsSaveError(!result.ok);
  }, [welcomeOpen, workspace.active, goals]);

  const currentProfile =
    DEMO_PROFILES.find((p) => p.id === currentProfileId) ?? DEMO_PROFILES[0];

  const maturedCount = holdings.filter(
    (h) => h.isMatured || (h.daysToMaturity !== undefined && h.daysToMaturity <= 0)
  ).length;

  // Add Single Holding. In personal mode this edits the personal ledger.
  // In sample mode the visitor is playing with demo data: their entry goes
  // into the sample slot and they are told how to move it to their own
  // ledger (the mode never flips silently — sample rows must not leak into
  // personal data).
  const handleAddHolding = (newHolding: Holding) => {
    mutateActive((p) => ({ ...p, holdings: [newHolding, ...p.holdings] }), 'Add holding');
    trackEvent('holding_added', {
      category: newHolding.category,
      currency: newHolding.currency,
      scope: portfolioMode,
    });
  };

  // Update Existing Holding (stays in the active slot)
  const handleUpdateHolding = (updatedHolding: Holding) => {
    mutateActive((p) => ({
      ...p,
      holdings: p.holdings.map((h) => (h.id === updatedHolding.id ? updatedHolding : h)),
    }), 'Edit holding');
    trackEvent('holding_updated', {
      category: updatedHolding.category,
      currency: updatedHolding.currency,
      scope: portfolioMode,
    });
  };

  // Delete Holding (stays in the active slot)
  const handleDeleteHolding = (id: string) => {
    mutateActive((p) => ({ ...p, holdings: p.holdings.filter((h) => h.id !== id) }), 'Delete holding');
  };

  // Import Statement Holdings (Append) — active slot only
  const handleImportHoldings = (imported: Holding[]) => {
    mutateActive((p) => ({ ...p, holdings: [...imported, ...p.holdings] }), 'Import holdings');
    trackEvent('sample_statement_imported', { count: imported.length, scope: portfolioMode });
  };

  // Apply holdings from Validate & Simulate Portfolio flow — active slot only
  const handleApplyValidatedHoldings = (
    validatedHoldings: Holding[],
    strategy: 'replace' | 'append'
  ) => {
    if (strategy === 'replace') {
      setCurrentProfileId('custom');
      setHoldings(validatedHoldings);
    } else {
      setHoldings((prev) => [...validatedHoldings, ...prev]);
    }
    setActiveTab('overview');
  };

  // Start completely blank (0 holdings) for clean manual / Excel build.
  // Targets the PERSONAL slot with a switch: "start my portfolio" means the
  // visitor's own ledger, from sample mode or the welcome screen alike.
  // (The v1 legacy key is cleaned up; the v2 workspace write happens through
  // the normal persist effect.)
  const handleStartBlank = () => {
    recordBeforeMutation('Start blank');
    clearPersistedPortfolio();
    setWorkspace((prev) => {
      const next = switchWorkspace({ ...prev, personal: { profileId: 'custom', holdings: [], prepayments: [] } }, 'personal');
      const storage = windowLocalStorageAdapter();
      if (storage) saveWorkspace(storage, next);
      return next;
    });
    setRebalanceSourceId(null);
    setIsResetConfirmOpen(false);
    setActiveTab('overview');
    trackEvent('portfolio_cleared_blank');
  };

  // Trigger Reinvestment Modal
  const handleOpenReinvest = (holding: Holding, solution?: ReinvestmentSolution) => {
    setReinvestHolding(holding);
    setReinvestSolution(solution || CURATED_REINVESTMENT_SOLUTIONS[0]);
  };

  // Execute Reinvestment Mutation
  const handleExecuteReinvestment = (
    sourceHolding: Holding,
    solution: ReinvestmentSolution,
    deployedAmount: number
  ) => {
    recordBeforeMutation('Reinvest matured capital');
    const remainingHoldings = holdings.filter((h) => h.id !== sourceHolding.id);

    let newCategory = 'MUTUAL_FUND';
    if (solution.instrumentType.includes('Sovereign') || solution.instrumentType.includes('Debt')) {
      newCategory = 'GOVT_BOND';
    } else if (solution.instrumentType.includes('Corporate')) {
      newCategory = 'CORP_BOND';
    } else if (solution.instrumentType.includes('Arbitrage')) {
      newCategory = 'MUTUAL_FUND';
    }

    const newReinvestedHolding: Holding = {
      id: `h-reinvested-${Date.now()}`,
      name: solution.solutionName,
      category: newCategory as Holding['category'],
      institution: 'Institutional Primary Custody',
      accountNumberMask: `DEP-${Date.now().toString().slice(-4)}`,
      investedAmount: deployedAmount,
      currentValue: deployedAmount,
      currency: 'INR',
      interestRatePct: solution.expectedAnnualYieldPct,
      purchaseDate: todayIso(),
      unrealizedGain: 0,
      unrealizedGainPct: 0,
      taxTag: solution.taxImplication.includes('12.5%') ? 'LTCG_EQUITY' : 'SLAB_INCOME',
      notes: `Reinvested from ${sourceHolding.name} on ${new Date().toLocaleDateString()}. Strategy: ${solution.actionTag}`,
    };

    setHoldings([newReinvestedHolding, ...remainingHoldings]);
    trackEvent('reinvestment_executed', {
      solution_id: solution.id,
      risk_tier: solution.riskTier,
      amount: deployedAmount,
    });
  };

  // Execute holistic partial/full rebalance across Market MFs, Bonds, FDs, Stocks, or Home Loan Prepayments
  const handleExecuteRebalance = ({
    sourceHoldingId,
    movedAmountInBase,
    destinations,
  }: {
    sourceHoldingId: string;
    movedAmountInBase: number;
    destinations: RebalanceDestination[];
  }) => {
    const source = holdings.find((h) => h.id === sourceHoldingId);
    if (!source || movedAmountInBase <= 0 || destinations.length === 0) return;
    recordBeforeMutation('Execute rebalance');

    const sourceValueInBase = source.currentValue;
    const movedRatio = sourceValueInBase > 0 ? Math.min(1, movedAmountInBase / sourceValueInBase) : 1;

    const updatedHoldings: Holding[] = [];
    holdings.forEach((h) => {
      if (h.id !== sourceHoldingId) {
        updatedHoldings.push(h);
        return;
      }
      if (movedRatio < 0.999) {
        const remainRatio = Math.max(0, 1 - movedRatio);
        const remainingValue = Number((h.currentValue * remainRatio).toFixed(2));
        const remainingInvested = Number((h.investedAmount * remainRatio).toFixed(2));
        const remainingGain = Number((remainingValue - remainingInvested).toFixed(2));
        const remainingGainPct =
          remainingInvested > 0 ? Number(((remainingGain / remainingInvested) * 100).toFixed(2)) : 0;
        updatedHoldings.push({
          ...h,
          currentValue: remainingValue,
          investedAmount: remainingInvested,
          units: h.units !== undefined ? Number((h.units * remainRatio).toFixed(4)) : undefined,
          unrealizedGain: remainingGain,
          unrealizedGainPct: remainingGainPct,
        });
      }
    });

    const newHoldings: Holding[] = [];
    const newPrepayments: DebtPrepaymentRecord[] = [];
    const stamp = Date.now();

    destinations.forEach((dest, idx) => {
      if (dest.allocatedInBase <= 0) return;

      if (dest.kind === 'HOME_LOAN') {
        newPrepayments.push({
          id: `prepay-${stamp}-${idx}`,
          date: todayIso(),
          sourceName: source.name,
          loanLabel: dest.title,
          amountInBase: dest.allocatedInBase,
          currency: 'INR',
          loanRatePct: dest.loanRatePct ?? 8.5,
          interestSaved: dest.loanInterestSaved ?? 0,
          monthsSaved: dest.loanMonthsSaved ?? 0,
        });
        return;
      }

      const amountInDestCurrency = Number(
        dest.allocatedInBase.toFixed(2)
      );
      const navOrPrice = dest.navOrPrice && dest.navOrPrice > 0 ? dest.navOrPrice : undefined;
      const units = navOrPrice ? Number((amountInDestCurrency / navOrPrice).toFixed(4)) : undefined;
      const maturityDate = dest.tenureDays ? isoFromToday(dest.tenureDays) : undefined;

      const created = withDerivedMaturity<Holding>({
        id: `h-rebal-${stamp}-${idx}`,
        name: dest.title,
        category: dest.category ?? 'MUTUAL_FUND',
        institution: dest.institution ?? 'Market Allocation',
        accountNumberMask: dest.schemeCode ? `AMFI-${dest.schemeCode}` : `MKT-${String(stamp).slice(-4)}`,
        investedAmount: amountInDestCurrency,
        currentValue: amountInDestCurrency,
        currency: dest.currency,
        interestRatePct: dest.expectedRatePct,
        units,
        navOrPrice,
        gain30dPct: dest.gain30dPct,
        schemeCode: dest.schemeCode,
        purchaseDate: todayIso(),
        maturityDate,
        unrealizedGain: 0,
        unrealizedGainPct: 0,
        taxTag: dest.taxTag ?? 'LTCG_EQUITY',
        notes: `Rebalanced from ${source.name} on ${todayIso()}`,
      });
      newHoldings.push(created);
    });

    setHoldings([...newHoldings, ...updatedHoldings]);
    if (newPrepayments.length > 0) {
      setPrepayments((prev) => [...newPrepayments, ...prev]);
    }
    trackEvent('portfolio_rebalanced', {
      destinations: destinations.length,
      debt_prepayments: newPrepayments.length,
      scope: portfolioMode,
    });
  };

  // Reset to a fresh sample portfolio. Writes the SAMPLE slot and switches to
  // it; the personal slot is untouched (protected sandbox).
  const handleResetToSample = () => {
    recordBeforeMutation('Load sample portfolio');
    const profile = DEMO_PROFILES[0];
    clearPersistedPortfolio();
    setWorkspace((prev) => {
      const next = switchWorkspace(
        { ...prev, sample: { profileId: profile.id, holdings: sampleHoldingsFor(profile), prepayments: [] } },
        'sample'
      );
      const storage = windowLocalStorageAdapter();
      if (storage) saveWorkspace(storage, next);
      return next;
    });
    setRebalanceSourceId(null);
    setIsResetConfirmOpen(false);
    trackEvent('portfolio_reset');
  };

  // First-run welcome choices: reuse the existing sample/blank handlers (they
  // clear storage and set state, so the normal save effect writes the choice),
  // then close the welcome and start the tour. welcomeChoice is set before the
  // welcome closes so the tour's startedFromScratch prop is correct on open.
  // First-run welcome paths: the tour no longer auto-interrupts. The intent
  // picker is the single onboarding step; Tour stays available on demand.
  const handleChooseSample = () => {
    handleResetToSample();
    setWelcomeChoice('sample');
    setWelcomeOpen(false);
    setIntentPickerOpen(true);
  };

  const handleChooseScratch = () => {
    handleStartBlank();
    setWelcomeChoice('scratch');
    setWelcomeOpen(false);
    setIntentPickerOpen(true);
  };

  // Welcome import/restore: open the staged preview. The welcome choice is
  // NOT made here — only an explicit Apply commits a portfolio (below).
  const handleWelcomeImport = (intent: 'holdings' | 'restore') => {
    setWelcomeImportIntent(intent);
  };

  const handleCloseWelcomeImport = () => {
    setWelcomeImportIntent(null);
  };

  // Explicit Apply from the welcome import dialog: this is the moment the
  // visitor's data becomes the saved portfolio. The intent picker follows —
  // the visitor already brought data, so no tour interruption either.
  const commitWelcomeImport = (
    importedHoldings: Holding[],
    importedPrepayments: DebtPrepaymentRecord[] | undefined,
    strategy: 'replace' | 'append'
  ) => {
    if (importedHoldings.length === 0) return;
    setWelcomeImportIntent(null);
    clearPersistedPortfolio();
    setCurrentProfileId('custom');
    setHoldings(importedHoldings);
    setPrepayments(importedPrepayments ?? []);
    setRebalanceSourceId(null);
    setPortfolioMode('personal');
    setWelcomeChoice(null);
    setWelcomeOpen(false);
    setActiveTab('overview');
    setIntentPickerOpen(true);
    trackEvent('welcome_portfolio_imported', {
      count: importedHoldings.length,
      strategy,
      with_prepayments: Boolean(importedPrepayments?.length),
    });
  };

  // Intent picker resolution: record the choice (or Skip = null), persist it,
  // and land on the intent's tab. Empty portfolios still navigate — Overview
  // (or the target tab) shows add/import guidance for empty data.
  const handlePickIntent = (intent: OnboardingState['intent']) => {
    const next = pickIntent(onboarding, intent);
    setOnboarding(next);
    persistOnboarding(next);
    setIntentPickerOpen(false);
    const target = intentTarget(intent);
    setActiveTab(target);
    trackEvent('onboarding_intent_picked', { intent: intent ?? 'skip', target });
    // Optional goals step: once per fresh entry, only when no goals exist yet.
    if (!next.goalsStepSeen && goals.goals.length === 0) {
      setGoalsStepOpen(true);
    }
  };

  const [goalsStepOpen, setGoalsStepOpen] = useState(false);

  const handleGoalsStepSubmit = (inputs: GoalInput[], assignAll: boolean) => {
    const today = new Date().toISOString().slice(0, 10);
    let state = goals;
    for (const input of inputs) {
      state = addGoal(state, input, today, `g-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
    }
    const added = state.goals.slice(goals.goals.length);
    if (assignAll && added.length === 1 && holdings.length > 0) {
      state = assignAllToGoal(state, added[0].id, holdings.map((h) => h.id));
    }
    setGoals(state);
    const marked = markGoalsStepSeen(onboarding);
    setOnboarding(marked);
    persistOnboarding(marked);
    setGoalsStepOpen(false);
    trackEvent('goal_added');
  };

  const handleGoalsStepSkip = () => {
    const marked = markGoalsStepSeen(onboarding);
    setOnboarding(marked);
    persistOnboarding(marked);
    setGoalsStepOpen(false);
  };

  // Change intent later from Help — reopens the picker without re-onboarding.
  const handleReopenIntentPicker = () => {
    setIntentPickerOpen(true);
  };

  // ---- Setup checklist (Task 3) ----
  const activePortfolio = { profileId: currentProfileId, holdings, prepayments };
  // Latest active portfolio for async callbacks (chat import commit).
  const activePortfolioRef = useRef(activePortfolio);
  useEffect(() => {
    activePortfolioRef.current = activePortfolio;
  }, [currentProfileId, holdings, prepayments]);
  const checklist = checklistStatus(onboarding, activePortfolio, portfolioMode);
  // Guided first insight (Task 7)
  const activePortfolioFingerprint = portfolioFingerprint(activePortfolio);
  const firstInsight = useMemo(
    () => selectFirstInsight(holdings, todayIso()),
    [holdings, activePortfolioFingerprint] // eslint-disable-line react-hooks/exhaustive-deps -- fingerprint marks portfolio identity; holdings is its source
  );

  const updateOnboarding = (next: OnboardingState) => {
    setOnboarding(next);
    persistOnboarding(next);
  };

  const handleCompleteMilestone = (id: 'review' | 'insight' | 'backup') => {
    const next = completeMilestone(
      onboarding,
      id,
      portfolioFingerprint(activePortfolio),
      new Date().toISOString()
    );
    updateOnboarding(next);
  };

  const handleChecklistAction = (id: MilestoneId) => {
    switch (id) {
      case 'holdings':
        openValidateModal('excel');
        break;
      case 'review':
        setActiveTab('overview');
        // Review is an explicit acknowledgement of what is on screen.
        handleCompleteMilestone('review');
        break;
      case 'insight':
        // Insights section lives on Overview until Task 7 lands.
        setActiveTab('overview');
        handleCompleteMilestone('insight');
        break;
      case 'backup':
        // The actual download happens through the normal export handler;
        // recording occurs there on success (see handleExportPortfolio).
        downloadPortfolioExport(buildExport(currentProfileId, holdings, { prepayments, goals }));
        handleCompleteMilestone('backup');
        trackEvent('portfolio_exported', { holdings: holdings.length, from_checklist: true });
        break;
    }
  };

  const handleDismissChecklist = () => updateOnboarding(setChecklistDismissed(onboarding, true));
  const handleReopenChecklist = () => updateOnboarding(setChecklistDismissed(onboarding, false));

  // ---- Demo handoff commit (Task 4) ----
  const commitHandoff = (incomingHoldings: Holding[], strategy: 'replace' | 'append') => {
    const storage = windowSessionStorage();
    if (!storage) {
      setHandoffRecord(null);
      return;
    }
    // Consume exactly once — a failed removal refuses the apply (the prompt
    // stays; refresh re-shows it) so a surviving marker can never double-apply.
    const consumed = consumeHandoff(storage, new Date());
    if (!consumed) {
      setHandoffRecord(null);
      return;
    }
    // Final-review fix: the handoff ALWAYS targets the PERSONAL slot, never
    // whichever slot happens to be active (sandbox protection).
    const existingPersonal = workspace.personal ?? { profileId: 'custom', holdings: [], prepayments: [] };
    const mergedPersonal =
      strategy === 'append'
        ? { ...existingPersonal, profileId: 'custom', holdings: [...incomingHoldings, ...existingPersonal.holdings] }
        : { profileId: 'custom', holdings: incomingHoldings, prepayments: existingPersonal.prepayments };
    recordBeforeMutation('Continue from demo');
    setWorkspace((prev) => {
      const next: WorkspaceState = { ...prev, active: 'personal', personal: mergedPersonal };
      const ls = windowLocalStorageAdapter();
      if (ls) saveWorkspace(ls, next);
      return next;
    });
    setHandoffRecord(null);
    setActiveTab('overview');
    trackEvent('handoff_committed', { count: incomingHoldings.length, strategy });
  };

  const handleCancelHandoff = () => {
    const storage = windowSessionStorage();
    if (storage) discardHandoff(storage);
    setHandoffRecord(null);
    trackEvent('handoff_cancelled');
  };

  // ---- Workspace switch (Task 5 sandbox) ----
  const handleSwitchWorkspace = (target: WorkspaceKind) => {
    if (target === workspace.active) return;
    setWorkspace((prev) => {
      // Switching to sample with no sample slot yet lazily initializes it
      // from the built-in demo profile; personal is never auto-filled.
      let next = switchWorkspace(prev, target);
      if (target === 'sample' && !next.sample) {
        const profile = DEMO_PROFILES[0];
        next = { ...next, sample: { profileId: profile.id, holdings: sampleHoldingsFor(profile), prepayments: [] } };
      }
      const storage = windowLocalStorageAdapter();
      if (storage) saveWorkspace(storage, next);
      return next;
    });
    setRebalanceSourceId(null);
    trackEvent('workspace_switched', { to: target });
  };

  // ---- Unified import assistant (Task 6) ----
  const openImportAssistant = (intent: 'holdings' | 'restore', source: ImportRequest['source']) => {
    setImportRequest({ intent, source });
  };

  // Single commit path: parse previews go through applyImport so replace/
  // append semantics (including prepayment handling) are defined once, then
  // land in the ACTIVE slot via the workspace boundary.
  const handleImportApply = (preview: ImportPreview, strategy: ImportStrategy) => {
    setImportRequest(null);
    const next = applyImport(activePortfolioRef.current, preview, strategy);
    mutateActive(() => next, preview.sourceFormat === 'json' ? 'Restore backup' : 'Import file');
    // A full-backup restore may carry goals; absent or invalid ones leave the
    // current goals untouched (they were already validated at parse time).
    if (preview.goals) setGoals(preview.goals);
    setCurrentProfileId('custom');
    setActiveTab('overview');
    trackEvent('portfolio_imported', {
      count: preview.holdings.length,
      strategy,
      format: preview.sourceFormat,
      intent: preview.prepayments ? 'restore' : 'holdings',
      scope: workspace.active,
    });
  };

  // Export a portable JSON backup of the current ledger (v2: with prepayments and goals)
  const handleExportPortfolio = () => {
    downloadPortfolioExport(buildExport(currentProfileId, holdings, { prepayments, goals }));
    trackEvent('portfolio_exported', { holdings: holdings.length });
  };

  // Export current portfolio to Excel (.xlsx) or CSV (.csv)
  const handleExportExcel = () => {
    exportHoldingsToExcel(holdings);
    trackEvent('portfolio_exported_xlsx', { holdings: holdings.length });
  };

  const handleExportCsv = () => {
    exportHoldingsToCsv(holdings);
    trackEvent('portfolio_exported_csv', { holdings: holdings.length });
  };

  const handleExportPdf = () => {
    generatePortfolioPdfReport({
      holdings,
      portfolioMode,
      profileName: currentProfile.name,
    });
    trackEvent('portfolio_exported_pdf', { holdings: holdings.length });
  };

  // Restore a previously exported Excel, CSV, or JSON backup file
  const handleRestoreFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const lower = file.name.toLowerCase();
    const isExcel = /\.(xlsx|xls|xlsm|xlsb|ods)$/i.test(lower);
    const reader = new FileReader();

    reader.onload = () => {
      try {
        if (isExcel) {
          const preview = importExcelBuffer(reader.result as ArrayBuffer);
          if (preview.parsed.holdings.length === 0) {
            throw new Error('No recognizable holdings found in this Excel workbook.');
          }
          setHoldings(preview.parsed.holdings);
          setPortfolioMode('personal');
          setActiveTab('overview');
          setRestoreError('');
          setRestoreNotice(`Restored ${preview.parsed.holdings.length} holdings from ${file.name}.`);
          setIsResetConfirmOpen(false);
          trackEvent('portfolio_restored_xlsx', { holdings: preview.parsed.holdings.length });
          return;
        }

        const text = String(reader.result ?? '');
        if (lower.endsWith('.csv') || lower.endsWith('.tsv')) {
          const parsed = importStatement(text);
          if (parsed.holdings.length === 0) {
            throw new Error('No recognizable holdings found in this CSV file.');
          }
          setHoldings(parsed.holdings);
          setPortfolioMode('personal');
          setActiveTab('overview');
          setRestoreError('');
          setRestoreNotice(`Restored ${parsed.holdings.length} holdings from ${file.name}.`);
          setIsResetConfirmOpen(false);
          trackEvent('portfolio_restored_csv', { holdings: parsed.holdings.length });
          return;
        }

        const result = parsePortfolioExport(text);
        setHoldings(result.holdings);
        // v2 backups carry recorded prepayments; keep them with the holdings.
        setPrepayments(result.prepayments ?? []);
        setCurrentProfileId('custom');
        // Restored goals must be persisted to the personal slot BEFORE the
        // slot switch: the goals reload effect fires on workspace.active
        // change and loads from storage — write-through makes it load the
        // restored goals instead of an empty store.
        if (result.goals) {
          const goalsStorage = windowLocalStorageAdapter();
          if (goalsStorage) saveGoals(goalsStorage, 'personal', result.goals);
          setGoals(result.goals);
        }
        setPortfolioMode('personal');
        setActiveTab('overview');
        setRestoreError('');
        setRestoreNotice(`Restored ${result.holdings.length} holdings from ${file.name}.`);
        setIsResetConfirmOpen(false);
        trackEvent('portfolio_restored', { holdings: result.holdings.length });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Could not restore this file.';
        setRestoreError(msg);
        setRestoreNotice('');
        setIsResetConfirmOpen(true);
      }
    };

    reader.onerror = () => {
      setRestoreError('Could not read that file.');
      setIsResetConfirmOpen(true);
    };
    if (isExcel) {
      reader.readAsArrayBuffer(file);
    } else {
      reader.readAsText(file);
    }
  };

  // First-run gate: no saved portfolio and no choice yet — show the welcome
  // instead of the app shell. The import/restore preview stays mounted ON TOP
  // of the welcome (never dismisses it by itself): a canceled dialog returns
  // to the unchanged welcome, and nothing is persisted until Apply.
  if (welcomeOpen) {
    return (
      <>
        <WelcomeScreen
          onChooseSample={handleChooseSample}
          onChooseScratch={handleChooseScratch}
          onChooseImport={handleWelcomeImport}
        />
        {welcomeImportIntent && (
          <ImportAssistant
            request={{ intent: welcomeImportIntent, source: 'welcome' }}
            current={{ profileId: currentProfileId, holdings, prepayments }}
            onCancel={handleCloseWelcomeImport}
            onApply={(preview, strategy) => {
              const committed = applyImport(
                { profileId: 'custom', holdings, prepayments },
                preview,
                strategy
              );
              setImportRequest(null);
              setWelcomeImportIntent(null);
              clearPersistedPortfolio();
              // A restored backup may carry goals. Persist them to the
              // personal slot BEFORE switching to it: the goals reload effect
              // fires on workspace.active change and loads from storage.
              if (preview.goals) {
                const goalsStorage = windowLocalStorageAdapter();
                if (goalsStorage) saveGoals(goalsStorage, 'personal', preview.goals);
                setGoals(preview.goals);
              }
              setWorkspace((prev) => {
                const next: WorkspaceState = {
                  ...prev,
                  active: 'personal',
                  personal: committed,
                };
                const storage = windowLocalStorageAdapter();
                if (storage) saveWorkspace(storage, next);
                return next;
              });
              setRebalanceSourceId(null);
              setWelcomeChoice(null);
              setWelcomeOpen(false);
              setActiveTab('overview');
              setIntentPickerOpen(true);
              trackEvent('welcome_portfolio_imported', {
                count: preview.holdings.length,
                strategy,
                with_prepayments: Boolean(preview.prepayments?.length),
              });
            }}
            onOpenManualBatch={() => {
              setWelcomeImportIntent(null);
              // Manual batch inside the app shell: make the scratch choice
              // first so the visitor has a ledger to edit.
              handleChooseScratch();
              openValidateModal('manual');
            }}
          />
        )}
      </>
    );
  }

  // Demo handoff confirmation: a staged record from the guided tour takes
  // precedence over ordinary navigation. Refreshing here re-shows the same
  // prompt (the record is consumed only when the visitor applies).
  if (handoffRecord) {
    return (
      <div className="min-h-screen bg-mist text-ink flex items-center justify-center px-4">
        <PortfolioHandoffModal
          record={handoffRecord}
          existingHoldings={holdings}
          onApply={commitHandoff}
          onCancel={handleCancelHandoff}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-mist text-ink flex flex-col overflow-x-hidden">
      {/* Top Bar Navigation */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        holdingsCount={holdings.length}
        onOpenAddModal={() => openAddModal()}
        onOpenUploadModal={() => openImportAssistant('holdings', 'toolbar')}
        onOpenValidateModal={() => openValidateModal('excel')}
        onOpenNavRefresh={() => setIsNavRefreshOpen(true)}
        onExportExcel={handleExportExcel}
        onExportCsv={handleExportCsv}
        onExportPdf={handleExportPdf}
        onExportJson={handleExportPortfolio}
        onTriggerRestore={() => openImportAssistant('restore', 'toolbar')}
        onStartTour={() => {
          setActiveTab('overview');
          setIsTourOpen(true);
        }}
        onChangeIntent={handleReopenIntentPicker}
        maturedCount={maturedCount}
        onResetToSample={() => setIsResetConfirmOpen(true)}
        onOpenContact={() => openContact('question')}
        workspaceActive={workspace.active}
        hasPersonalPortfolio={(workspace.personal?.holdings.length ?? 0) > 0}
        onSwitchWorkspace={handleSwitchWorkspace}
        canUndo={history.past.length > 0}
        canRedo={history.future.length > 0}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onOpenHistory={() => setIsHistoryOpen(true)}
      />

      {/* Global hidden file input for restoring saved .xlsx / .csv / .json exports */}
      <input
        ref={restoreInputRef}
        type="file"
        accept=".xlsx,.xls,.xlsm,.xlsb,.ods,.csv,.tsv,.json,application/json"
        className="hidden"
        onChange={handleRestoreFile}
      />

      {goalsSaveError && (
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4" role="alert">
          <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/40 text-xs text-amber-700">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
              <span>Goals could not be saved to this browser (storage full or unavailable). They still work in this session, but may not survive a reload.</span>
            </div>
            <button
              type="button"
              onClick={() => setGoalsSaveError(false)}
              className="text-amber-700 hover:text-ink p-0.5"
              aria-label="Dismiss save warning"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {restoreNotice && (
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4">
          <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/40 text-xs text-emerald-700">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>{restoreNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setRestoreNotice('')}
              className="text-emerald-700 hover:text-ink p-0.5"
              aria-label="Dismiss restore message"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* First-run setup checklist: persistent, dismissible, fingerprint-aware */}
      {portfolioMode === 'personal' && (
        <SetupChecklist
          status={checklist}
          dismissed={onboarding.dismissed}
          onDismiss={handleDismissChecklist}
          onReopen={handleReopenChecklist}
          onAction={handleChecklistAction}
        />
      )}

      {/* Main Content Viewport */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Guided first insight (Task 7): one card, personal mode only */}
        {activeTab === 'overview' && portfolioMode === 'personal' && holdings.length > 0 && (
          <div className="mb-4">
            <FirstInsightCard
              insight={firstInsight}
              seen={onboarding.firstInsightSeenFingerprint === activePortfolioFingerprint}
              onOpenTarget={(i) => {
                handleCompleteMilestone('insight');
                setActiveTab(i.target);
              }}
              onMarkSeen={() => {
                const next = markFirstInsightSeen(onboarding, activePortfolioFingerprint);
                updateOnboarding(next);
              }}
            />
          </div>
        )}
        {activeTab === 'overview' && (
          <OverviewTab
            holdings={holdings}
            portfolioMode={portfolioMode}
            profileName={currentProfile.name}
            onNavigateToTab={(tab) => setActiveTab(tab)}
            onSelectHoldingToReinvest={(h) => {
              setActiveTab('radar');
              handleOpenReinvest(h);
            }}
            onRebalanceHolding={(h) => {
              setRebalanceSourceId(h.id);
              setActiveTab('rebalance');
            }}
            onEditHolding={openEditModal}
            onDeleteHolding={handleDeleteHolding}
            onOpenValidateModal={openValidateModal}
            onOpenAddModal={() => openAddModal()}
            onReturnToPersonal={
              workspace.personal ? () => handleSwitchWorkspace('personal') : undefined
            }
            onOpenImport={() => openImportAssistant('holdings', 'ledger')}
            onQuickEditValue={(updated) => handleUpdateHolding(updated)}
            goalLink={{
              goals: goals.goals,
              getSplits: (holdingId) => goals.allocations[holdingId] ?? [],
              onChangeSplits: (holdingId, splits) => {
                const result = setHoldingSplits(goals, holdingId, splits);
                if (result.ok) setGoals(result.state);
                return result.ok ? { ok: true } : { ok: false, error: result.error };
              },
            }}
          />
        )}

        {activeTab === 'goals' && (
          <GoalsTab
            goals={goals}
            holdings={holdings}
            today={new Date().toISOString().slice(0, 10)}
            rebalancePrefs={{
              taxSlabPct: 30,
              hasHomeLoan: false,
              homeLoanRatePct: 0,
              homeLoanPrincipal: 0,
              homeLoanYearsLeft: 0,
            }}
            benchmarks={null}
            conflicts={goalConflicts}
            rebalanceResults={goalRebalanceResults}
            onAdd={handleAddGoal}
            onUpdate={handleUpdateGoal}
            onDelete={handleDeleteGoal}
            onRebalance={handleRebalanceGoal}
            onOpenPlanInRebalance={handleOpenGoalPlanInRebalance}
            projectionView={goalProjectionView}
            onProjectionViewChange={setGoalProjectionView}
          />
        )}
        {activeTab === 'rebalance' && (
          <RebalanceTab
            holdings={holdings}
            initialSourceHoldingId={rebalanceSourceId}
            prepayments={prepayments}
            workspace={workspace.active}
            portfolioFingerprintValue={activePortfolioFingerprint}
            onExecuteRebalance={handleExecuteRebalance}
            onClearPrepayments={() => setPrepayments([])}
            onNavigateToOverview={() => setActiveTab('overview')}
            onRecordedPortfolio={(recorded) => {
              recordBeforeMutation('Record completed plan');
              mutateActive(() => recorded);
              setActiveTab('overview');
            }}
          />
        )}

        {activeTab === 'radar' && (
          <MaturityRadarTab
            holdings={holdings}
            onDeploySolution={(h, s) => {
              setReinvestHolding(h);
              setReinvestSolution(s);
            }}
            onOpenMarketRebalance={(h) => {
              setRebalanceSourceId(h.id);
              setActiveTab('rebalance');
            }}
          />
        )}

        {activeTab === 'tax' && (
          <TaxAndInsightsTab holdings={holdings} />
        )}

        {activeTab === 'simulator' && (
          <MacroSimulatorTab
            holdings={holdings}
            workspace={workspace.active}
            portfolioFingerprintValue={activePortfolioFingerprint}
          />
        )}
      </main>

      {/* SEO Guides & Privacy Footer */}
      <footer className="border-t border-ink/10 bg-mist">
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
          <nav
            aria-label="Free Wealth Calculators and Guides"
            className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-ink/70 border-b border-ink/10 pb-3"
          >
            <span className="text-2xs font-mono uppercase tracking-wider text-ink/70">
              Free Calculators &amp; Guides:
            </span>
            <a href="/demo/" className="hover:text-emerald-700 transition-colors">
              2-Min Guided Tour
            </a>
            <a href="/home-loan-vs-fd-calculator/" className="hover:text-emerald-700 transition-colors">
              Home Loan vs FD Calculator
            </a>
            <a href="/mutual-fund-rebalance-india/" className="hover:text-emerald-700 transition-colors">
              Mutual Fund Rebalance &amp; Direct Plan
            </a>
            <a href="/fd-maturity-reinvestment-guide/" className="hover:text-emerald-700 transition-colors">
              Matured FD Reinvestment Guide
            </a>
            <a href="/ltcg-tax-harvesting-india/" className="hover:text-emerald-700 transition-colors">
              LTCG Tax Harvesting &amp; 80CCD(1B)
            </a>
          </nav>
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
            <p className="text-2xs text-ink/70 leading-relaxed max-w-3xl">
              We don&apos;t store your data with us — all spreadsheets and manual entries stay strictly on your device. Figures are illustrative / self-reported and not investment or tax advice.
            </p>
            <span className="text-2xs text-ink/70 font-mono whitespace-nowrap">
              © {new Date().getFullYear()} Vestora · Private by design
            </span>
          </div>
        </div>
      </footer>

      <ContactMakerModal
        isOpen={isContactOpen}
        onClose={() => setIsContactOpen(false)}
        initialTopic={contactTopic}
        contextLabel={`vestorawealths.app/#${activeTab}`}
      />

      {/* Modals */}
      <ValidatePortfolioModal
        isOpen={isValidateModalOpen}
        onClose={() => setIsValidateModalOpen(false)}
        currentHoldings={holdings}
        initialTab={validateInitialTab}
        onApplyHoldings={handleApplyValidatedHoldings}
        onStartBlank={handleStartBlank}
        onRestoreDemo={handleResetToSample}
      />

      <AddHoldingModal
        isOpen={isAddModalOpen}
        onClose={closeAddEditModal}
        editingHolding={editingHolding}
        draftHolding={draftHolding}
        onAddHolding={handleAddHolding}
        onUpdateHolding={handleUpdateHolding}
        holdings={holdings}
      />

      <UploadStatementModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        onImportHoldings={handleImportHoldings}
      />

      {/* Unified import assistant (Task 6): all file entry points */}
      <ImportAssistant
        request={importRequest}
        current={activePortfolio}
        onCancel={() => setImportRequest(null)}
        onApply={handleImportApply}
        onOpenManualBatch={() => {
          setImportRequest(null);
          openValidateModal('manual');
        }}
      />

      <NavRefreshModal
        isOpen={isNavRefreshOpen}
        onClose={() => setIsNavRefreshOpen(false)}
        holdings={holdings}
        onHoldingsRefreshed={(updated) => {
          mutateActive((p) => ({ ...p, holdings: updated }), 'Refresh NAVs');
        }}
      />

      <ReinvestModal
        isOpen={Boolean(reinvestHolding && reinvestSolution)}
        onClose={() => {
          setReinvestHolding(null);
          setReinvestSolution(null);
        }}
        holding={reinvestHolding}
        solution={reinvestSolution}
        onExecuteReinvestment={handleExecuteReinvestment}
      />

      {/* Portfolio data management: export / restore / reset */}
      {isResetConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/50 backdrop-blur-xs">
          <div className="bg-paper border border-slate-700 rounded-xl w-full max-w-sm shadow-ink/10 shadow-xl p-6">
            <h3 className="text-base font-bold text-ink flex items-center gap-2">
              <RotateCcw className="w-4 h-4 text-amber-600" />
              <span>Manage Portfolio Data</span>
            </h3>
            <div className="mt-3 p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-start gap-2 text-2xs text-emerald-700">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
              <span>
                We don&apos;t store your data with us. Everything remains private on your own device.
              </span>
            </div>

            <div className="mt-4 space-y-2">
              <button
                type="button"
                onClick={handleExportExcel}
                disabled={holdings.length === 0}
                className="w-full px-4 py-2.5 text-xs font-semibold text-paper bg-ink hover:bg-ink/90 disabled:opacity-45 disabled:cursor-not-allowed rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Save Portfolio as Excel (.xlsx)
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={holdings.length === 0}
                  className="px-3 py-2 text-xs font-medium text-ink bg-mist border border-slate-700 hover:border-ink/40 disabled:opacity-45 disabled:cursor-not-allowed rounded-lg transition-colors flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-debt" />
                  Export .csv
                </button>
                <button
                  type="button"
                  onClick={handleExportPortfolio}
                  disabled={holdings.length === 0}
                  className="px-3 py-2 text-xs font-medium text-ink bg-mist border border-slate-700 hover:border-ink/40 disabled:opacity-45 disabled:cursor-not-allowed rounded-lg transition-colors flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-ink/70" />
                  Export .json
                </button>
              </div>

              <button
                type="button"
                onClick={handleExportPdf}
                disabled={holdings.length === 0}
                className="w-full px-4 py-2.5 text-xs font-medium text-ink bg-mist border border-slate-700 hover:border-rose-500/70 disabled:opacity-45 disabled:cursor-not-allowed rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                <FileText className="w-3.5 h-3.5 text-rose-600" />
                Export Printable PDF Report (.pdf)
              </button>

              <button
                type="button"
                onClick={() => restoreInputRef.current?.click()}
                className="w-full px-4 py-2.5 text-xs font-medium text-ink bg-mist border border-slate-700 hover:border-emerald-500/70 rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                <Upload className="w-3.5 h-3.5 text-emerald-700" />
                Re-import Saved (.xlsx / .csv / .json)
              </button>

              <button
                type="button"
                onClick={handleStartBlank}
                className="w-full px-4 py-2.5 text-xs font-medium text-ink bg-mist border border-slate-700 hover:border-emerald-500 rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                Clear All & Start Blank (0 Holdings)
              </button>

              <button
                type="button"
                onClick={handleResetToSample}
                className="w-full px-4 py-2.5 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset to Sample Portfolio
              </button>
            </div>

            {restoreError && (
              <p className="mt-3 text-2xs text-rose-700 bg-rose-500/10 border border-rose-500/40 rounded-lg px-3 py-2">
                {restoreError}
              </p>
            )}

            <div className="mt-5 pt-4 border-t border-slate-700 flex items-center justify-end">
              <button
                type="button"
                onClick={() => {
                  setIsResetConfirmOpen(false);
                  setRestoreError('');
                }}
                className="px-4 py-2 text-xs font-medium text-ink/70 hover:text-ink transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <OnboardingIntentPicker open={intentPickerOpen} onPick={handlePickIntent} />
      <OnboardingGoalsStep
        open={goalsStepOpen}
        hasHoldings={holdings.length > 0}
        onSubmit={handleGoalsStepSubmit}
        onSkip={handleGoalsStepSkip}
      />

      <PortfolioHistoryModal
        isOpen={isHistoryOpen}
        history={history}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onClear={() => {
          const storage = windowLocalStorageAdapter();
          if (storage) clearHistory(storage);
          setHistory(EMPTY_HISTORY);
        }}
        onClose={() => setIsHistoryOpen(false)}
      />

      <OnboardingTour
        isOpen={isTourOpen}
        onClose={handleCloseTour}
        onEnsureOverviewTab={() => setActiveTab('overview')}
        startedFromScratch={welcomeChoice === 'scratch'}
      />

      <PortfolioChatDrawer
        holdings={holdings}
        portfolioMode={portfolioMode}
        profileName={currentProfile.name}
        onAddHolding={handleAddHolding}
        onUpdateHolding={handleUpdateHolding}
        onDeleteHolding={handleDeleteHolding}
        onReplaceHoldings={(nextHoldings) => {
          mutateActive((p) => ({ ...p, holdings: nextHoldings, profileId: 'custom' }), 'Chat update');
        }}
        onAppendHoldings={handleImportHoldings}
        onNavigateToTab={setActiveTab}
        onStartBlank={handleStartBlank}
        onResetToSample={handleResetToSample}
        onExportExcel={handleExportExcel}
        onExportCsv={handleExportCsv}
        onExportPdf={handleExportPdf}
        onExportJson={handleExportPortfolio}
        onRebalanceHoldingById={(holdingId) => {
          setRebalanceSourceId(holdingId);
          setActiveTab('rebalance');
        }}
        onOpenEditModal={openEditModal}
        onOpenAddModal={openAddModal}
        onRequestImport={(file) => openImportAssistant('holdings', 'chat')}
      />
    </div>
  );
}
