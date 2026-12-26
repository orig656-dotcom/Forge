import { activeDays } from '@/lib/activity';
import { CHALLENGES, challengeProgress, totalXp, type ChallengeId, type RetentionState } from '@/lib/retention';
import { shareText, type ShareResult } from '@/lib/share';
import type { ActivityLog, ExerciseLog, WorkoutLogEntry } from '@/types';

/**
 * Social challenges + leaderboard — LOCAL-FIRST, no server, no account.
 *
 * Friends live only in this device's localStorage under `forge.social.friends`
 * (see SOCIAL_FRIENDS_KEY). A friend's progress is either typed in by hand
 * or imported from a short text code the friend shared (see
 * encodeProgressCode / decodeProgressCode). Nothing is fetched, nothing is
 * uploaded, and no strangers ever appear here: the leaderboard shows only
 * the user and friends they added themselves.
 */

/** Full localStorage key (the `forge.` prefix is part of the key here, matching storage.ts). */
export const SOCIAL_FRIENDS_KEY = 'forge.social.friends';
/** Prefix that marks a pasted string as a Forge progress code. */
export const SHARE_CODE_PREFIX = 'FORGE1-';

export type FriendProgress = {
  activeDays: number;
  xp: number;
  challengesCompleted: number;
  challengesJoined: number;
};

export type FriendSource = 'manual' | 'code';

export type Friend = {
  id: string;
  name: string;
  progress: FriendProgress;
  source: FriendSource;
  /** ISO date the friend was added or their progress was last updated. */
  updatedAt: string;
};

export type LeaderboardRow = {
  id: string;
  name: string;
  progress: FriendProgress;
  isMe: boolean;
  rank: number;
};

export const emptyProgress = (): FriendProgress => ({ activeDays: 0, xp: 0, challengesCompleted: 0, challengesJoined: 0 });

// ------------------------------------------------------------ storage

function isValidFriend(v: unknown): v is Friend {
  if (typeof v !== 'object' || v === null) return false;
  const f = v as Record<string, unknown>;
  const p = f.progress as Record<string, unknown> | undefined;
  return (
    typeof f.id === 'string' &&
    typeof f.name === 'string' &&
    f.name.trim().length > 0 &&
    typeof p === 'object' &&
    p !== null &&
    ['activeDays', 'xp', 'challengesCompleted', 'challengesJoined'].every((k) => typeof p[k] === 'number' && Number.isFinite(p[k]))
  );
}

/** Friends stored on this device (empty when none were added yet). */
export function loadFriends(): Friend[] {
  try {
    const raw = localStorage.getItem(SOCIAL_FRIENDS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isValidFriend) : [];
  } catch {
    return [];
  }
}

export function saveFriends(friends: Friend[]): void {
  try {
    localStorage.setItem(SOCIAL_FRIENDS_KEY, JSON.stringify(friends));
  } catch {
    // Storage full or blocked — the in-memory list still works for this session.
  }
}

