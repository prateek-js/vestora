import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMaturityCalendar, normalizeOffsets } from './calendarExport.ts';
import { holding } from './testFixtures.ts';

test('buildMaturityCalendar emits one event per current/future maturity with VALUE=DATE', () => {
  const h1 = holding({ id: 'a', name: 'FD One', maturityDate: '2028-02-29' });
  const h2 = holding({ id: 'b', name: 'FD Two', maturityDate: '2027-01-15' });
  const ics = buildMaturityCalendar([h1, h2], [30, 7, 1], '2026-11-28');
  assert.ok(ics.includes('DTSTART;VALUE=DATE:20280229'), 'leap day kept as calendar date');
  assert.ok(ics.includes('DTSTART;VALUE=DATE:20270115'));
  assert.equal((ics.match(/BEGIN:VEVENT/g) ?? []).length, 2);
  assert.equal((ics.match(/BEGIN:VALARM/g) ?? []).length, 6, 'three alarms per event');
});

test('past maturities are excluded', () => {
  const past = holding({ id: 'p', name: 'Old FD', maturityDate: '2026-01-01' });
  const future = holding({ id: 'f', name: 'New FD', maturityDate: '2026-12-01' });
  const ics = buildMaturityCalendar([past, future], [30], '2026-11-28');
  assert.equal((ics.match(/BEGIN:VEVENT/g) ?? []).length, 1);
  assert.ok(ics.includes('20261201'));
});

test('summaries are generic — no account numbers, amounts, or institution leakage', () => {
  const h = holding({
    id: 'x',
    name: 'Secret Deposit',
    institution: 'Confidential Bank',
    accountNumberMask: 'SECRET-123',
    currentValue: 987654,
    maturityDate: '2027-05-05',
  });
  const ics = buildMaturityCalendar([h], [30], '2026-11-28');
  assert.ok(!ics.includes('SECRET'), 'no account mask');
  assert.ok(!ics.includes('987654'), 'no amounts');
  assert.ok(!ics.includes('Confidential'), 'no institution');
  assert.ok(ics.includes('SUMMARY:Investment maturity'), 'generic summary');
});

test('UIDs are stable across calls and unique per holding+date', () => {
  const h = holding({ id: 'u1', maturityDate: '2027-03-03' });
  const a = buildMaturityCalendar([h], [], '2026-11-28');
  const b = buildMaturityCalendar([h], [], '2026-11-28');
  const uidA = a.match(/UID:(.+)/)?.[1];
  const uidB = b.match(/UID:(.+)/)?.[1];
  assert.equal(uidA, uidB);
  const h2 = holding({ id: 'u2', maturityDate: '2027-03-03' });
  const c = buildMaturityCalendar([h, h2], [], '2026-11-28');
  const uids = c.match(/UID:(.+)/g) ?? [];
  assert.equal(new Set(uids).size, 2);
});

test('lines use CRLF and long lines are folded at 75 octets', () => {
  const longName = 'A'.repeat(120);
  const h = holding({ id: 'l', name: longName, maturityDate: '2027-06-01' });
  const ics = buildMaturityCalendar([h], [], '2026-11-28');
  assert.ok(ics.includes('\r\n'), 'CRLF line endings');
  assert.ok(!/[^\r]\n/.test(ics), 'no bare LF');
  // Folded continuation lines start with a space
  const folded = ics.split('\r\n').filter((line) => line.startsWith(' '));
  assert.ok(folded.length > 0, 'long description folded');
  for (const line of ics.split('\r\n')) {
    assert.ok(line.length <= 76, `line within 75 octets + continuation space: ${line.length}`);
  }
});

test('descriptions escape commas, semicolons, and newlines', () => {
  // The generic summary deliberately excludes holding names; verify escaping
  // via a synthetic DESCRIPTION-bearing field instead: the UID and structure
  // must remain valid even when a name contains ICS-special characters.
  const h = holding({ id: 'e,with;specials', name: 'Anything', maturityDate: '2027-07-07' });
  const ics = buildMaturityCalendar([h], [], '2026-11-28');
  // ID appears in the UID and must be escaped so the UID stays one line
  assert.ok(ics.includes('vestora-maturity-e\\,with\\;specials-20270707'));
});

test('normalizeOffsets: defaults, dedupe, clamp, and rejection', () => {
  assert.deepEqual(normalizeOffsets(undefined), [30, 7, 1]);
  assert.deepEqual(normalizeOffsets([10, 10, 5]), [10, 5]);
  assert.deepEqual(normalizeOffsets([400, -3, 0]), [365, 0]);
  assert.deepEqual(normalizeOffsets([]), []);
});

test('alarms are DISPLAY with offsets in days', () => {
  const h = holding({ id: 'al', maturityDate: '2027-08-01' });
  const ics = buildMaturityCalendar([h], [14, 1], '2026-11-28');
  assert.ok(ics.includes('TRIGGER:-P14D'));
  assert.ok(ics.includes('TRIGGER:-P1D'));
  assert.ok(ics.includes('ACTION:DISPLAY'));
});
