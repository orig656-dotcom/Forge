import { useEffect, useRef, useState } from 'react';
import { getLastSyncAt, getSession, isSupabaseConfigured, subscribeAuth, syncUp } from '@/lib/authSync';
import { DATA_CHANGED_EVENT } from '@/lib/storage';
import type { User } from '@supabase/supabase-js';

/**
 * Automatic cloud sync (last-write-wins).
 *
 * How it works: every local save (profile, weights, workouts, food log,
 * retention, …) dispatches `forge:data-changed` (see src/lib/storage.ts).
 * This hook listens to it — plus the native `storage` event for changes from
 * another tab — and, 15 seconds after the last change (debounced, inside the
 * 10–30 s window), pushes the whole local state to Supabase with syncUp().
 *
 * Rules:
 * - Only when signed in AND online AND Supabase is configured. When not
 *   signed in, nothing changes and nothing is sent.
 * - Never blocks the UI: syncUp() runs in the background, never throws, and
 *   a failure only flips the status to "error" for the next retry (the next
 *   local change, going back online, or signing in re-triggers it).
 * - Last-write-wins: syncUp() upserts one row per user, so the newest
 *   upload wins; there is no merge and no conflict UI. A download
 *   (syncDown) is still manual-only, because it replaces local data.
 * - A change made while offline waits: the `online` event re-triggers the
 *   debounced sync.
 */

export type AutoSyncStatus = 'idle' | 'pending' | 'syncing' | 'synced' | 'offline' | 'signed-out' | 'error' | 'not-configured';

/** Debounce between the last local change and the automatic upload. */
export const AUTO_SYNC_DELAY_MS = 15_000;

export const AUTO_SYNC_LABEL_HE: Record<AutoSyncStatus, string> = {
  idle: 'ממתין לשינויים',
  pending: 'יש שינויים שטרם סונכרנו',
  syncing: 'מסנכרן…',
  synced: 'מסונכרן',
  offline: 'לא מקוון',
  'signed-out': 'לא מחובר',
  error: 'שגיאת סנכרון — ינוסה שוב',
  'not-configured': 'סנכרון לא הוגדר',
};

type Listener = (status: AutoSyncStatus) => void;

let currentStatus: AutoSyncStatus = 'idle';
let lastSyncedAt: string | null = null;
const listeners = new Set<Listener>();

function setStatus(next: AutoSyncStatus): void {
  if (next === currentStatus) return;
  currentStatus = next;
  for (const fn of listeners) {
    try {
      fn(next);
    } catch {
      /* a status listener must never break sync */
    }
  }
}

/** Current auto-sync status (module-level, so any component can read it). */
export function getAutoSyncStatus(): AutoSyncStatus {
  return currentStatus;
}

/** ISO timestamp of the last successful sync (manual or automatic). */
export function getAutoSyncLastSyncedAt(): string | null {
  return lastSyncedAt ?? getLastSyncAt();
}

/** Subscribe to status changes. Returns an unsubscribe function. */
export function subscribeAutoSyncStatus(fn: Listener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/** Called after a successful MANUAL sync so the indicator reflects it too. */
export function markManualSyncDone(syncedAt: string): void {
  lastSyncedAt = syncedAt;
  setStatus('synced');
}

/** React hook for the status pill. Re-renders only when the status changes. */
export function useAutoSyncStatus(): AutoSyncStatus {
  const [status, setStatusState] = useState<AutoSyncStatus>(() => getAutoSyncStatus());
  useEffect(() => subscribeAutoSyncStatus(setStatusState), []);
  return status;
}

/**
 * Mount once (in App). Drives the debounced automatic upload and keeps the
 * module-level status current. Safe to mount when Supabase is not configured
 * or nobody is signed in — it just reports that state and does nothing.
 */
export function useAutoSync(): void {
  const userRef = useRef<User | null>(null);
  const timerRef = useRef<number | null>(null);
  const dirtyRef = useRef(false);
  const syncingRef = useRef(false);

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setStatus('not-configured');
      return;
    }

    const clearTimer = () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };

    const attemptSync = async () => {
      if (syncingRef.current) return;
      if (!userRef.current) {
        setStatus('signed-out');
        return;
      }
      if (!navigator.onLine) {
        setStatus('offline');
        return;
      }
      syncingRef.current = true;
      setStatus('syncing');
      try {
        const result = await syncUp();
        if (result.ok) {
          dirtyRef.current = false;
          lastSyncedAt = result.syncedAt;
          setStatus('synced');
        } else {
          // Keep the change marked dirty so the next trigger retries it.
          setStatus('error');
        }
      } catch {
        setStatus('error');
      } finally {
        syncingRef.current = false;
      }
    };

    const schedule = () => {
      if (!userRef.current) {
        setStatus('signed-out');
        return;
      }
      if (!navigator.onLine) {
        setStatus('offline');
        return;
      }
      dirtyRef.current = true;
      setStatus('pending');
      clearTimer();
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        void attemptSync();
      }, AUTO_SYNC_DELAY_MS);
    };

    const onDataChanged = () => schedule();
    const onStorage = (e: StorageEvent) => {
      if (e.key?.startsWith('forge.')) schedule();
    };
    const onOnline = () => {
      if (dirtyRef.current) schedule();
      else if (userRef.current) setStatus('synced');
    };
    const onOffline = () => {
      clearTimer();
      setStatus('offline');
    };

    window.addEventListener(DATA_CHANGED_EVENT, onDataChanged);
    window.addEventListener('storage', onStorage);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    let alive = true;
    getSession()
      .then((u) => {
        if (!alive) return;
        userRef.current = u;
        setStatus(u ? (navigator.onLine ? 'synced' : 'offline') : 'signed-out');
      })
      .catch(() => {
        if (alive) setStatus('signed-out');
      });
    const unsubscribeAuth = subscribeAuth((u) => {
      userRef.current = u;
      if (!u) {
        clearTimer();
        dirtyRef.current = false;
        setStatus('signed-out');
        return;
      }
      // Signed in (freshly or restored): push any pending local changes.
      if (dirtyRef.current) schedule();
      else setStatus(navigator.onLine ? 'synced' : 'offline');
    });

    return () => {
      alive = false;
      clearTimer();
      window.removeEventListener(DATA_CHANGED_EVENT, onDataChanged);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      unsubscribeAuth();
    };
  }, []);
}