function newId(): string {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `friend-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
}

export function addFriend(name: string, progress: FriendProgress = emptyProgress(), source: FriendSource = 'manual'): Friend {
  const friend: Friend = {
    id: newId(),
    name: name.trim().slice(0, 30),
    progress,
    source,
    updatedAt: new Date().toISOString(),
  };
  saveFriends([...loadFriends(), friend]);
  return friend;
}

export function removeFriend(id: string): Friend[] {
  const next = loadFriends().filter((f) => f.id !== id);
  saveFriends(next);
  return next;
}

export function updateFriendProgress(id: string, progress: FriendProgress): Friend[] {
  const next = loadFriends().map((f) => (f.id === id ? { ...f, progress, updatedAt: new Date().toISOString() } : f));
  saveFriends(next);
  return next;
}

// ------------------------------------------------------- progress codes

type ProgressCodePayload = { v: 1; n: string; a: number; x: number; c: number; j: number };

/**
 * Encode the user's own progress as a short, pasteable text code:
 * `FORGE1-<base64url JSON>`. The name is included so the importer knows
 * whose progress it is. No personal data beyond the name and the four
 * progress numbers is in the code.
 */
export function encodeProgressCode(name: string, progress: FriendProgress): string {
  const payload: ProgressCodePayload = {
    v: 1,
    n: name.trim().slice(0, 30) || 'חבר',
    a: Math.max(0, Math.floor(progress.activeDays)),
    x: Math.max(0, Math.floor(progress.xp)),
    c: Math.max(0, Math.floor(progress.challengesCompleted)),
    j: Math.max(0, Math.floor(progress.challengesJoined)),
  };
  const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(payload))))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return `${SHARE_CODE_PREFIX}${b64}`;
}

/** Decode a pasted progress code. Returns null for anything that is not a valid Forge code. */
export function decodeProgressCode(code: string): { name: string; progress: FriendProgress } | null {
  const raw = code.trim().replace(/\s+/g, '');
  if (!raw.startsWith(SHARE_CODE_PREFIX)) return null;
  const b64 = raw.slice(SHARE_CODE_PREFIX.length).replace(/-/g, '+').replace(/_/g, '/');
  try {
    const parsed: unknown = JSON.parse(decodeURIComponent(escape(atob(b64))));
    const p = parsed as Partial<ProgressCodePayload>;
    if (p.v !== 1 || typeof p.n !== 'string' || !p.n.trim()) return null;
    const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
    return {
      name: p.n.trim().slice(0, 30),
      progress: { activeDays: num(p.a), xp: num(p.x), challengesCompleted: num(p.c), challengesJoined: num(p.j) },
    };
  } catch {
    return null;
  }
}

/**
 * Add a friend from a pasted code, or update the existing friend with the
 * same name (case-insensitive). Returns the updated friend list, or null
 * when the code is invalid.
 */
export function importFriendFromCode(code: string): Friend[] | null {
  const decoded = decodeProgressCode(code);
  if (!decoded) return null;
  const friends = loadFriends();
  const existing = friends.find((f) => f.name.trim().toLowerCase() === decoded.name.toLowerCase());
  if (existing) {
    const next = friends.map((f) =>
      f.id === existing.id ? { ...f, progress: decoded.progress, source: 'code' as FriendSource, updatedAt: new Date().toISOString() } : f,
    );
    saveFriends(next);
    return next;
  }
  const friend: Friend = {
    id: newId(),
    name: decoded.name,
    progress: decoded.progress,
    source: 'code',
    updatedAt: new Date().toISOString(),
  };
  const next = [...friends, friend];
  saveFriends(next);
  return next;
}

// ------------------------------------------------------- my own progress

export type MyProgressInput = {
  workoutLog: WorkoutLogEntry[];
  exerciseLogs: ExerciseLog[];
  activities: ActivityLog[];
  retention: RetentionState;
};

/**
 * The user's own progress in the same shape as a friend's, derived from the
 * real logs — active days (same definition as the streak), banked XP, and
 * joined/completed challenges.
 */
export function myProgressSummary(input: MyProgressInput): FriendProgress {
  const days = activeDays(input.workoutLog, input.exerciseLogs, input.activities).length;
  const xp = totalXp(input.retention.questDays);
  const joined = input.retention.challenges ?? {};
  const ids = Object.keys(joined) as ChallengeId[];
  const completed = ids.filter((id) => {
    const challenge = CHALLENGES.find((c) => c.id === id);
    return challenge ? challengeProgress(challenge, joined[id].joinedAt, input).completed : false;
  }).length;
  return { activeDays: days, xp, challengesCompleted: completed, challengesJoined: ids.length };
}

/** Share my progress as text (native share sheet, clipboard fallback — same pattern as share.ts). */
export async function shareMyProgress(name: string, progress: FriendProgress): Promise<{ result: ShareResult; code: string }> {
  const code = encodeProgressCode(name, progress);
  const text =
    `ההתקדמות שלי ב-Forge\n` +
    `${progress.activeDays} ימים פעילים · ${progress.xp} נקודות XP · ${progress.challengesCompleted}/${progress.challengesJoined} אתגרים הושלמו\n\n` +
    `הקוד שלי להשוואה:\n${code}\n\n` +
    `הדביקו את הקוד בלוח החברים ב-Forge כדי להצטרף להשוואה.`;
  const result = await shareText({ title: 'ההתקדמות שלי ב-Forge', text });
  return { result, code };
}

// ---------------------------------------------------------- leaderboard

/** Me + friends, ranked by XP (active days break ties). The user's own row is always included. */
export function leaderboardRows(me: { name: string; progress: FriendProgress }, friends: Friend[]): LeaderboardRow[] {
  const rows: LeaderboardRow[] = [
    { id: 'me', name: me.name, progress: me.progress, isMe: true, rank: 0 },
    ...friends.map((f) => ({ id: f.id, name: f.name, progress: f.progress, isMe: false, rank: 0 })),
  ];
  rows.sort(
    (a, b) => b.progress.xp - a.progress.xp || b.progress.activeDays - a.progress.activeDays || a.name.localeCompare(b.name, 'he'),
  );
  rows.forEach((r, i) => {
    r.rank = i + 1;
  });
  return rows;
}
