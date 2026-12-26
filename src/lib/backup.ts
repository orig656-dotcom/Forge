import { listLegacy, saveLegacy } from '@/lib/legacyDb';
import { clearForgeStorage, listForgeKeys, readAllForgeStorage } from '@/lib/storage';
import type { LegacyEntry } from '@/types';

const BACKUP_APP = 'forge';
const BACKUP_VERSION = 1;
const LEGACY_DB_NAME = 'forge';
const PREFIX = 'forge.';

export type ForgeBackup = {
  app: typeof BACKUP_APP;
  version: number;
  exportedAt: string;
  localStorage: Record<string, string>;
  legacy: LegacyEntry[];
};

function isRecord(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}

function isLegacyEntry(v: unknown): v is LegacyEntry {
  if (!isRecord(v)) return false;
  if (typeof v.id !== 'string' || !v.id) return false;
  if (typeof v.date !== 'string' || !v.date) return false;
  if (typeof v.weightKg !== 'number' || !Number.isFinite(v.weightKg)) return false;
  if (!isRecord(v.photos)) return false;
  for (const pose of ['front', 'side', 'back'] as const) {
    if (typeof v.photos[pose] !== 'string') return false;
  }
  return true;
}

/** Validates unknown parsed JSON as a Forge backup, or throws a Hebrew error. */
export function parseBackup(data: unknown): ForgeBackup {
  if (!isRecord(data) || data.app !== BACKUP_APP || data.version !== BACKUP_VERSION) {
    throw new Error('הקובץ אינו גיבוי תקין של Forge.');
  }
  if (!isRecord(data.localStorage)) throw new Error('הקובץ אינו גיבוי תקין של Forge.');
  for (const [key, value] of Object.entries(data.localStorage)) {
    if (!key.startsWith(PREFIX) || typeof value !== 'string') {
      throw new Error('הקובץ אינו גיבוי תקין של Forge.');
    }
  }
  if (!Array.isArray(data.legacy) || !data.legacy.every(isLegacyEntry)) {
    throw new Error('הקובץ אינו גיבוי תקין של Forge.');
  }
  // The loop above proved every value is a string; rebuild a typed record.
  const localStorage: Record<string, string> = {};
  for (const [key, value] of Object.entries(data.localStorage)) localStorage[key] = value as string;
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: typeof data.exportedAt === 'string' ? data.exportedAt : new Date().toISOString(),
    localStorage,
    legacy: data.legacy,
  };
}

function backupFileName(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `forge-backup-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`;
}

function downloadJson(fileName: string, text: string): void {
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Exports all `forge.*` localStorage keys plus all Legacy IndexedDB records as one JSON file. */
export async function exportBackup(): Promise<string> {
  const legacy = await listLegacy().catch(() => [] as LegacyEntry[]);
  const backup: ForgeBackup = {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    localStorage: readAllForgeStorage(),
    legacy,
  };
  const fileName = backupFileName();
  downloadJson(fileName, JSON.stringify(backup, null, 2));
  return fileName;
}

/** Validates a backup file, restores localStorage keys + Legacy records, then reloads the page. */
export async function importBackup(file: File): Promise<void> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(await file.text());
  } catch {
    throw new Error('לא הצלחנו לקרוא את קובץ הגיבוי. ודאו שזהו קובץ JSON תקין.');
  }
  const backup = parseBackup(parsed);
  for (const [key, value] of Object.entries(backup.localStorage)) {
    try {
      localStorage.setItem(key, value);
    } catch {
      throw new Error('לא הצלחנו לשחזר את הגיבוי — אין מספיק מקום אחסון במכשיר.');
    }
  }
  for (const entry of backup.legacy) {
    await saveLegacy(entry);
  }
  window.location.reload();
}

/** Deletes the Legacy IndexedDB database entirely. */
export function clearLegacyDb(): Promise<void> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.deleteDatabase(LEGACY_DB_NAME);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('מסד הנתונים תפוס — סגרו לשוניות אחרות של Forge ונסו שוב.'));
  });
}

/** Clears all `forge.*` localStorage keys + the Legacy IndexedDB, then reloads the page. */
export async function resetAppData(): Promise<void> {
  clearForgeStorage();
  await clearLegacyDb().catch(() => {
    // The database may not exist yet; localStorage is already cleared either way.
  });
  window.location.reload();
}

/** How many items a backup would contain (for display). */
export async function backupSummary(): Promise<{ localStorageKeys: number; legacyEntries: number }> {
  const legacy = await listLegacy().catch(() => [] as LegacyEntry[]);
  return { localStorageKeys: listForgeKeys().length, legacyEntries: legacy.length };
}
