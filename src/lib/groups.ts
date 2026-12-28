import { activeDays } from '@/lib/activity';
import { startOfWeek } from '@/lib/format';
import { levelForXp, streakWithFreeze, toDateKey, totalXp, type RetentionState } from '@/lib/retention';
import type { ActivityLog, ExerciseLog, WorkoutLogEntry } from '@/types';

/**
 * Live groups — friends see each other's training progress, live from the
 * cloud (Supabase). This is the real, server-backed counterpart of the
 * local-only friends leaderboard in src/lib/social.ts: nothing here is
 * typed in by hand and nothing is stale — a member's row updates when
 * they sync (see syncGroupProgress in authSync.ts).
 *
 * PRIVACY — this is the whole point of the file, so it is stated twice:
 * a group board shares ONLY training progress (XP, level, streak, active
 * days this week, last workout date) plus the display name the member
 * chose. It NEVER shares body photos, scan results, weight, measurements,
 * food logs or anything else. The server enforces the same rule: the
 * `group_progress` table has no columns for any of that (see
 * supabase/migrations/20261227_groups.sql), and RLS only lets members of
 * a shared group read each other's progress rows.
 */

// ------------------------------------------------------------- privacy

/** Hebrew labels of the progress fields a group board is allowed to show. */
export const SHARED_PROGRESS_FIELDS = [
  { key: 'xp', label: 'נקודות XP' },
  { key: 'level', label: 'רמה' },
  { key: 'streakDays', label: 'רצף (ימים)' },
  { key: 'activeDaysWeek', label: 'ימים פעילים השבוע' },
  { key: 'lastWorkoutDate', label: 'תאריך אימון אחרון' },
] as const;

export type SharedProgressField = (typeof SHARED_PROGRESS_FIELDS)[number]['key'];

/**
 * Things a group board must NEVER contain. Kept as a list (and covered by
 * tests) so a future field cannot slip into the shared summary by accident:
 * if a field is on this list, it must not appear in GroupProgress.
 */
export const NEVER_SHARED_FIELDS = [
  'weight',
  'weightKg',
  'measurements',
  'photos',
  'scan',
  'scanResult',
  'analysis',
  'bodyPhotos',
  'foodLog',
  'calories',
  'email',
  'password',
] as const;

/** True only for the five progress fields a group board may show. */
export function isSharedField(field: string): field is SharedProgressField {
  return (SHARED_PROGRESS_FIELDS as readonly { key: string }[]).some((f) => f.key === field);
}

// -------------------------------------------------------- progress shape

/**
 * The ONLY data about a user that ever leaves the device for a group
 * board. Deliberately tiny: XP, level, streak, active days this week and
 * the date of the last workout. No weight, no photos, no scan, no
 * measurements — those keys do not exist here at all.
 */
export type GroupProgress = {
  xp: number;
  level: number;
  levelName: string;
  streakDays: number;
  activeDaysWeek: number;
  /** Local `YYYY-MM-DD` of the last logged workout/activity, or null when none yet. */
  lastWorkoutDate: string | null;
};

export type GroupProgressInput = {
  workoutLog: WorkoutLogEntry[];
  exerciseLogs: ExerciseLog[];
  activities: ActivityLog[];
  retention: RetentionState;
  now?: Date;
};

/**
 * Build the shared progress summary from the real local logs — the same
 * definitions the app itself uses (XP from banked quest days, streak with
 * the weekly freeze, active days from the same `activeDays` helper).
 */
export function buildGroupProgress(input: GroupProgressInput): GroupProgress {
  const now = input.now ?? new Date();
  const days = activeDays(input.workoutLog, input.exerciseLogs, input.activities);
  const xp = totalXp(input.retention.questDays ?? {});
  const level = levelForXp(xp);
  const streak = streakWithFreeze(days, input.retention.freezesUsed ?? {}, now);
  const weekStart = startOfWeek(now).getTime();
  const activeDaysWeek = days.filter((d) => d >= weekStart).length;
  const last = days.length ? days[days.length - 1] : null;
  return {
    xp,
    level: level.level,
    levelName: level.name,
    streakDays: streak.days,
    activeDaysWeek,
    lastWorkoutDate: last === null ? null : toDateKey(new Date(last)),
  };
}

// ---------------------------------------------------------- display name

/** Full localStorage key for the display name shown to group members. */
export const GROUP_DISPLAY_NAME_KEY = 'forge.groupDisplayName';

/**
 * Storage key for one user's display name. With a user id the name lives
 * under `forge.groupDisplayName:<userId>`, so two accounts on the same
 * device never share (or overwrite) each other's name. Without a user id
 * the legacy device-wide key is used, so names saved before per-user keys
 * still work.
 */
export function groupDisplayNameKey(userId?: string | null): string {
  return userId ? `${GROUP_DISPLAY_NAME_KEY}:${userId}` : GROUP_DISPLAY_NAME_KEY;
}

/**
 * Display name the user chose for groups, or null when not set yet.
 * With a user id only that user's key is read — never the legacy key —
 * so signing in as someone else on the same device cannot surface the
 * previous account's name.
 */
export function getGroupDisplayName(userId?: string | null): string | null {
  try {
    const raw = localStorage.getItem(groupDisplayNameKey(userId));
    return raw ? raw.trim().slice(0, 30) || null : null;
  } catch {
    return null;
  }
}

