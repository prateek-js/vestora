import React, { useState, useEffect } from 'react';
import { trackEvent } from '../utils/analytics';
import type { AppTab } from '../utils/tabRouting';
import { VestoraLogo } from './VestoraLogo';
import { MakerTriggerButton } from './ContactMaker';
import { WorkspaceSwitcher } from './WorkspaceSwitcher';
import {
  ChevronDown,
  Compass,
  Download,
  FileSpreadsheet,
  FileText,
  HelpCircle,
  History,
  Plus,
  Redo2,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Undo2,
  Upload,
} from 'lucide-react';

const TAB_NAMES: Record<AppTab, string> = {
  overview: 'Overview & Ledger',
  goals: 'Goal-Based Planning',
  rebalance: 'Rebalance & Market',
  radar: 'Maturity Radar',
  tax: 'Tax & Diversification',
  simulator: 'Macro Stress Lab',
};

const NAV_TABS: Array<{ id: AppTab; label: string; shortLabel?: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'goals', label: 'Goals' },
  { id: 'rebalance', label: 'Rebalance' },
  { id: 'radar', label: 'Maturity Radar', shortLabel: 'Radar' },
  { id: 'tax', label: 'Tax & Audit', shortLabel: 'Tax' },
  { id: 'simulator', label: 'Stress Lab', shortLabel: 'Stress' },
];

