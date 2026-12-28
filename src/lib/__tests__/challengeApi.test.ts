import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildChallengePhotoPath,
  isSharedChallengeField,
  isValidChallengeEndDate,
  isValidChallengeName,
  MAX_CHALLENGE_PHOTO_BYTES,
  NEVER_SHARED_FIELDS,
  pairPhotos,
  rankChallengeBoard,
  SHARED_CHALLENGE_FIELDS,
  toHebrewError,
  validateImageFile,
  type ChallengeBoardMember,
  type ChallengePhoto,
} from '@/lib/challengeApi';
import { INVITE_CODE_ALPHABET } from '@/lib/groups';

const photo = (over: Partial<ChallengePhoto> & { userId: string; kind: 'before' | 'after' }): ChallengePhoto => ({
  id: `photo-${over.userId}-${over.kind}`,
  storagePath: `c1/${over.userId}/${over.kind}-ABCDEFGH.jpg`,
  postedAt: '2026-12-27T10:00:00.000Z',
  fireCount: 0,
  firedByMe: false,
  ...over,
});

const member = (userId: string, displayName: string, over: Partial<ChallengeBoardMember> = {}): ChallengeBoardMember => ({
  userId,
  displayName,
  isMe: false,
  isCreator: false,
  ...over,
});

