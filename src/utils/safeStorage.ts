import type { StorageAdapter } from './storageAdapter';

/**
 * Storage access that never throws, even under blocked site data (private
 * mode, disabled cookies, storage quotas) — final-review fix: render-time
 * window.localStorage access crashed tabs in exactly the privacy-conscious
 * environments this product targets.
 */
export function safeLocalStorage(): StorageAdapter | null {
  try {
    if (typeof window === 'undefined') return null;
    // Probe: accessing localStorage itself throws under blocked storage.
    const probeKey = '__vestora_probe__';
    window.localStorage.setItem(probeKey, '1');
    window.localStorage.removeItem(probeKey);
    return window.localStorage;
  } catch {
    return null;
  }
}

export function safeSessionStorage(): StorageAdapter | null {
  try {
    if (typeof window === 'undefined') return null;
    const probeKey = '__vestora_probe__';
    window.sessionStorage.setItem(probeKey, '1');
    window.sessionStorage.removeItem(probeKey);
    return window.sessionStorage;
  } catch {
    return null;
  }
}