interface NavbarProps {
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  onOpenAddModal: () => void;
  onOpenUploadModal: () => void;
  onOpenValidateModal: () => void;
  onOpenNavRefresh: () => void;
  holdingsCount: number;
  onExportExcel: () => void;
  onExportCsv: () => void;
  onExportPdf: () => void;
  onExportJson: () => void;
  onTriggerRestore: () => void;
  onStartTour: () => void;
  onChangeIntent: () => void;
  maturedCount: number;
  onResetToSample: () => void;
  onOpenContact: () => void;
  /** Active data slot (Task 5 sandbox). */
  workspaceActive: 'sample' | 'personal';
  hasPersonalPortfolio: boolean;
  onSwitchWorkspace: (target: 'sample' | 'personal') => void;
  /** Recovery history (Task 12). */
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onOpenHistory: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  holdingsCount,
  onOpenAddModal,
  onOpenUploadModal,
  onOpenValidateModal,
  onOpenNavRefresh,
  onExportExcel,
  onExportCsv,
  onExportPdf,
  onExportJson,
  onTriggerRestore,
  onStartTour,
  onChangeIntent,
  maturedCount,
  onResetToSample,
  onOpenContact,
  workspaceActive,
  hasPersonalPortfolio,
  onSwitchWorkspace,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onOpenHistory,
}) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const handleTabChange = (tab: AppTab) => {
    setIsMenuOpen(false);
    setActiveTab(tab);
    trackEvent('tab_viewed', { tab: TAB_NAMES[tab] });
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <header className="border-b border-ink/10 bg-mist sticky top-0 z-40 w-full">
      {/* Row 1: Brand + Workspace Context on left, Utility & Primary Actions on right */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14 gap-2 sm:gap-3 min-w-0">
          {/* Left: Brand Wordmark + Active Workspace Switcher */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => handleTabChange('overview')}
              className="flex items-center gap-1.5 sm:gap-2 shrink-0 text-left"
            >
              <VestoraLogo size={26} />
              <span className="font-display text-base sm:text-lg font-semibold tracking-tight text-ink whitespace-nowrap">
                Vestora
              </span>
            </button>

            <span aria-hidden="true" className="hidden sm:block h-5 w-px bg-ink/15 shrink-0" />

            <WorkspaceSwitcher
              active={workspaceActive}
              hasPersonal={hasPersonalPortfolio}
              onSwitch={onSwitchWorkspace}
            />
          </div>

          {/* Right: Compact Action Cluster (never overflows container width) */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Recovery history: undo / redo / list (shown inline on lg+, inside Menu below lg) */}
            <div
              className="hidden lg:flex items-center gap-0.5 rounded-lg border border-ink/10 bg-paper/75 p-0.5 shrink-0"
              role="group"
              aria-label="Undo and redo"
            >
              <button
                type="button"
                onClick={onUndo}
                disabled={!canUndo}
                aria-label="Undo last change"
                title="Undo last change"
                className="p-1.5 text-ink/70 hover:text-ink disabled:opacity-35 disabled:cursor-not-allowed rounded-md hover:bg-ink/5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onRedo}
                disabled={!canRedo}
                aria-label="Redo change"
                title="Redo change"
                className="p-1.5 text-ink/70 hover:text-ink disabled:opacity-35 disabled:cursor-not-allowed rounded-md hover:bg-ink/5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onOpenHistory}
                aria-label="Recent changes"
                title="Recent changes (undo/redo history)"
                className="p-1.5 text-ink/70 hover:text-ink rounded-md hover:bg-ink/5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
              >
                <History className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Guided tour link (shown inline on lg+, inside Menu below lg) */}
            <a
              href="/demo/"
              className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-emerald-700 bg-paper hover:bg-ink/5 border border-level/50 rounded-lg transition-colors whitespace-nowrap shrink-0"
              aria-label="New here? Take the tour"
              title="A 2-minute walk-through with a sample portfolio — the full app is one click away"
            >
              <Compass className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <span className="hidden xl:inline">Take the tour</span>
              <span className="xl:hidden">Tour</span>
            </a>

            {/* Prominent Direct-to-Maker trigger */}
            <MakerTriggerButton onClick={onOpenContact} variant="app" />

            {/* Consolidated Save/Export, Import & Data Tools Menu */}
            <div className="relative" data-tour="export-menu">
              <button
                type="button"
                onClick={() => setIsMenuOpen((prev) => !prev)}
                className={`px-2 sm:px-2.5 py-1.5 text-xs font-medium border rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  isMenuOpen
                    ? 'bg-ink border-ink text-paper'
                    : 'bg-paper border-slate-700 text-ink hover:bg-ink/5 hover:border-ink/40'
                }`}
                title="Save/Export, Import & Tools"
                aria-label="Tools and Export Menu"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                <span className="hidden sm:inline">Menu</span>
                <ChevronDown className="hidden sm:inline w-3 h-3 opacity-75 shrink-0" />
              </button>

              {isMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setIsMenuOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] bg-paper border border-slate-700 rounded-xl shadow-ink/10 shadow-lg p-3 z-50 text-ink space-y-3 max-h-[82vh] overflow-y-auto text-xs">
                    {/* Save & Restore */}
                    <div className="space-y-1 pb-2.5 border-b border-slate-700">
                      <div className="px-1 pb-1 text-2xs font-medium text-ink/70 flex items-center justify-between">
                        <span>Save &amp; Restore</span>
                        <span className="font-mono text-emerald-700">{holdingsCount} holdings</span>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          disabled={holdingsCount === 0}
                          onClick={() => {
                            setIsMenuOpen(false);
                            onExportExcel();
                          }}
                          className="px-2.5 py-2 text-left rounded-lg bg-mist hover:bg-ink/5 border border-slate-700 disabled:opacity-45 text-ink transition-colors flex items-center gap-2"
                        >
                          <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                          <span className="font-medium text-xs">Excel (.xlsx)</span>
                        </button>
                        <button
                          type="button"
                          disabled={holdingsCount === 0}
                          onClick={() => {
                            setIsMenuOpen(false);
                            onExportCsv();
                          }}
                          className="px-2.5 py-2 text-left rounded-lg bg-mist hover:bg-ink/5 border border-slate-700 disabled:opacity-45 text-ink transition-colors flex items-center gap-2"
                        >
                          <Download className="w-3.5 h-3.5 text-debt shrink-0" />
                          <span className="font-medium text-xs">CSV (.csv)</span>
                        </button>
                        <button
                          type="button"
                          disabled={holdingsCount === 0}
                          onClick={() => {
                            setIsMenuOpen(false);
                            onExportPdf();
                          }}
                          className="px-2.5 py-2 text-left rounded-lg bg-mist hover:bg-ink/5 border border-slate-700 disabled:opacity-45 text-ink transition-colors flex items-center gap-2"
                        >
                          <FileText className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                          <span className="font-medium text-xs">PDF Report</span>
                        </button>
                        <button
                          type="button"
                          disabled={holdingsCount === 0}
                          onClick={() => {
                            setIsMenuOpen(false);
                            onExportJson();
                          }}
                          className="px-2.5 py-2 text-left rounded-lg bg-mist hover:bg-ink/5 border border-slate-700 disabled:opacity-45 text-ink transition-colors flex items-center gap-2"
                        >
                          <Download className="w-3.5 h-3.5 text-ink/70 shrink-0" />
                          <span className="font-medium text-xs">JSON</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setIsMenuOpen(false);
                          onTriggerRestore();
                        }}
                        className="w-full mt-1 px-2.5 py-2 text-left rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 hover:text-emerald-800 border border-emerald-500/40 text-emerald-700 transition-colors flex items-center gap-2"
                      >
                        <Upload className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                        <span>Restore Earlier Export (.xlsx / .csv / .json)</span>
                      </button>
                    </div>

                    {/* Compact viewport undo/redo/history */}
                    <div className="lg:hidden pb-2 border-b border-slate-700 flex items-center justify-between gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setIsMenuOpen(false);
                          onUndo();
                        }}
                        disabled={!canUndo}
                        className="flex-1 px-2 py-1.5 rounded-lg bg-mist border border-slate-700 disabled:opacity-40 text-ink inline-flex items-center justify-center gap-1"
                      >
                        <Undo2 className="w-3.5 h-3.5" />
                        <span>Undo</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsMenuOpen(false);
                          onRedo();
                        }}
                        disabled={!canRedo}
                        className="flex-1 px-2 py-1.5 rounded-lg bg-mist border border-slate-700 disabled:opacity-40 text-ink inline-flex items-center justify-center gap-1"
                      >
                        <Redo2 className="w-3.5 h-3.5" />
                        <span>Redo</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsMenuOpen(false);
                          onOpenHistory();
                        }}
                        className="flex-1 px-2 py-1.5 rounded-lg bg-mist border border-slate-700 text-ink inline-flex items-center justify-center gap-1"
                      >
                        <History className="w-3.5 h-3.5" />
                        <span>History</span>
                      </button>
                    </div>

                    {/* Portfolio Data Tools */}
                    <div className="space-y-1">
                      <button
                        type="button"
                        onClick={() => {
                          setIsMenuOpen(false);
                          onOpenValidateModal();
                        }}
                        className="w-full px-2.5 py-1.5 text-left rounded-lg hover:bg-ink/5 text-ink transition-colors flex items-center gap-2"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                        <span>Validate / Build Portfolio</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsMenuOpen(false);
                          onOpenNavRefresh();
                        }}
                        className="w-full px-2.5 py-1.5 text-left rounded-lg hover:bg-ink/5 text-ink transition-colors flex items-center gap-2"
                      >
                        <RefreshCw className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                        <span>Refresh Live AMFI NAVs</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsMenuOpen(false);
                          onOpenUploadModal();
                        }}
                        className="w-full px-2.5 py-1.5 text-left rounded-lg hover:bg-ink/5 text-ink transition-colors flex items-center gap-2"
                      >
                        <Upload className="w-3.5 h-3.5 text-debt shrink-0" />
                        <span>Import Excel / CAS / CSV</span>
                      </button>

                      <a
                        href="/demo/"
                        className="lg:hidden w-full px-2.5 py-1.5 text-left rounded-lg hover:bg-ink/5 text-emerald-700 transition-colors flex items-center gap-2"
                      >
                        <Compass className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                        <span>2-Minute Guided Demo</span>
                      </a>

                      <button
                        type="button"
                        onClick={() => {
                          setIsMenuOpen(false);
                          onStartTour();
                        }}
                        className="w-full px-2.5 py-1.5 text-left rounded-lg hover:bg-ink/5 text-ink transition-colors flex items-center gap-2"
                      >
                        <HelpCircle className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                        <span>Interactive Guided Tour</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsMenuOpen(false);
                          onChangeIntent();
                        }}
                        className="w-full px-2.5 py-1.5 text-left rounded-lg hover:bg-ink/5 text-ink transition-colors flex items-center gap-2"
                      >
                        <Compass className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                        <span>Change what brings you here</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsMenuOpen(false);
                          onResetToSample();
                        }}
                        className="w-full px-2.5 py-1.5 text-left rounded-lg hover:bg-ink/5 text-rose-600 transition-colors flex items-center gap-2"
                      >
                        <RotateCcw className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                        <span>Manage Data / Reset Portfolio</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Primary CTA: Add Holding */}
            <button
              type="button"
              onClick={onOpenAddModal}
              className="px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-paper bg-ink rounded-lg hover:bg-ink/90 transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0 active:scale-95"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden md:inline">Add Holding</span>
              <span className="md:hidden">Add</span>
            </button>
          </div>
        </div>
      </div>

      {/* Row 2: Dedicated Single-Line Workspace Navigation Bar */}
      <div className="border-t border-ink/10 bg-mist/95">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <nav
            aria-label="Workspace sections"
            className="flex items-center gap-1 sm:gap-2 overflow-x-auto -mb-px"
          >
            {NAV_TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => handleTabChange(tab.id)}
                  className={`relative px-2.5 sm:px-3.5 py-2.5 text-xs sm:text-sm border-b-2 transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                    isActive
                      ? 'border-ink text-ink font-semibold'
                      : 'border-transparent text-ink/65 hover:text-ink hover:border-ink/25 font-medium'
                  }`}
                >
                  {tab.shortLabel ? (
                    <>
                      <span className="hidden sm:inline">{tab.label}</span>
                      <span className="sm:hidden">{tab.shortLabel}</span>
                    </>
                  ) : (
                    <span>{tab.label}</span>
                  )}
                  {tab.id === 'radar' && maturedCount > 0 && (
                    <span
                      className={`text-2xs font-mono font-semibold ${
                        isActive ? 'text-amber-700' : 'text-ink/65'
                      }`}
                    >
                      ({maturedCount})
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </div>
    </header>
  );
};
