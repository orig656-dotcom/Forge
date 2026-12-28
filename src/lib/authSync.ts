import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import { readLocalGroupProgress } from '@/lib/groups';
import { listLegacy, saveLegacy } from '@/lib/legacyDb';
import { readAllForgeStorage } from '@/lib/storage';
import type { LegacyEntry } from '@/types';

/**
 * Optional account + cloud sync for Forge.
 *
 * Everything here is best-effort and non-blocking: when Supabase is not
 * configured, the device is offline, or the user is not signed in, every
 * function returns a Hebrew error string instead of throwing, and the app
 * keeps working fully in local mode exactly as before.
 *
 * Sync payload mirrors the local backup format (see src/lib/backup.ts):
 * all `forge.*` localStorage keys (profile, weights, workouts, retention,
 * chat, … — including any future `forge.foodLog` key) plus the Legacy
 * IndexedDB check-ins. One row per user in the `user_data` table.
 */

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

const TABLE = 'user_data';
const GROUP_PROGRESS_TABLE = 'group_progress';
const LAST_SYNC_KEY = 'forge.lastSyncAt';

let client: SupabaseClient | null | undefined;

/** True when the Supabase env vars are present (does not mean reachable). */
export function isSupabaseConfigured(): boolean {
  return !!SUPABASE_URL && !!SUPABASE_ANON_KEY;
}

/** Lazily creates the Supabase client, or null when not configured. Never throws. */
export function getSupabaseClient(): SupabaseClient | null {
  if (client !== undefined) return client;
  try {
    client = isSupabaseConfigured()
      ? createClient(SUPABASE_URL as string, SUPABASE_ANON_KEY as string, {
          auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
        })
      : null;
  } catch {
    client = null;
  }
  return client;
}

export type AuthResult =
  | { ok: true; user: User | null }
  | { ok: false; error: string };

export type SyncResult =
  | { ok: true; syncedAt: string; needsReload?: boolean }
  | { ok: false; error: string };

export const ERR_NOT_CONFIGURED = 'הסנכרון אינו מוגדר עדיין באפליקציה זו.';
export const ERR_NOT_SIGNED_IN = 'צריך להתחבר לחשבון כדי לסנכרן.';
export const ERR_OFFLINE = 'אין חיבור לאינטרנט. בדקו את החיבור ונסו שוב.';
export const ERR_GENERIC = 'משהו השתבש. נסו שוב מאוחר יותר.';

function toHebrewError(err: unknown): string {
  if (!navigator.onLine) return ERR_OFFLINE;
  const message = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  if (/network|fetch|failed to fetch|load failed|timeout/i.test(message)) return ERR_OFFLINE;
  if (/invalid login credentials|invalid email or password/i.test(message)) return 'האימייל או הסיסמה שגויים.';
  if (/user already registered|already exists/i.test(message)) return 'כבר קיים חשבון עם האימייל הזה. נסו להתחבר.';
  if (/email.*rate limit|too many requests|rate limit/i.test(message)) return 'יותר מדי ניסיונות — המתינו כמה דקות ונסו שוב.';
  if (/password.*at least|password should be/i.test(message)) return 'הסיסמה חייבת להכיל לפחות 6 תווים.';
  if (/invalid email/i.test(message)) return 'כתובת האימייל אינה תקינה.';
  if (/email not confirmed/i.test(message)) return 'האימייל עדיין לא אומת. בדקו את תיבת הדואר.';
  if (/user_data|relation .* does not exist|table/i.test(message)) return 'טבלת הסנכרון עדיין לא הוגדרה בשרת. נסו שוב מאוחר יותר.';
  if (message) return message;
  return ERR_GENERIC;
}

function requireClient(): SupabaseClient | string {
  const c = getSupabaseClient();
  return c ?? ERR_NOT_CONFIGURED;
}

/** Current session user, or null when not configured / not signed in. Never throws. */
export async function getSession(): Promise<User | null> {
  try {
    const c = getSupabaseClient();
    if (!c) return null;
    const { data, error } = await c.auth.getSession();
    if (error) return null;
    return data.session?.user ?? null;
  } catch {
    return null;
  }
}

/** Subscribe to auth changes (sign-in / sign-out). Returns an unsubscribe function. Never throws. */
export function subscribeAuth(onChange: (user: User | null) => void): () => void {
  try {
    const c = getSupabaseClient();
    if (!c) return () => {};
    const { data } = c.auth.onAuthStateChange((_event, session) => {
      try {
        onChange(session?.user ?? null);
      } catch {
        /* listener errors must never break the app */
      }
    });
    return () => {
      try {
        data.subscription.unsubscribe();
      } catch {
        /* ignore */
      }
    };
  } catch {
    return () => {};
  }
}

