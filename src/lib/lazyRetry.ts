import { lazy, type ComponentType, type LazyExoticComponent } from 'react';

/**
 * Dynamic import with one retry.
 *
 * A chunk fetch can fail once — a flaky network, or the service worker
 * handing over right after a redeploy while the new chunks are still being
 * cached. React.lazy caches a rejected import, so without a retry that one
 * failed fetch crashes the app until a full page refresh. Retrying once
 * (after a short pause, so a handover can settle) recovers from the
 * transient case; a genuine 404 still fails and the ErrorBoundary offers
 * a reload.
 */
export function lazyRetry<T extends ComponentType<any>>(
  importFn: () => Promise<{ default: T }>,
): LazyExoticComponent<T> {
  return lazy(async () => {
    try {
      return await importFn();
    } catch (e) {
      await new Promise((resolve) => setTimeout(resolve, 800));
      return importFn();
    }
  });
}
