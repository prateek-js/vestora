import React from 'react';
import { Lightbulb, X, ArrowRight, CheckCircle2 } from 'lucide-react';
import type { FirstInsight } from '../utils/firstInsight';

interface FirstInsightCardProps {
  insight: FirstInsight | null;
  /** True once this portfolio's insight has been shown (fingerprint-bound). */
  seen: boolean;
  onOpenTarget: (insight: FirstInsight) => void;
  /** Marks the insight seen for the current portfolio fingerprint. */
  onMarkSeen: () => void;
}

/**
 * One guided result after a portfolio review (Task 7). Shows once per
 * portfolio fingerprint; a new portfolio brings a new insight. Sample mode
 * never renders it (the caller decides). The existing multi-insight sections
 * below the ledger remain untouched.
 */
export const FirstInsightCard: React.FC<FirstInsightCardProps> = ({
  insight,
  seen,
  onOpenTarget,
  onMarkSeen,
}) => {
  if (!insight || seen) {
    if (insight && seen) {
      // Quiet confirmation row keeps the section anchored without interruption.
      return (
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-800">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{insight.title} — reviewed.</span>
          </div>
        </div>
      );
    }
    return null;
  }

  return (
    <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8">
      <div
        className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 flex items-start justify-between gap-3"
        role="status"
      >
        <div className="flex items-start gap-3 min-w-0">
          <span className="w-8 h-8 rounded-lg bg-paper border border-amber-500/40 flex items-center justify-center shrink-0">
            <Lightbulb className="w-4 h-4 text-amber-700" />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-ink">{insight.title}</h3>
            <p className="text-xs text-ink/70 mt-0.5 leading-relaxed">{insight.description}</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onOpenTarget(insight)}
            className="px-3 py-1.5 text-xs font-semibold text-paper bg-ink hover:bg-ink/90 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <span>Open</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onMarkSeen}
            className="p-1.5 text-ink/60 hover:text-ink rounded-lg hover:bg-ink/5 transition-colors"
            aria-label="Dismiss this insight"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
