/**
 * Mutual-fund scheme search (Task 15): request-sequenced wrapper around the
 * public mfapi.in fund search. Only the scheme QUERY leaves the device —
 * never holdings, account data, or amounts.
 */

export interface FundScheme {
  schemeCode: number;
  schemeName: string;
}

export const MIN_QUERY_LENGTH = 3;

export interface FundSearchResult {
  /** True when a newer query has superseded this response. */
  stale: boolean;
  results: FundScheme[];
}

export interface FundSearchController {
  search(query: string): Promise<FundSearchResult>;
  invalidate(): void;
}

/**
 * Creates a sequenced search controller. The fetcher is fully injected so
 * tests never touch the network; production passes a mfapi.in-backed
 * function (navRefresh's searchFunds).
 */
export function createFundSearch(
  fetcher: (query: string) => Promise<FundScheme[]>
): FundSearchController {
  if (typeof fetcher !== 'function') {
    throw new Error('createFundSearch requires a fetcher function');
  }
  let sequence = 0;

  return {
    async search(query: string): Promise<FundSearchResult> {
      const trimmed = query.trim();
      if (trimmed.length < MIN_QUERY_LENGTH) {
        sequence += 1; // supersede any in-flight request
        return { stale: false, results: [] };
      }
      const ticket = ++sequence;
      const results = await fetcher(trimmed);
      return { stale: ticket !== sequence, results };
    },
    invalidate() {
      sequence += 1;
    },
  };
}
