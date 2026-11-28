/**
 * Minimal storage surface helpers consume, so pure tests can pass an
 * in-memory stub instead of window.localStorage.
 */
export type StorageAdapter = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Result of a persistent write. No success UI may ignore a failed result. */
export type StorageResult =
  | { ok: true }
  | { ok: false; reason: 'unavailable' | 'quota' | 'invalid' };

/** Runs a storage write, converting unexpected throws into a failed result. */
export function tryStorageWrite(write: () => void): StorageResult {
  try {
    write();
    return { ok: true };
  } catch (err) {
    if (err instanceof DOMException) {
      if (err.name === 'QuotaExceededError') return { ok: false, reason: 'quota' };
      if (err.name === 'InvalidStateError' || err.name === 'SecurityError') {
        return { ok: false, reason: 'unavailable' };
      }
    }
    return { ok: false, reason: 'invalid' };
  }
}
