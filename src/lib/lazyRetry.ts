import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import { isChunkLoadError, tryAutoReloadForChunkError } from './chunkRecovery';

/**
 * Dynamic import with self-healing for stale chunks.
 *
 * After a deploy the old app shell can reference chunk URLs that no longer
 * exist, so the import fails with "Failed to fetch dynamically imported
 * module". React.lazy caches a rejected import, so a plain retry would
 * rethrow the same error forever — the only fix is a full page reload
 * against the fresh service worker. That reload happens automatically,
 * once, guarded by a timestamp in sessionStorage (see chunkRecovery.ts);
 * if the guard already fired very recently the error propagates to the
 * ErrorBoundary, which shows a friendly "new version" screen instead of
 * looping. A non-chunk failure (flaky network) still gets one retry after
 * a short pause, as before.
 */
export function lazyRetry<T extends ComponentType<any>>(
  importFn: () => Promise<{ default: T }>,
): LazyExoticComponent<T> {
  return lazy(async () => {
    try {
      return await importFn();
    } catch (e) {
      if (isChunkLoadError(e)) {
        if (tryAutoReloadForChunkError(e)) {
          // A reload is in progress; never resolve — the page is going away.
          return new Promise<{ default: T }>(() => {});
        }
        throw e;
      }
      await new Promise((resolve) => setTimeout(resolve, 800));
      return importFn();
    }
  });
}
