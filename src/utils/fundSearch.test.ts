import test from 'node:test';
import assert from 'node:assert/strict';
import { createFundSearch, MIN_QUERY_LENGTH } from './fundSearch.ts';
import type { FundScheme } from './fundSearch.ts';

function deferred<T>(): { promise: Promise<T>; resolve: (v: T) => void; reject: (e: unknown) => void } {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

test('MIN_QUERY_LENGTH is 3', () => {
  assert.equal(MIN_QUERY_LENGTH, 3);
});

test('queries below 3 trimmed characters return empty without fetching', async () => {
  let fetched = 0;
  const controller = createFundSearch(async (q) => {
    fetched += 1;
    return [{ schemeCode: 1, schemeName: q }];
  });
  const short = await controller.search('  ab  ');
  assert.deepEqual(short.results, []);
  assert.equal(short.stale, false);
  assert.equal(fetched, 0);
});

test('stale-response suppression: older responses never win', async () => {
  const first = deferred<FundScheme[]>();
  const second = deferred<FundScheme[]>();
  const queries: string[] = [];
  const controller = createFundSearch(async (q) => {
    queries.push(q);
    return queries.length === 1 ? first.promise : second.promise;
  });

  const p1 = controller.search('HDFC');
  const p2 = controller.search('HDFC index');

  second.resolve([{ schemeCode: 123456, schemeName: 'HDFC Index Direct Growth' }]);
  const r2 = await p2;
  assert.equal(r2.stale, false);
  assert.equal(r2.results[0].schemeCode, 123456);

  first.resolve([{ schemeCode: 654321, schemeName: 'Other plan' }]);
  const r1 = await p1;
  assert.equal(r1.stale, true);
});

test('failures are recoverable: the next search works after an error', async () => {
  let fail = true;
  const controller = createFundSearch(async () => {
    if (fail) {
      fail = false;
      throw new Error('network down');
    }
    return [{ schemeCode: 42, schemeName: 'Recovered Fund' }];
  });
  await assert.rejects(() => controller.search('query'));
  const ok = await controller.search('query');
  assert.equal(ok.stale, false);
  assert.equal(ok.results[0].schemeCode, 42);
});

test('invalidate clears the sequence so an in-flight result goes stale', async () => {
  const d = deferred<FundScheme[]>();
  const controller = createFundSearch(async () => d.promise);
  const p = controller.search('axis');
  controller.invalidate();
  d.resolve([{ schemeCode: 7, schemeName: 'Late result' }]);
  const r = await p;
  assert.equal(r.stale, true);
});

test('no network in unit tests: fetcher is fully injected', () => {
  // Structural guarantee: createFundSearch requires the fetcher argument.
  assert.throws(() => (createFundSearch as unknown as () => unknown)());
});
