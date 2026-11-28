import React, { useMemo, useRef, useState } from 'react';
import { X, CalendarPlus, ShieldCheck, AlertTriangle } from 'lucide-react';
import type { Holding } from '../types/wealth';
import { buildMaturityCalendar, DEFAULT_REMINDER_OFFSETS } from '../utils/calendarExport';
import { useDialogA11y } from '../utils/dialogA11y';

interface MaturityReminderModalProps {
  isOpen: boolean;
  holdings: Holding[];
  onClose: () => void;
  /** Called with the .ics content when the visitor confirms the download. */
  onDownload: (ics: string) => void;
}

const OFFSET_CHOICES = [
  { days: 30, label: '30 days before' },
  { days: 14, label: '14 days before' },
  { days: 7, label: 'A week before' },
  { days: 1, label: 'The day before' },
  { days: 0, label: 'On the day' },
];

/**
 * Maturity reminder export (Task 9): pick offsets, download a private .ics.
 * The calendar provider — not Vestora — delivers the reminders; importing
 * the file into a cloud calendar shares its (already generic) content with
 * that provider. Disclosed in the dialog.
 */
export const MaturityReminderModal: React.FC<MaturityReminderModalProps> = ({
  isOpen,
  holdings,
  onClose,
  onDownload,
}) => {
  const [selected, setSelected] = useState<number[]>(DEFAULT_REMINDER_OFFSETS);
  const dialogRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useDialogA11y({ open: isOpen, dialogRef, initialFocusRef: headingRef, onEscape: onClose });

  const upcoming = useMemo(
    () =>
      holdings.filter((h) => h.maturityDate).sort((a, b) => ((a.maturityDate ?? '') < (b.maturityDate ?? '') ? -1 : 1)),
    [holdings]
  );

  if (!isOpen) return null;

  const toggle = (days: number) => {
    setSelected((prev) =>
      prev.includes(days) ? prev.filter((d) => d !== days) : [...prev, days].sort((a, b) => b - a)
    );
  };

  const ics = buildMaturityCalendar(upcoming, selected, new Date().toISOString().slice(0, 10));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reminder-modal-heading"
    >
      <div
        ref={dialogRef}
        className="bg-paper border border-slate-700 rounded-xl w-full max-w-md shadow-ink/10 shadow-2xl p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <h2
            id="reminder-modal-heading"
            ref={headingRef}
            tabIndex={-1}
            className="text-base font-bold text-ink tracking-tight outline-none"
          >
            Export maturity reminders
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reminder export"
            className="text-ink/70 hover:text-ink p-1 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="mt-2 text-xs text-ink/70 leading-relaxed">
          {upcoming.length === 0
            ? 'No holdings with maturity dates yet — add or fix dates on your deposits and bonds first.'
            : `Create calendar reminders for ${upcoming.length} holding${upcoming.length === 1 ? '' : 's'} with a maturity date. Choose when you want to be reminded:`}
        </p>

        {upcoming.length > 0 && (
          <>
            <div className="mt-4 space-y-1.5" role="group" aria-label="Reminder timing">
              {OFFSET_CHOICES.map(({ days, label }) => (
                <label
                  key={days}
                  className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-xs cursor-pointer transition-colors ${
                    selected.includes(days)
                      ? 'border-emerald-500/50 bg-emerald-500/10 text-ink'
                      : 'border-slate-700 bg-mist text-ink/70 hover:border-ink/40'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={selected.includes(days)}
                    onChange={() => toggle(days)}
                    className="accent-emerald-700"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>

            <div className="mt-4 p-3 rounded-lg bg-mist border border-slate-700 flex items-start gap-2 text-2xs text-ink/70">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
              <span>
                The calendar file contains only generic titles and dates — no balances, institutions, or account details.
                Importing it into a cloud calendar (Google, Outlook…) shares that file with the provider; a local calendar app
                keeps it on your device.
              </span>
            </div>
            <div className="mt-2 p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-start gap-2 text-2xs text-amber-700">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>
                Reminders come from your calendar app, not from Vestora — the app itself cannot notify you in the background.
              </span>
            </div>
          </>
        )}

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-ink/70 hover:text-ink transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={upcoming.length === 0}
            onClick={() => onDownload(ics)}
            className="px-4 py-2 text-xs font-semibold text-paper bg-ink hover:bg-ink/90 disabled:opacity-45 rounded-lg transition-colors inline-flex items-center gap-1.5"
          >
            <CalendarPlus className="w-3.5 h-3.5" />
            <span>Download .ics</span>
          </button>
        </div>
      </div>
    </div>
  );
};
