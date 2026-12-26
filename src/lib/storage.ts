import { useCallback, useState } from 'react';

const PREFIX = 'forge.';

/** Dispatched on `window` when a localStorage write fails, so the UI can warn the user. */
export const STORAGE_ERROR_EVENT = 'forge:storage-error';

/**
 * Dispatched on `window` after any Forge value is saved locally (via
 * useStoredState). Auto-sync listens to it; it fires in the same tab (unlike
 * the native `storage` event, which only fires in other tabs). Direct
 * localStorage writes (e.g. sync-down restore, last-sync timestamp) do NOT
 * dispatch it, so a sync can never trigger itself.
 */
export const DATA_CHANGED_EVENT = 'forge:data-changed';

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

/** All localStorage keys owned by Forge (full keys, including the `forge.` prefix). */
export function listForgeKeys(): string[] {
  const keys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith(PREFIX)) keys.push(key);
  }
  return keys;
}

/** Raw values of all `forge.*` localStorage keys, keyed by full key name. */
export function readAllForgeStorage(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const key of listForgeKeys()) {
    const value = localStorage.getItem(key);
    if (value !== null) out[key] = value;
  }
  return out;
}

/** Removes every `forge.*` localStorage key. */
export function clearForgeStorage(): void {
  for (const key of listForgeKeys()) {
    try {
      localStorage.removeItem(key);
    } catch {
      console.error(`Could not remove ${key} from this device`);
    }
  }
}

export function useStoredState<T>(key: string, fallback: T) {
  const [value, setValue] = useState<T>(() => read(key, fallback));

  const update = useCallback(
    (next: T | ((prev: T) => T)) => {
      setValue((prev) => {
        const resolved = typeof next === 'function' ? (next as (p: T) => T)(prev) : next;
        try {
          localStorage.setItem(PREFIX + key, JSON.stringify(resolved));
          window.dispatchEvent(new Event(DATA_CHANGED_EVENT));
        } catch {
          console.error(`Could not save ${key} on this device`);
          window.dispatchEvent(new Event(STORAGE_ERROR_EVENT));
        }
        return resolved;
      });
    },
    [key],
  );

  return [value, update] as const;
}
