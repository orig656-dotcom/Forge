import type { LegacyEntry } from '@/types';

const DB_NAME = 'forge';
const STORE = 'legacy';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(STORE, { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => {
      db.close();
      resolve(req.result as T);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function listLegacy(): Promise<LegacyEntry[]> {
  const all = await run<LegacyEntry[]>('readonly', (s) => s.getAll());
  return all.sort((a, b) => b.date.localeCompare(a.date));
}

export function saveLegacy(entry: LegacyEntry) {
  return run<IDBValidKey>('readwrite', (s) => s.put(entry));
}

export function deleteLegacy(id: string) {
  return run<undefined>('readwrite', (s) => s.delete(id));
}