/** Sign in with email + password. */
export async function signIn(email: string, password: string): Promise<AuthResult> {
  try {
    const c = requireClient();
    if (typeof c === 'string') return { ok: false, error: c };
    const { data, error } = await c.auth.signInWithPassword({ email: email.trim(), password });
    if (error) return { ok: false, error: toHebrewError(error) };
    return { ok: true, user: data.user };
  } catch (err) {
    return { ok: false, error: toHebrewError(err) };
  }
}

/** Create an account with email + password. */
export async function signUp(email: string, password: string): Promise<AuthResult> {
  try {
    const c = requireClient();
    if (typeof c === 'string') return { ok: false, error: c };
    const { data, error } = await c.auth.signUp({
      email: email.trim(),
      password,
      options: { emailRedirectTo: window.location.origin },
    });
    if (error) return { ok: false, error: toHebrewError(error) };
    return { ok: true, user: data.user };
  } catch (err) {
    return { ok: false, error: toHebrewError(err) };
  }
}

/**
 * Send a magic-link sign-in email. Returns ok:true even when the account
 * does not exist yet (Supabase does not reveal that) — the user just won't
 * receive a link in that case.
 */
export async function signInWithMagicLink(email: string): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const c = requireClient();
    if (typeof c === 'string') return { ok: false, error: c };
    const { error } = await c.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: window.location.origin },
    });
    if (error) return { ok: false, error: toHebrewError(error) };
    return { ok: true };
  } catch (err) {
    return { ok: false, error: toHebrewError(err) };
  }
}

/** Sign out of the current account. Local data stays on the device. */
export async function signOut(): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const c = getSupabaseClient();
    if (!c) return { ok: true }; // nothing to sign out of
    const { error } = await c.auth.signOut();
    if (error) return { ok: false, error: toHebrewError(error) };
    return { ok: true };
  } catch (err) {
    return { ok: false, error: toHebrewError(err) };
  }
}

// ----------------------------------------------------------------- delete

/**
 * Deletes the signed-in user's synced row from the `user_data` table.
 * Best-effort and guarded: returns a Hebrew error string instead of
 * throwing, so the caller can still delete the local data even when the
 * cloud delete fails (offline, table/RLS not set up, not signed in).
 *
 * NOTE: this removes the synced *data row* only. Deleting the Supabase
 * Auth user itself is not possible from the client — it requires a
 * server-side call (Edge Function with the service-role key, or the
 * Supabase dashboard). After the row is deleted the caller should also
 * call signOut(); the orphaned Auth identity then holds no user data.
 * Until that server-side step exists, the privacy policy must say so
 * honestly (see LegalScreens.tsx).
 */
export async function deleteCloudData(): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const c = getSupabaseClient();
    if (!c) return { ok: false, error: ERR_NOT_CONFIGURED };
    const { data, error: sessionError } = await c.auth.getSession();
    if (sessionError) return { ok: false, error: toHebrewError(sessionError) };
    const user = data.session?.user;
    if (!user) return { ok: false, error: ERR_NOT_SIGNED_IN };
    const { error } = await c.from(TABLE).delete().eq('user_id', user.id);
    if (error) return { ok: false, error: toHebrewError(error) };
    return { ok: true };
  } catch (err) {
    return { ok: false, error: toHebrewError(err) };
  }
}

// --------------------------------------------------------------------- sync

type CloudPayload = {
  version: 1;
  exportedAt: string;
  localStorage: Record<string, string>;
  legacy: LegacyEntry[];
};

function collectLocal(): CloudPayload {
  const legacy: LegacyEntry[] = [];
  return { version: 1, exportedAt: new Date().toISOString(), localStorage: readAllForgeStorage(), legacy };
}

function isCloudPayload(v: unknown): v is CloudPayload {
  const p = v as CloudPayload | null;
  if (!p || typeof p !== 'object' || p.version !== 1) return false;
  if (!p.localStorage || typeof p.localStorage !== 'object' || Array.isArray(p.localStorage)) return false;
  for (const [key, value] of Object.entries(p.localStorage)) {
    if (!key.startsWith('forge.') || typeof value !== 'string') return false;
  }
  if (!Array.isArray(p.legacy)) return false;
  return true;
}

