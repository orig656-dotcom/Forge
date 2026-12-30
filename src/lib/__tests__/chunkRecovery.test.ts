import { describe, expect, it } from 'vitest';
import {
  CHUNK_RELOAD_GUARD_MS,
  CHUNK_RELOAD_KEY,
  isChunkLoadError,
  markChunkReload,
  shouldAutoReloadForChunkError,
  tryAutoReloadForChunkError,
  type StorageLike,
} from '@/lib/chunkRecovery';

function memoryStorage(initial: Record<string, string> = {}): StorageLike & {
  data: Record<string, string>;
} {
  const data = { ...initial };
  return {
    data,
    getItem: (key: string) => data[key] ?? null,
    setItem: (key: string, value: string) => {
      data[key] = value;
    },
  };
}

describe('isChunkLoadError', () => {
  it('recognises the Safari/Chrome stale-chunk message', () => {
    expect(
      isChunkLoadError(
        new Error(
          'Failed to fetch dynamically imported module: https://forge-app-furge2.vercel.app/assets/ScanTab-abc123.js',
        ),
      ),
    ).toBe(true);
  });

  it('recognises the other common chunk messages', () => {
    expect(isChunkLoadError(new Error('Loading chunk 42 failed'))).toBe(true);
    expect(isChunkLoadError(new Error('ChunkLoadError: Loading chunk 7 failed'))).toBe(true);
    expect(isChunkLoadError(new Error('error loading dynamically imported module'))).toBe(true);
    expect(isChunkLoadError(new Error('Importing a module script failed.'))).toBe(true);
  });

  it('accepts non-Error rejections', () => {
    expect(isChunkLoadError('Failed to fetch dynamically imported module')).toBe(true);
  });

  it('rejects genuine crashes and empty values', () => {
    expect(isChunkLoadError(new Error('Cannot read properties of undefined'))).toBe(false);
    expect(isChunkLoadError(new Error('NetworkError when attempting to fetch resource.'))).toBe(false);
    expect(isChunkLoadError(null)).toBe(false);
    expect(isChunkLoadError(undefined)).toBe(false);
    expect(isChunkLoadError('')).toBe(false);
  });
});

describe('reload guard', () => {
  it('allows the first auto-reload', () => {
    expect(shouldAutoReloadForChunkError(memoryStorage(), 1_000_000)).toBe(true);
  });

  it('blocks a second reload inside the guard window', () => {
    const storage = memoryStorage();
    markChunkReload(storage, 1_000_000);
    expect(storage.getItem(CHUNK_RELOAD_KEY)).toBe('1000000');
    expect(shouldAutoReloadForChunkError(storage, 1_000_000 + 10_000)).toBe(false);
  });

  it('allows a reload again after the guard window passes', () => {
    const storage = memoryStorage();
    markChunkReload(storage, 1_000_000);
    expect(shouldAutoReloadForChunkError(storage, 1_000_000 + CHUNK_RELOAD_GUARD_MS + 1)).toBe(true);
  });

  it('treats a corrupt stored value as no previous reload', () => {
    expect(
      shouldAutoReloadForChunkError(memoryStorage({ [CHUNK_RELOAD_KEY]: 'not-a-number' }), 1_000_000),
    ).toBe(true);
  });

  it('fails closed when storage is unavailable', () => {
    expect(shouldAutoReloadForChunkError(null, 1_000_000)).toBe(false);
  });
});

describe('tryAutoReloadForChunkError', () => {
  it('triggers once for a chunk error and records the reload', () => {
    const storage = memoryStorage();
    expect(
      tryAutoReloadForChunkError(
        new Error('Failed to fetch dynamically imported module'),
        storage,
        1_000_000,
      ),
    ).toBe(true);
    expect(storage.getItem(CHUNK_RELOAD_KEY)).toBe('1000000');
    // A second chunk error right after must not trigger another reload.
    expect(
      tryAutoReloadForChunkError(
        new Error('Failed to fetch dynamically imported module'),
        storage,
        1_000_000 + 5_000,
      ),
    ).toBe(false);
  });

  it('does nothing for a non-chunk error', () => {
    const storage = memoryStorage();
    expect(tryAutoReloadForChunkError(new Error('boom'), storage, 1_000_000)).toBe(false);
    expect(storage.getItem(CHUNK_RELOAD_KEY)).toBeNull();
  });

  it('does nothing when storage is unavailable', () => {
    expect(
      tryAutoReloadForChunkError(new Error('Failed to fetch dynamically imported module'), null, 1_000_000),
    ).toBe(false);
  });
});