/** Save the display name shown to group members. Never throws. */
export function setGroupDisplayName(name: string, userId?: string | null): void {
  try {
    localStorage.setItem(groupDisplayNameKey(userId), name.trim().slice(0, 30));
  } catch {
    /* the name is only a label — a failed save must never break the app */
  }
}

/** Default display name from an email address (the part before @). */
export function defaultDisplayName(email: string | null | undefined): string {
  const local = (email ?? '').split('@')[0].trim();
  return local ? local.slice(0, 30) : 'חבר/ה';
}

/** A display name is 1–30 visible characters. */
export function isValidDisplayName(name: string): boolean {
  const trimmed = name.trim();
  return trimmed.length >= 1 && trimmed.length <= 30;
}

/** A group name is 1–40 visible characters. */
export function isValidGroupName(name: string): boolean {
  const trimmed = name.trim();
  return trimmed.length >= 1 && trimmed.length <= 40;
}

// ---------------------------------------------------------- invite codes

/** Invite codes look like `FORGE-AB12CD`. */
export const INVITE_CODE_PREFIX = 'FORGE-';
const INVITE_CODE_LENGTH = 6;
/**
 * Alphabet without look-alikes (no 0/O, no 1/I/L) so a code read off a
 * screenshot or dictated over the phone cannot be misread.
 */
export const INVITE_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function randomChar(alphabet: string, rand: () => number): string {
  return alphabet[Math.floor(rand() * alphabet.length)];
}

function defaultRandom(): () => number {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    return () => {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      return buf[0] / 2 ** 32;
    };
  }
  return Math.random;
}

/** A new random invite code, e.g. `FORGE-K7Q2XA`. */
export function generateInviteCode(rand: () => number = defaultRandom()): string {
  let body = '';
  for (let i = 0; i < INVITE_CODE_LENGTH; i++) body += randomChar(INVITE_CODE_ALPHABET, rand);
  return `${INVITE_CODE_PREFIX}${body}`;
}

/**
 * Normalise a pasted/typed code: trim, uppercase, drop spaces and dashes,
 * then re-add the dash. Returns null for anything that is not a well-formed
 * `FORGE-XXXXXX` code (wrong prefix, wrong length, or a character outside
 * the invite alphabet).
 */
export function normalizeInviteCode(code: string): string | null {
  const compact = code.trim().toUpperCase().replace(/[\s-]/g, '');
  if (!compact.startsWith('FORGE')) return null;
  const body = compact.slice('FORGE'.length);
  if (body.length !== INVITE_CODE_LENGTH) return null;
  if ([...body].some((ch) => !INVITE_CODE_ALPHABET.includes(ch))) return null;
  return `${INVITE_CODE_PREFIX}${body}`;
}

/** True for a well-formed invite code (any casing, with or without the dash). */
export function isValidInviteCode(code: string): boolean {
  return normalizeInviteCode(code) !== null;
}

// ------------------------------------------------------- board + storage

export type GroupInfo = {
  id: string;
  name: string;
  inviteCode: string;
  createdBy: string;
  createdAt: string;
  /** True when the current user created this group. */
  isCreator: boolean;
  memberCount: number;
  /** The display name the current user chose when joining this group. */
  myDisplayName: string;
};

export type GroupBoardMember = {
  userId: string;
  displayName: string;
  progress: GroupProgress;
  updatedAt: string;
  /** True for the current user's own row. */
  isMe: boolean;
  /** True when this member created the group. */
  isCreator: boolean;
};

export type GroupBoardRow = GroupBoardMember & { rank: number };

/** Board rows ranked by XP (streak breaks ties, then name). The user's own row is always included. */
export function sortGroupBoard(members: GroupBoardMember[]): GroupBoardRow[] {
  const rows = [...members].sort(
    (a, b) =>
      b.progress.xp - a.progress.xp ||
      b.progress.streakDays - a.progress.streakDays ||
      a.displayName.localeCompare(b.displayName, 'he'),
  );
  return rows.map((r, i) => ({ ...r, rank: i + 1 }));
}

// ------------------------------------------------- reading local progress

function readJsonArray<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function readRetention(): RetentionState {
  try {
    const raw = localStorage.getItem('forge.retention');
    if (!raw) return { questDays: {}, freezesUsed: {} };
    const parsed = JSON.parse(raw) as Partial<RetentionState>;
    return { questDays: parsed.questDays ?? {}, freezesUsed: parsed.freezesUsed ?? {}, challenges: parsed.challenges };
  } catch {
    return { questDays: {}, freezesUsed: {} };
  }
}

/**
 * The user's current shared progress, read from this device's local logs.
 * Used by the automatic sync so the group board stays live without the
 * user doing anything. Returns null only when localStorage is unreadable.
 * `email` is used only to derive the default display name when the user
 * has not chosen one — the email itself is never shared. `userId` scopes
 * the display-name read to that user (see getGroupDisplayName); without
 * it the legacy device-wide key is read.
 */
export function readLocalGroupProgress(
  email?: string | null,
  userId?: string | null,
): { displayName: string; progress: GroupProgress } | null {
  try {
    const progress = buildGroupProgress({
      workoutLog: readJsonArray<WorkoutLogEntry>('forge.workoutLog'),
      exerciseLogs: readJsonArray<ExerciseLog>('forge.exerciseLogs'),
      activities: readJsonArray<ActivityLog>('forge.activities'),
      retention: readRetention(),
    });
    const displayName = getGroupDisplayName(userId) ?? defaultDisplayName(email);
    return { displayName, progress };
  } catch {
    return null;
  }
}