function recordSyncTime(when = new Date().toISOString()): void {
  try {
    localStorage.setItem(LAST_SYNC_KEY, when);
  } catch {
    /* last-sync time is informational only */
  }
}

/** ISO timestamp of the last successful sync on this device, or null. Never throws. */
export function getLastSyncAt(): string | null {
  try {
    return localStorage.getItem(LAST_SYNC_KEY);
  } catch {
    return null;
  }
}

async function requireUser(): Promise<User | string> {
  const c = requireClient();
  if (typeof c === 'string') return c;
  const user = await getSession();
  return user ?? ERR_NOT_SIGNED_IN;
}

/**
 * Upsert the signed-in user's shared group progress (training progress
 * only — see groups.ts) so friends in their groups see it live. Best
 * effort on purpose: a missing `group_progress` table (migration not
 * applied yet), a network hiccup or anything else here must NEVER fail
 * the main data sync — it is swallowed and retried on the next sync.
 */
async function syncGroupProgressBestEffort(c: SupabaseClient, user: User): Promise<void> {
  try {
    const local = readLocalGroupProgress(user.email, user.id);
    if (!local) return;
    await c.from(GROUP_PROGRESS_TABLE).upsert(
      {
        user_id: user.id,
        display_name: local.displayName,
        xp: local.progress.xp,
        level: local.progress.level,
        level_name: local.progress.levelName,
        streak_days: local.progress.streakDays,
        active_days_week: local.progress.activeDaysWeek,
        last_workout_date: local.progress.lastWorkoutDate,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' },
    );
  } catch {
    /* group progress is best-effort; the main sync already succeeded */
  }
}

/**
 * Push this device's local data to the cloud (one row per user, last-write-wins).
 * Safe to call when not signed in — returns a Hebrew error and changes nothing.
 */
export async function syncUp(): Promise<SyncResult> {
  try {
    const userOrError = await requireUser();
    if (typeof userOrError === 'string') return { ok: false, error: userOrError };
    const c = getSupabaseClient();
    if (!c) return { ok: false, error: ERR_NOT_CONFIGURED };
    const payload = collectLocal();
    // Legacy check-ins live in IndexedDB; a failure there must not block the sync.
    try {
      payload.legacy = await listLegacy();
    } catch {
      payload.legacy = [];
    }
    const { error } = await c
      .from(TABLE)
      .upsert({ user_id: userOrError.id, data: payload, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
    if (error) return { ok: false, error: toHebrewError(error) };
    // Keep the group board live too — best-effort, never blocks the sync.
    await syncGroupProgressBestEffort(c, userOrError);
    const syncedAt = new Date().toISOString();
    recordSyncTime(syncedAt);
    return { ok: true, syncedAt };
  } catch (err) {
    return { ok: false, error: toHebrewError(err) };
  }
}

/**
 * Pull the cloud copy and replace this device's local data with it, then the
 * caller should reload the page (see `needsReload`). If no cloud copy exists
 * yet, returns ok with `syncedAt` set and nothing changed.
 */
export async function syncDown(): Promise<SyncResult> {
  try {
    const userOrError = await requireUser();
    if (typeof userOrError === 'string') return { ok: false, error: userOrError };
    const c = getSupabaseClient();
    if (!c) return { ok: false, error: ERR_NOT_CONFIGURED };
    const { data, error } = await c.from(TABLE).select('data, updated_at').eq('user_id', userOrError.id).maybeSingle();
    if (error) return { ok: false, error: toHebrewError(error) };
    if (!data) {
      const syncedAt = new Date().toISOString();
      recordSyncTime(syncedAt);
      return { ok: true, syncedAt };
    }
    if (!isCloudPayload(data.data)) return { ok: false, error: 'הנתונים בענן פגומים ולא נטענו. הנתונים במכשיר לא השתנו.' };
    for (const [key, value] of Object.entries(data.data.localStorage)) {
      try {
        localStorage.setItem(key, value);
      } catch {
        return { ok: false, error: 'לא הצלחנו לשחזר את הנתונים — אין מספיק מקום אחסון במכשיר.' };
      }
    }
    for (const entry of data.data.legacy) {
      try {
        await saveLegacy(entry);
      } catch {
        /* one bad legacy entry must not block the rest */
      }
    }
    const syncedAt = (data.updated_at as string) || new Date().toISOString();
    recordSyncTime(new Date().toISOString());
    return { ok: true, syncedAt, needsReload: true };
  } catch (err) {
    return { ok: false, error: toHebrewError(err) };
  }
}
