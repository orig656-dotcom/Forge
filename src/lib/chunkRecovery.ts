/**
 * Self-healing for stale chunk loads after a deploy.
 *
 * The cause: after a deploy, the precached app shell still references the
 * previous deployment's hashed chunk URLs, which no longer exist — so a
 * lazy tab import fails with "Failed to fetch dynamically imported module".
 * React.lazy caches a rejected import, so re-rendering or retrying the
 * same URL can never fix it; only a full page reload against the fresh
 * service worker fetches the new chunks.
 *
 * The fix has two layers, both funnelled through
 * {@link tryAutoReloadForChunkError}:
 * - `lazyRetry` calls it when a tab import fails (covers initial tab loads
 *   and tab switches).
 * - `ErrorBoundary` calls it in `componentDidCatch` (covers any chunk
 *   error that reaches the boundary another way).
 *
 * Loop safety: a reload is recorded in sessionStorage with a timestamp,
 * and a second automatic reload is refused inside {@link CHUNK_RELOAD_GUARD_MS}.
 * The flag lives in sessionStorage (not localStorage) so a fresh browser
 * session always starts clean, and when storage is unavailable the guard
 * fails closed — no auto-reload at all — so a reload loop is impossible.
 * A manual tap on the reload button is never guarded.
 */

/** sessionStorage key holding the timestamp of the last automatic reload. */
export const CHUNK_RELOAD_KEY = 'forge:chunk-reload-at';

/** Minimum time between two automatic reloads for a chunk error. */
export const CHUNK_RELOAD_GUARD_MS = 60_000;

/** Minimal storage surface used by the reload guard (sessionStorage in the app, a fake in tests). */
export type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

const CHUNK_ERROR_PATTERN =
  /failed to fetch dynamically imported module|error loading dynamically imported module|loading chunk|chunkloaderror|importing a module script failed/i;

/** True when the error is a failed dynamic chunk import (stale chunk after a deploy, or a network blip). */
export function isChunkLoadError(error: unknown): boolean {
  if (!error) return false;
  const message = error instanceof Error ? error.message : String(error);
  return CHUNK_ERROR_PATTERN.test(message);
}

function defaultStorage(): StorageLike | null {
  try {
    return typeof sessionStorage !== 'undefined' ? sessionStorage : null;
  } catch {
    return null;
  }
}

/** True when an automatic reload is allowed right now (no reload recorded within the guard window). */
export function shouldAutoReloadForChunkError(
  storage: StorageLike | null = defaultStorage(),
  now: number = Date.now(),
): boolean {
  // Without storage we cannot prove a reload has not just happened:
  // fail closed and never auto-reload, so a reload loop is impossible.
  if (!storage) return false;
  try {
    const raw = storage.getItem(CHUNK_RELOAD_KEY);
    if (!raw) return true;
    const at = Number(raw);
    if (!Number.isFinite(at)) return true;
    return now - at > CHUNK_RELOAD_GUARD_MS;
  } catch {
    return false;
  }
}

/** Record that an automatic reload just happened (the reload guard). */
export function markChunkReload(
  storage: StorageLike | null = defaultStorage(),
  now: number = Date.now(),
): void {
  try {
    storage?.setItem(CHUNK_RELOAD_KEY, String(now));
  } catch {
    // Storage unavailable — the reload still happens; the guard just
    // cannot be recorded, and shouldAutoReloadForChunkError fails closed
    // on the next load if storage stays unavailable.
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | undefined> {
  return Promise.race([
    promise,
    new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), ms)),
  ]);
}

function waitForControllerChange(sw: ServiceWorkerContainer, ms: number): Promise<void> {
  return new Promise((resolve) => {
    const onChange = () => {
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(() => {
      sw.removeEventListener('controllerchange', onChange);
      resolve();
    }, ms);
    sw.addEventListener('controllerchange', onChange);
  });
}

/**
 * Ask the service worker to fetch the newest version, wait briefly for it
 * to take over, then reload the page. Best effort throughout: whatever
 * fails, the reload still happens so the browser re-requests the chunks.
 */
export async function reloadForStaleChunk(): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    const sw = typeof navigator !== 'undefined' ? navigator.serviceWorker : undefined;
    if (sw) {
      const regs = (await withTimeout(sw.getRegistrations(), 1500)) ?? [];
      await Promise.allSettled(regs.map((reg) => withTimeout(reg.update(), 1500)));
      // A freshly installed worker takes over on its own (skipWaiting is
      // on for autoUpdate); nudge it anyway, then wait briefly for the
      // handover so the reload fetches the new shell, not the old one.
      for (const reg of regs) reg.waiting?.postMessage({ type: 'SKIP_WAITING' });
      await waitForControllerChange(sw, 2000);
    }
  } catch {
    // Best effort only — fall through to the reload below.
  }
  window.location.reload();
}

/**
 * Try the one automatic reload for a chunk-load error.
 * Returns true when a reload was triggered (the page is going away), false
 * when the error is not a chunk error or the guard says a reload already
 * happened very recently.
 */
export function tryAutoReloadForChunkError(
  error: unknown,
  storage: StorageLike | null = defaultStorage(),
  now: number = Date.now(),
): boolean {
  if (!isChunkLoadError(error)) return false;
  if (!shouldAutoReloadForChunkError(storage, now)) return false;
  markChunkReload(storage, now);
  void reloadForStaleChunk();
  return true;
}
