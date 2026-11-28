import type { Holding } from '../types/wealth';

/**
 * Maturity calendar export (Task 9): one all-day event per current/future
 * maturity with DISPLAY alarms at visitor-chosen day offsets. Privacy-safe:
 * summaries are generic; no institution names, account references, or
 * amounts leave the app. The calendar provider — not Vestora — delivers
 * reminders; importing into a cloud calendar shares the file's content with
 * that provider (the UI discloses this).
 */

export const DEFAULT_REMINDER_OFFSETS: number[] = [30, 7, 1];
export const MAX_OFFSET_DAYS = 365;

/** Dedupes, clamps to 0..365, and orders offsets descending; null-safe default. */
export function normalizeOffsets(offsets: number[] | undefined): number[] {
  const source = offsets ?? DEFAULT_REMINDER_OFFSETS;
  return [...new Set(
    source
      .filter((n) => typeof n === 'number' && Number.isFinite(n))
      .map((n) => Math.max(0, Math.min(MAX_OFFSET_DAYS, Math.round(n))))
  )].sort((a, b) => b - a);
}

/** ICS text escaping for safe commas, semicolons, and newlines. */
function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

/** Folds a content line at 75 octets with a leading space on continuations. */
function foldLine(line: string): string {
  const folded: string[] = [];
  let rest = line;
  while (rest.length > 75) {
    folded.push(rest.slice(0, 75));
    rest = ` ${rest.slice(75)}`;
  }
  folded.push(rest);
  return folded.join('\r\n');
}

/** UTC YYYYMMDD from a calendar-date string (no timezone conversion). */
function icsDate(isoDate: string): string {
  return isoDate.replaceAll('-', '');
}

function alarmBlock(offsetDays: number, dtStamp: string): string[] {
  const trigger = offsetDays === 0 ? 'TRIGGER:P0D' : `TRIGGER:-P${offsetDays}D`;
  return [
    'BEGIN:VALARM',
    `DTSTAMP:${dtStamp}`,
    'ACTION:DISPLAY',
    'DESCRIPTION:Investment maturity reminder',
    trigger,
    'END:VALARM',
  ];
}

/**
 * Builds the .ics content. Deterministic for identical inputs; UIDs derive
 * from the holding ID and maturity date so re-exports update the same
 * events instead of duplicating them.
 */
export function buildMaturityCalendar(holdings: Holding[], offsets: number[] | undefined, today: string): string {
  const reminderOffsets = normalizeOffsets(offsets);
  const dtStamp = `${icsDate(today)}T000000Z`;

  const upcoming = holdings
    .filter((h) => h.maturityDate && h.maturityDate >= today)
    .sort((a, b) => (a.maturityDate! < b.maturityDate! ? -1 : 1));

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Vestora//Maturity Reminders//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];

  for (const h of upcoming) {
    const uid = `vestora-maturity-${escapeIcsText(h.id)}-${icsDate(h.maturityDate!)}@vestorawealths.app`;
    lines.push('BEGIN:VEVENT');
    lines.push(foldLine(`UID:${uid}`));
    lines.push(`DTSTAMP:${dtStamp}`);
    lines.push(`DTSTART;VALUE=DATE:${icsDate(h.maturityDate!)}`);
    lines.push(`DTEND;VALUE=DATE:${icsDate(h.maturityDate!)}`);
    lines.push(foldLine('SUMMARY:Investment maturity'));
    lines.push(
      foldLine(
        `DESCRIPTION:An investment in your Vestora portfolio matures today. Open Vestora to compare reinvestment options.`
      )
    );
    for (const offset of reminderOffsets) {
      lines.push(...alarmBlock(offset, dtStamp));
    }
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}
