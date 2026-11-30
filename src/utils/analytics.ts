import posthog from 'posthog-js';

const POSTHOG_TOKEN: string | undefined =
  typeof import.meta !== 'undefined' && import.meta.env
    ? (import.meta.env.VITE_POSTHOG_TOKEN as string | undefined)
    : undefined;
const POSTHOG_HOST: string | undefined =
  typeof import.meta !== 'undefined' && import.meta.env
    ? (import.meta.env.VITE_POSTHOG_HOST as string | undefined)
    : undefined;
let initialized = false;

const REGION_HOSTS: Record<string, string> = {
  us: 'https://us.i.posthog.com',
  'us cloud': 'https://us.i.posthog.com',
  'us-cloud': 'https://us.i.posthog.com',
  eu: 'https://eu.i.posthog.com',
  'eu cloud': 'https://eu.i.posthog.com',
  'eu-cloud': 'https://eu.i.posthog.com',
};

/**
 * Normalizes `VITE_POSTHOG_HOST` into a valid ingestion URL.
 * Guards against region display names (e.g. "US Cloud", "EU Cloud") that
 * otherwise cause browser requests to hit invalid relative paths.
 */
export function resolvePostHogHost(rawHost: string | undefined): string | undefined {
  if (!rawHost) return undefined;
  const trimmed = rawHost.trim();
  if (!trimmed) return undefined;

  const mapped = REGION_HOSTS[trimmed.toLowerCase()];
  if (mapped) return mapped;

  if (trimmed.startsWith('/')) {
    return trimmed.replace(/\/+$/, '') || '/';
  }

  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : /^[^\s/]+\.[^\s/]+/.test(trimmed)
      ? `https://${trimmed}`
      : null;

  if (!candidate) return undefined;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return undefined;
    return parsed.origin + parsed.pathname.replace(/\/+$/, '');
  } catch {
    return undefined;
  }
}

export function initAnalytics(): void {
  if (initialized || typeof window === 'undefined') return;

  const token = POSTHOG_TOKEN?.trim();
  const resolvedHost = resolvePostHogHost(POSTHOG_HOST);

  if (!token || !resolvedHost) {
    if (import.meta.env.DEV) {
      if (!token) {
        console.error(
          new Error(
            'VITE_POSTHOG_TOKEN variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once VITE_POSTHOG_TOKEN is configured'
          )
        );
      }
      if (!resolvedHost) {
        console.error(
          new Error(
            'VITE_POSTHOG_HOST must be a valid PostHog ingestion URL (e.g. https://us.i.posthog.com or https://eu.i.posthog.com).'
          )
        );
      }
    }
    return;
  }

  posthog.init(token, {
    api_host: resolvedHost,
    defaults: '2026-08-30',
    capture_exceptions: true,
    logs: {
      serviceName: 'vestora-web',
      environment: import.meta.env.MODE,
    },
  });
  initialized = true;
  logAnalytics('posthog_log_capture_initialized', {
    deployment_environment: import.meta.env.MODE,
  });
}

export function logAnalytics(message: string, attributes?: Record<string, unknown>): void {
  if (!initialized) return;
  try {
    // LogAttributeValue excludes bare `unknown`; narrow to the JSON-serialisable
    // values these call sites actually pass, else send without attributes.
    const ok = !!attributes && Object.values(attributes).every(
      (v) => v === null || v === undefined || ['string', 'number', 'boolean'].includes(typeof v) || Array.isArray(v) || (typeof v === 'object')
    );
    posthog.captureLog({ body: message, attributes: ok ? (attributes as never) : undefined });
  } catch {
    // Log delivery must never break the app.
  }
}

export function trackEvent(event: string, properties?: Record<string, unknown>): void {
  if (!initialized) return;
  try {
    posthog.capture(event, properties);
  } catch {
    // Analytics must never break the app.
  }
}
