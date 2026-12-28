import { INVITE_CODE_ALPHABET } from '@/lib/groups';

/**
 * אתגר גוף (Physique Challenge) — a before/after photo challenge with
 * friends. Members post one "before" photo and one "after" photo per
 * challenge, and other members react with 🔥. The board ranks members by
 * total 🔥.
 *
 * This file is pure helpers only (no Supabase): validation, the photo
 * path format, pairing before/after photos and ranking the board. The
 * server calls live in src/lib/challengeApi.ts and the tables/RPCs in
 * supabase/migrations/20261227_physique_challenges.sql.
 *
 * PRIVACY — a challenge board shares ONLY the photos a member explicitly
 * posted to that challenge, their display name and the 🔥 counts on
 * those photos. It NEVER shares body photos posted anywhere else, scan
 * results, weight, measurements, food logs or email. The server enforces
 * the same rule: the `challenge_photos` table has no columns for any of
 * that, and RLS only lets members of the same challenge read each
 * other's photos and reactions.
 */

// ------------------------------------------------------------- privacy

/** Hebrew labels of the fields a challenge board is allowed to show. */
export const SHARED_CHALLENGE_FIELDS = [
  { key: 'displayName', label: 'שם תצוגה' },
  { key: 'photo', label: 'תמונה שפורסמה באתגר' },
  { key: 'fireCount', label: 'כמות 🔥' },
  { key: 'kind', label: 'לפני / אחרי' },
  { key: 'postedAt', label: 'תאריך פרסום' },
] as const;

export type SharedChallengeField = (typeof SHARED_CHALLENGE_FIELDS)[number]['key'];

/**
 * Things a challenge board must NEVER contain. Kept as a list (and
 * covered by tests) so a future field cannot slip into the shared board
 * by accident. Note 'bodyPhotos' is on this list on purpose: only the
 * photo a member explicitly posted to the challenge is shared — never
 * any other body photo.
 */
export const NEVER_SHARED_FIELDS = [
  'email',
  'weight',
  'weightKg',
  'measurements',
  'scan',
  'scanResult',
  'analysis',
  'foodLog',
  'calories',
  'password',
  'bodyPhotos',
] as const;

/** True only for the fields a challenge board may show. */
export function isSharedChallengeField(field: string): field is SharedChallengeField {
  return (SHARED_CHALLENGE_FIELDS as readonly { key: string }[]).some((f) => f.key === field);
}

// ------------------------------------------------------------ validation

/** A challenge name is 1–40 visible characters. */
export function isValidChallengeName(name: string): boolean {
  const trimmed = name.trim();
  return trimmed.length >= 1 && trimmed.length <= 40;
}

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * A challenge end date is optional — empty/null means "no end date".
 * Otherwise it must be a valid YYYY-MM-DD date strictly in the future
 * (local date; today is not allowed).
 */
export function isValidChallengeEndDate(value: string | null | undefined): boolean {
  if (value === null || value === undefined) return true;
  const trimmed = value.trim();
  if (trimmed === '') return true;
  const match = DATE_RE.exec(trimmed);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return date.getTime() > today.getTime();
}

// ----------------------------------------------------------------- types

export type ChallengeInfo = {
  id: string;
  name: string;
  inviteCode: string;
  endsAt: string | null;
  createdBy: string;
  createdAt: string;
  /** True when the current user created this challenge. */
  isCreator: boolean;
  memberCount: number;
  /** The display name the current user chose when joining this challenge. */
  myDisplayName: string;
};

export type ChallengePhoto = {
  id: string;
  userId: string;
  storagePath: string;
  kind: 'before' | 'after';
  postedAt: string;
  /** How many 🔥 this photo got. */
  fireCount: number;
  /** True when the current user already gave this photo a 🔥. */
  firedByMe: boolean;
};

export type ChallengeBoardMember = {
  userId: string;
  displayName: string;
  /** True for the current user's own row. */
  isMe: boolean;
  /** True when this member created the challenge. */
  isCreator: boolean;
  before?: ChallengePhoto;
  after?: ChallengePhoto;
};

export type ChallengeBoardRow = ChallengeBoardMember & {
  rank: number;
  /** Total 🔥 across the member's before + after photos. */
  totalFires: number;
};

