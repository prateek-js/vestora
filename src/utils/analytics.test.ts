import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { resolvePostHogHost } from './analytics';

describe('resolvePostHogHost', () => {
  it('maps PostHog Cloud region labels to their ingestion URLs', () => {
    assert.equal(resolvePostHogHost('US Cloud'), 'https://us.i.posthog.com');
    assert.equal(resolvePostHogHost('us'), 'https://us.i.posthog.com');
    assert.equal(resolvePostHogHost('  us-cloud  '), 'https://us.i.posthog.com');
    assert.equal(resolvePostHogHost('EU Cloud'), 'https://eu.i.posthog.com');
    assert.equal(resolvePostHogHost('eu'), 'https://eu.i.posthog.com');
  });

  it('normalizes valid HTTPS URLs, bare hostnames, and relative proxy paths', () => {
    assert.equal(resolvePostHogHost('https://us.i.posthog.com/'), 'https://us.i.posthog.com');
    assert.equal(resolvePostHogHost('https://eu.i.posthog.com'), 'https://eu.i.posthog.com');
    assert.equal(resolvePostHogHost('us.i.posthog.com'), 'https://us.i.posthog.com');
    assert.equal(resolvePostHogHost('/ingest/'), '/ingest');
  });

  it('rejects empty or invalid values', () => {
    assert.equal(resolvePostHogHost(undefined), undefined);
    assert.equal(resolvePostHogHost(''), undefined);
    assert.equal(resolvePostHogHost('   '), undefined);
    assert.equal(resolvePostHogHost('not a url'), undefined);
    assert.equal(resolvePostHogHost('javascript:alert(1)'), undefined);
  });
});
