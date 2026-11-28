import { CurrencyCode, DebtPrepaymentRecord, Holding } from '../types/wealth';
import { withDerivedMaturity } from './maturity';
import { renormaliseHolding, renormalisePrepayment } from './portfolioStorage';

/**
 * Portable JSON snapshot of the ledger. Vestora's only database is this
 * browser's localStorage, so the export file doubles as backup and a way to
 * move a portfolio between browsers or devices.
 */

const EXPORT_VERSION = 2;

export interface PortfolioExport {
  app: 'vestora';
  version: typeof EXPORT_VERSION;
  exportedAt: string;
  profileId: string;
  /** Present in older exports; every holding is INR now, so new exports omit it. */
  baseCurrency?: CurrencyCode;
  holdings: Holding[];
  /** Version 2: recorded home-loan prepayment history, so a backup is complete. */
  prepayments?: DebtPrepaymentRecord[];
}

export function buildExport(
  profileId: string,
  holdings: Holding[],
  extras?: { prepayments?: DebtPrepaymentRecord[] }
): PortfolioExport {
  const prepayments = extras?.prepayments ?? [];
  return {
    app: 'vestora',
    version: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    profileId,
    holdings,
    ...(prepayments.length > 0 ? { prepayments } : {}),
  };
}

export function downloadPortfolioExport(exportData: PortfolioExport): void {
  const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `vestora-portfolio-${exportData.exportedAt.slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export interface RestoreResult {
  baseCurrency: CurrencyCode | null;
  profileId: string | null;
  holdings: Holding[];
  /** Version-2 backups only; version-1 restores leave this undefined. */
  prepayments?: DebtPrepaymentRecord[];
}

/**
 * Parses and validates a previously exported file. Maturity fields are
 * recomputed on import so a snapshot restored months later reflects the
 * calendar. Holdings saved before Vestora was INR-only re-denominate to INR
 * at the pinned rate; the restored state is always INR (the exported
 * `baseCurrency` field stays for backward compatibility but is reported as
 * 'INR'). Version-2 backups additionally restore recorded prepayments.
 * Throws with a user-readable message on invalid files, including files
 * written by a newer app version.
 */
export function parsePortfolioExport(jsonText: string): RestoreResult {
  let data: PortfolioExport;
  try {
    data = JSON.parse(jsonText) as PortfolioExport;
  } catch {
    throw new Error('Not a valid JSON file.');
  }

  if (data.app !== 'vestora' || !Array.isArray(data.holdings)) {
    throw new Error('This file was not exported by Vestora.');
  }

  if (typeof data.version === 'number' && data.version > EXPORT_VERSION) {
    throw new Error(
      `This backup was written by a newer version of Vestora (file version ${data.version}, supported ${EXPORT_VERSION}). Update the app, then try again.`
    );
  }

  const holdings = data.holdings
    .filter((h) => h && typeof h.id === 'string' && typeof h.name === 'string' && typeof h.currentValue === 'number')
    .map((h) => withDerivedMaturity(renormaliseHolding(h)));

  if (holdings.length === 0) {
    throw new Error('The export contains no recognizable holdings.');
  }

  const prepayments = Array.isArray(data.prepayments)
    ? data.prepayments.filter(
        (p) =>
          p &&
          typeof p.id === 'string' &&
          typeof p.date === 'string' &&
          typeof p.amountInBase === 'number'
      )
    : undefined;

  return {
    baseCurrency: 'INR',
    profileId: data.profileId ?? null,
    holdings,
    ...(prepayments && prepayments.length > 0
      ? { prepayments: prepayments.map(renormalisePrepayment) }
      : {}),
  };
}