// ------------------------------------------------------------ photo paths

const PHOTO_RANDOM_LENGTH = 8;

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

/**
 * Storage path for a challenge photo:
 * `<challengeId>/<userId>/<kind>-<8 random chars>.jpg`. The random
 * suffix uses the same unambiguous alphabet as the invite codes (no
 * 0/O, no 1/I/L) and makes the path unguessable; the first two segments
 * are what the storage RLS policies check (challenge membership and
 * folder ownership).
 */
export function buildChallengePhotoPath(
  challengeId: string,
  userId: string,
  kind: 'before' | 'after',
  rand: () => number = defaultRandom(),
): string {
  let suffix = '';
  for (let i = 0; i < PHOTO_RANDOM_LENGTH; i++) {
    suffix += INVITE_CODE_ALPHABET[Math.floor(rand() * INVITE_CODE_ALPHABET.length)];
  }
  return `${challengeId}/${userId}/${kind}-${suffix}.jpg`;
}

// ---------------------------------------------------------- photo pairing

export type PairedChallengePhotos = {
  userId: string;
  before?: ChallengePhoto;
  after?: ChallengePhoto;
};

/**
 * Group a flat photo list into per-user before/after pairs. A user with
 * only a before (or only an after) photo still gets a pair with the
 * other side missing.
 */
export function pairPhotos(photos: ChallengePhoto[]): PairedChallengePhotos[] {
  const byUser = new Map<string, PairedChallengePhotos>();
  for (const photo of photos) {
    let pair = byUser.get(photo.userId);
    if (!pair) {
      pair = { userId: photo.userId };
      byUser.set(photo.userId, pair);
    }
    if (photo.kind === 'before') pair.before = photo;
    else pair.after = photo;
  }
  return [...byUser.values()];
}

// --------------------------------------------------------------- ranking

function totalFiresOf(member: ChallengeBoardMember): number {
  return (member.before?.fireCount ?? 0) + (member.after?.fireCount ?? 0);
}

/** Earliest posted photo of a member, or null when they posted none. */
function earliestPostedAt(member: ChallengeBoardMember): number | null {
  const times = [member.before?.postedAt, member.after?.postedAt]
    .filter((t): t is string => typeof t === 'string')
    .map((t) => new Date(t).getTime())
    .filter((t) => !Number.isNaN(t));
  return times.length ? Math.min(...times) : null;
}

/**
 * Board rows ranked by total 🔥 (before + after). Ties break by the
 * earliest posted photo (the member who posted first wins), then by
 * display name (Hebrew locale). Members with no photos sort after
 * members with photos on a tie.
 */
export function rankChallengeBoard(members: ChallengeBoardMember[]): ChallengeBoardRow[] {
  const rows = [...members].sort((a, b) => {
    const fires = totalFiresOf(b) - totalFiresOf(a);
    if (fires !== 0) return fires;
    const aEarliest = earliestPostedAt(a);
    const bEarliest = earliestPostedAt(b);
    if (aEarliest !== null && bEarliest !== null && aEarliest !== bEarliest) return aEarliest - bEarliest;
    if (aEarliest !== null && bEarliest === null) return -1;
    if (aEarliest === null && bEarliest !== null) return 1;
    return a.displayName.localeCompare(b.displayName, 'he');
  });
  return rows.map((r, i) => ({ ...r, rank: i + 1, totalFires: totalFiresOf(r) }));
}

// --------------------------------------------------------- image validation

/** Maximum challenge photo size: 5 MB. */
export const MAX_CHALLENGE_PHOTO_BYTES = 5 * 1024 * 1024;

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

/**
 * Validate a photo before upload: only JPEG/PNG/WebP, at most 5 MB.
 * Returns a Hebrew error string on failure.
 */
export function validateImageFile(file: { type: string; size: number }): { ok: true } | { ok: false; error: string } {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_TYPES)[number])) {
    return { ok: false, error: 'הקובץ אינו תמונה נתמכת — בחרו JPG, PNG או WebP.' };
  }
  if (file.size > MAX_CHALLENGE_PHOTO_BYTES) {
    return { ok: false, error: 'התמונה גדולה מדי — עד 5MB.' };
  }
  return { ok: true };
}
