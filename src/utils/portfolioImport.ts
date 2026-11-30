import type { ImportPreview, ImportIntent, ImportStrategy } from '../types/portfolioImport';
import type { PortfolioState } from '../types/portfolioWorkspace';
import { parsePortfolioExport, type RestoreResult } from './backupRestore';
import { importExcelBuffer, importStatement } from './statementImport';
import { dedupeHoldingIds, validateHolding } from './holdingValidation';
import { withDerivedMaturity } from './maturity';

/**
 * Shared import domain: parse files into previews (pure, never saves) and
 * commit previews into a PortfolioState (pure, returns new state).
 *
 * Every entry point — welcome, toolbar, ledger, demo, chat — routes through
 * parsePortfolioFile so equivalent files parse identically everywhere, and
 * through applyImport so commit semantics (replace/append, prepayment
 * handling, ID collision repair) are defined exactly once.
 */

const EXCEL_EXTENSIONS = /\.(xlsx|xls|xlsm|xlsb|ods)$/i;
const TEXT_EXTENSIONS = /\.(csv|tsv|txt)$/i;

/** Parses a Vestora JSON backup (any past version) into a preview. */
export function parsePortfolioJson(jsonText: string): ImportPreview {
  const result: RestoreResult = parsePortfolioExport(jsonText);
  return {
    holdings: result.holdings,
    prepayments: result.prepayments,
    ...(result.goals ? { goals: result.goals } : {}),
    sourceFormat: 'json',
    skipped: [],
    warnings: [],
  };
}

/** Parses CSV/TSV text into a preview. */
export function parsePortfolioText(text: string): ImportPreview {
  const result = importStatement(text);
  return {
    holdings: result.holdings,
    sourceFormat: 'text',
    skipped: result.skipped,
    warnings: result.skipped.length > 0 ? [`${result.skipped.length} row(s) skipped`] : [],
    reviewRows: result.reviewRows,
  };
}

/** Parses an Excel workbook buffer into a preview. */
export function parsePortfolioWorkbook(buffer: ArrayBuffer): ImportPreview {
  const result = importExcelBuffer(buffer);
  return {
    holdings: result.parsed.holdings,
    sourceFormat: 'workbook',
    skipped: result.parsed.skipped,
    warnings: result.parsed.skipped.length > 0 ? [`${result.parsed.skipped.length} row(s) skipped`] : [],
    reviewRows: result.parsed.reviewRows,
  };
}

/**
 * Parses a user-selected file into a preview. Never writes storage, never
 * mutates any portfolio. Throws Error with a user-readable message on
 * unusable input.
 */
export async function parsePortfolioFile(file: File, intent: ImportIntent): Promise<ImportPreview> {
  const name = file.name.toLowerCase();

  if (/\.json$/i.test(name) || file.type === 'application/json') {
    // Restore intent for JSON backups; a .json picked under 'holdings' intent
    // is still a Vestora backup — parse it as one rather than as CSV text.
    const text = await file.text();
    return parsePortfolioJson(text);
  }

  if (EXCEL_EXTENSIONS.test(name)) {
    const buffer = await file.arrayBuffer();
    return parsePortfolioWorkbook(buffer);
  }

  if (TEXT_EXTENSIONS.test(name) || file.type === 'text/csv' || file.type === 'text/plain') {
    const text = await file.text();
    return parsePortfolioText(text);
  }

  throw new Error('Use an Excel (.xlsx), CSV, or Vestora JSON backup file. PDFs are not supported — export your statement as Excel or CSV first.');
}

/**
 * Commits a validated preview into a new PortfolioState. Pure: returns a new
 * state, never mutates `current`.
 *
 * - replace: holdings become exactly the preview's (validated, ID-repaired).
 *   Ordinary holdings imports reset prepayments (they describe loan history
 *   tied to the old ledger). A complete JSON restore carries its validated
 *   prepayments forward.
 * - append: preview holdings are prepended; existing prepayments retained;
 *   backup prepayments are never appended (prepayment history is not
 *   additive).
 */
export function applyImport(
  current: PortfolioState,
  preview: ImportPreview,
  strategy: ImportStrategy
): PortfolioState {
  const invalid = preview.holdings.filter((h) => !validateHolding(h).valid);
  if (invalid.length > 0) {
    throw new Error(
      `${invalid.length} row(s) failed validation (first: ${invalid[0].name || 'unnamed'}). Repair or exclude them before applying.`
    );
  }

  const cleaned = dedupeHoldingIds(preview.holdings.map((h) => withDerivedMaturity(h)));

  if (strategy === 'append') {
    return {
      profileId: 'custom',
      holdings: [...cleaned, ...current.holdings],
      prepayments: current.prepayments,
    };
  }

  const restoredPrepayments = Array.isArray(preview.prepayments)
    ? preview.prepayments.filter((p) => typeof p?.id === 'string' && typeof p?.amountInBase === 'number')
    : [];

  return {
    profileId: 'custom',
    holdings: cleaned,
    prepayments: restoredPrepayments,
  };
}