function futureDate(daysAhead: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

describe('isValidChallengeName', () => {
  it('accepts 1–40 visible characters', () => {
    expect(isValidChallengeName('אתגר גוף')).toBe(true);
    expect(isValidChallengeName('x'.repeat(40))).toBe(true);
    expect(isValidChallengeName('')).toBe(false);
    expect(isValidChallengeName('   ')).toBe(false);
    expect(isValidChallengeName('x'.repeat(41))).toBe(false);
  });
});

describe('isValidChallengeEndDate', () => {
  it('allows empty / null (no end date) and future dates', () => {
    expect(isValidChallengeEndDate(null)).toBe(true);
    expect(isValidChallengeEndDate(undefined)).toBe(true);
    expect(isValidChallengeEndDate('')).toBe(true);
    expect(isValidChallengeEndDate(futureDate(1))).toBe(true);
  });

  it('rejects today, past and invalid dates', () => {
    expect(isValidChallengeEndDate(futureDate(0))).toBe(false);
    expect(isValidChallengeEndDate('2000-01-01')).toBe(false);
    expect(isValidChallengeEndDate('2026-02-30')).toBe(false);
    expect(isValidChallengeEndDate('27/12/2026')).toBe(false);
    expect(isValidChallengeEndDate('not-a-date')).toBe(false);
  });
});

describe('buildChallengePhotoPath', () => {
  it('builds <challengeId>/<userId>/<kind>-<8 chars>.jpg from the invite alphabet', () => {
    const path = buildChallengePhotoPath('chal-1', 'user-1', 'before');
    const parts = path.split('/');
    expect(parts).toHaveLength(3);
    expect(parts[0]).toBe('chal-1');
    expect(parts[1]).toBe('user-1');
    expect(parts[2]).toMatch(/^before-[A-Z0-9]{8}\.jpg$/);
    for (const ch of parts[2].slice('before-'.length, -'.jpg'.length)) expect(INVITE_CODE_ALPHABET).toContain(ch);
    expect(buildChallengePhotoPath('c', 'u', 'after', () => 0)).toBe('c/u/after-AAAAAAAA.jpg');
  });
});

describe('validateImageFile', () => {
  it('accepts jpeg, png and webp under 5 MB', () => {
    expect(MAX_CHALLENGE_PHOTO_BYTES).toBe(5 * 1024 * 1024);
    expect(validateImageFile({ type: 'image/jpeg', size: 1024 })).toEqual({ ok: true });
    expect(validateImageFile({ type: 'image/png', size: MAX_CHALLENGE_PHOTO_BYTES })).toEqual({ ok: true });
  });

  it('rejects other types and oversized files with Hebrew errors', () => {
    expect(validateImageFile({ type: 'image/gif', size: 1024 }).ok).toBe(false);
    expect(validateImageFile({ type: 'application/pdf', size: 1024 }).ok).toBe(false);
    expect(validateImageFile({ type: 'image/jpeg', size: MAX_CHALLENGE_PHOTO_BYTES + 1 })).toEqual({
      ok: false,
      error: 'התמונה גדולה מדי — עד 5MB.',
    });
  });
});

describe('pairPhotos', () => {
  it('groups before/after per user', () => {
    const pairs = pairPhotos([
      photo({ userId: 'a', kind: 'before' }),
      photo({ userId: 'b', kind: 'before' }),
      photo({ userId: 'a', kind: 'after' }),
    ]);
    expect(pairs).toHaveLength(2);
    const a = pairs.find((p) => p.userId === 'a');
    expect(a?.before).toBeDefined();
    expect(a?.after).toBeDefined();
    expect(pairs.find((p) => p.userId === 'b')?.after).toBeUndefined();
    expect(pairPhotos([])).toEqual([]);
  });
});

describe('rankChallengeBoard', () => {
  it('ranks by total 🔥, earliest photo breaks ties, members without photos sort last', () => {
    const rows = rankChallengeBoard([
      member('b', 'דנה', { before: photo({ userId: 'b', kind: 'before', fireCount: 3 }) }),
      member('a', 'אבי', {
        before: photo({ userId: 'a', kind: 'before', fireCount: 2 }),
        after: photo({ userId: 'a', kind: 'after', fireCount: 2 }),
      }),
      member('c', 'גיל', { after: photo({ userId: 'c', kind: 'after', fireCount: 1 }) }),
      member('d', 'הילה'),
    ]);
    expect(rows.map((r) => r.displayName)).toEqual(['אבי', 'דנה', 'גיל', 'הילה']);
    expect(rows.map((r) => r.totalFires)).toEqual([4, 3, 1, 0]);
    expect(rows.map((r) => r.rank)).toEqual([1, 2, 3, 4]);
  });
});

describe('privacy rules — what is shared vs never shared', () => {
  it('shares only the explicitly posted photo, display name and 🔥 counts', () => {
    expect(SHARED_CHALLENGE_FIELDS.map((f) => f.key).sort()).toEqual(
      ['displayName', 'fireCount', 'kind', 'photo', 'postedAt'].sort(),
    );
    for (const f of SHARED_CHALLENGE_FIELDS) expect(isSharedChallengeField(f.key)).toBe(true);
  });

  it('never shares email, weight, scans, measurements, food or other body photos', () => {
    for (const field of NEVER_SHARED_FIELDS) expect(isSharedChallengeField(field)).toBe(false);
    expect(NEVER_SHARED_FIELDS).toContain('email');
    expect(NEVER_SHARED_FIELDS).toContain('weight');
    expect(NEVER_SHARED_FIELDS).toContain('scan');
    expect(NEVER_SHARED_FIELDS).toContain('bodyPhotos');
  });
});

describe('toHebrewError', () => {
  // Node's navigator has no onLine — stub it online so the mapping is tested.
  beforeEach(() => {
    vi.stubGlobal('navigator', { onLine: true });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('maps known codes on plain { message } objects to Hebrew', () => {
    expect(toHebrewError({ message: 'CHALLENGE_NOT_FOUND' })).toBe('הקוד לא נמצא — בדקו שהועתק במלואו, כולל FORGE-.');
    expect(toHebrewError({ message: 'ALREADY_MEMBER' })).toBe('אתם כבר חברים באתגר הזה.');
  });

  it('surfaces an unknown plain-object message instead of the generic error', () => {
    expect(toHebrewError({ message: 'Bucket not found' })).toBe('האתגרים עדיין לא הוגדרו בשרת. יש להחיל את קובץ ההגירה ב-Supabase.');
    expect(toHebrewError({ message: 'row-level security policy violation' })).toBe(
      'row-level security policy violation',
    );
  });

  it('still handles Error instances and plain strings', () => {
    expect(toHebrewError(new Error('CHALLENGE_NOT_FOUND'))).toBe('הקוד לא נמצא — בדקו שהועתק במלואו, כולל FORGE-.');
    expect(toHebrewError('ALREADY_MEMBER')).toBe('אתם כבר חברים באתגר הזה.');
  });

  it('falls back to the generic error when there is no string message', () => {
    expect(toHebrewError({})).toBe('משהו השתבש. נסו שוב מאוחר יותר.');
    expect(toHebrewError(null)).toBe('משהו השתבש. נסו שוב מאוחר יותר.');
    expect(toHebrewError({ message: 42 })).toBe('משהו השתבש. נסו שוב מאוחר יותר.');
  });
});
