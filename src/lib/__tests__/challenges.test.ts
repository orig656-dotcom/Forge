import { describe, expect, it } from 'vitest';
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
  validateImageFile,
  type ChallengeBoardMember,
  type ChallengePhoto,
} from '@/lib/challenges';
import { generateInviteCode, INVITE_CODE_ALPHABET, INVITE_CODE_PREFIX, isValidInviteCode, normalizeInviteCode } from '@/lib/groups';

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

function todayDate(): string {
  return futureDate(0);
}

describe('invite codes — reused from groups (FORGE-XXXXXX)', () => {
  it('generates and validates codes with the same helpers the challenges use', () => {
    const code = generateInviteCode();
    expect(code.startsWith(INVITE_CODE_PREFIX)).toBe(true);
    expect(isValidInviteCode(code)).toBe(true);
    expect(normalizeInviteCode(code.toLowerCase())).toBe(code);
    for (const ch of code.slice(INVITE_CODE_PREFIX.length)) expect(INVITE_CODE_ALPHABET).toContain(ch);
  });

  it('rejects malformed codes', () => {
    expect(isValidInviteCode('FORGE-K7Q2X0')).toBe(false); // 0 is not in the alphabet
    expect(isValidInviteCode('FORGE-K7Q2XI')).toBe(false); // I is not in the alphabet
    expect(isValidInviteCode('FORGE-K7Q2X')).toBe(false); // too short
    expect(isValidInviteCode('CHAL-K7Q2XA')).toBe(false); // wrong prefix
    expect(isValidInviteCode('')).toBe(false);
    expect(normalizeInviteCode('forgek7q2xa')).toBe('FORGE-K7Q2XA');
  });
});

describe('isValidChallengeName', () => {
  it('accepts 1–40 visible characters', () => {
    expect(isValidChallengeName('אתגר גוף')).toBe(true);
    expect(isValidChallengeName('  אתגר  ')).toBe(true);
    expect(isValidChallengeName('x'.repeat(40))).toBe(true);
  });

  it('rejects empty and over-long names', () => {
    expect(isValidChallengeName('')).toBe(false);
    expect(isValidChallengeName('   ')).toBe(false);
    expect(isValidChallengeName('x'.repeat(41))).toBe(false);
  });
});

describe('isValidChallengeEndDate', () => {
  it('allows empty / null (no end date)', () => {
    expect(isValidChallengeEndDate(null)).toBe(true);
    expect(isValidChallengeEndDate(undefined)).toBe(true);
    expect(isValidChallengeEndDate('')).toBe(true);
    expect(isValidChallengeEndDate('   ')).toBe(true);
  });

  it('accepts a future date', () => {
    expect(isValidChallengeEndDate(futureDate(1))).toBe(true);
    expect(isValidChallengeEndDate(futureDate(30))).toBe(true);
  });

  it('rejects today and past dates', () => {
    expect(isValidChallengeEndDate(todayDate())).toBe(false);
    expect(isValidChallengeEndDate('2000-01-01')).toBe(false);
    expect(isValidChallengeEndDate(futureDate(-1))).toBe(false);
  });

  it('rejects invalid dates', () => {
    expect(isValidChallengeEndDate('2026-13-01')).toBe(false); // month 13
    expect(isValidChallengeEndDate('2026-02-30')).toBe(false); // no such day
    expect(isValidChallengeEndDate('27/12/2026')).toBe(false); // wrong format
    expect(isValidChallengeEndDate('not-a-date')).toBe(false);
    expect(isValidChallengeEndDate('2026-12-27T10:00:00Z')).toBe(false); // not a plain date
  });
});

describe('buildChallengePhotoPath', () => {
  it('builds <challengeId>/<userId>/<kind>-<8 random chars>.jpg', () => {
    const path = buildChallengePhotoPath('chal-1', 'user-1', 'before');
    const parts = path.split('/');
    expect(parts).toHaveLength(3);
    expect(parts[0]).toBe('chal-1');
    expect(parts[1]).toBe('user-1');
    expect(parts[2]).toMatch(/^before-[A-Z0-9]{8}\.jpg$/);
    for (const ch of parts[2].slice('before-'.length, -'.jpg'.length)) expect(INVITE_CODE_ALPHABET).toContain(ch);
  });

  it('uses the kind in the file name and an injected random source', () => {
    expect(buildChallengePhotoPath('c', 'u', 'after', () => 0)).toBe('c/u/after-AAAAAAAA.jpg');
    expect(buildChallengePhotoPath('c', 'u', 'before', () => 0.999)).toBe('c/u/before-99999999.jpg');
  });

  it('never uses look-alike characters in the random suffix', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 100; i++) {
      const suffix = buildChallengePhotoPath('c', 'u', 'before').split('/')[2].slice('before-'.length, -'.jpg'.length);
      for (const ch of suffix) seen.add(ch);
    }
    for (const bad of ['0', 'O', '1', 'I', 'L']) expect(seen.has(bad)).toBe(false);
  });
});

describe('pairPhotos', () => {
  it('pairs before + after of the same user', () => {
    const before = photo({ userId: 'a', kind: 'before' });
    const after = photo({ userId: 'a', kind: 'after' });
    expect(pairPhotos([before, after])).toEqual([{ userId: 'a', before, after }]);
  });

  it('keeps a before-only user with no after', () => {
    const pairs = pairPhotos([photo({ userId: 'a', kind: 'before' })]);
    expect(pairs).toHaveLength(1);
    expect(pairs[0].before).toBeDefined();
    expect(pairs[0].after).toBeUndefined();
  });

  it('keeps an after-only user with no before', () => {
    const pairs = pairPhotos([photo({ userId: 'a', kind: 'after' })]);
    expect(pairs).toHaveLength(1);
    expect(pairs[0].before).toBeUndefined();
    expect(pairs[0].after).toBeDefined();
  });

  it('groups two users separately', () => {
    const pairs = pairPhotos([
      photo({ userId: 'a', kind: 'before' }),
      photo({ userId: 'b', kind: 'before' }),
      photo({ userId: 'a', kind: 'after' }),
    ]);
    expect(pairs).toHaveLength(2);
    const a = pairs.find((p) => p.userId === 'a');
    const b = pairs.find((p) => p.userId === 'b');
    expect(a?.before).toBeDefined();
    expect(a?.after).toBeDefined();
    expect(b?.before).toBeDefined();
    expect(b?.after).toBeUndefined();
  });

  it('returns an empty list for no photos', () => {
    expect(pairPhotos([])).toEqual([]);
  });
});

describe('rankChallengeBoard', () => {
  it('ranks by total 🔥 across before + after', () => {
    const rows = rankChallengeBoard([
      member('b', 'דנה', { before: photo({ userId: 'b', kind: 'before', fireCount: 3 }) }),
      member('a', 'אבי', {
        before: photo({ userId: 'a', kind: 'before', fireCount: 2 }),
        after: photo({ userId: 'a', kind: 'after', fireCount: 2 }),
      }),
      member('c', 'גיל', { after: photo({ userId: 'c', kind: 'after', fireCount: 1 }) }),
    ]);
    expect(rows.map((r) => r.displayName)).toEqual(['אבי', 'דנה', 'גיל']);
    expect(rows.map((r) => r.totalFires)).toEqual([4, 3, 1]);
    expect(rows.map((r) => r.rank)).toEqual([1, 2, 3]);
  });

  it('breaks ties by earliest posted photo, then by name', () => {
    const rows = rankChallengeBoard([
      member('b', 'דנה', { before: photo({ userId: 'b', kind: 'before', fireCount: 5, postedAt: '2026-12-27T12:00:00.000Z' }) }),
      member('a', 'אבי', { before: photo({ userId: 'a', kind: 'before', fireCount: 5, postedAt: '2026-12-27T08:00:00.000Z' }) }),
      member('c', 'גיל', { before: photo({ userId: 'c', kind: 'before', fireCount: 5, postedAt: '2026-12-27T08:00:00.000Z' }) }),
    ]);
    // אבי and גיל posted at the same time — Hebrew locale name order decides.
    expect(rows.map((r) => r.displayName)).toEqual(['אבי', 'גיל', 'דנה']);
  });

  it('sorts members with no photos after members with photos on a tie', () => {
    const rows = rankChallengeBoard([
      member('a', 'אבי'),
      member('b', 'דנה', { before: photo({ userId: 'b', kind: 'before', fireCount: 0 }) }),
    ]);
    expect(rows.map((r) => r.displayName)).toEqual(['דנה', 'אבי']);
    expect(rows.map((r) => r.totalFires)).toEqual([0, 0]);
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
    expect(NEVER_SHARED_FIELDS).toContain('weightKg');
    expect(NEVER_SHARED_FIELDS).toContain('scan');
    expect(NEVER_SHARED_FIELDS).toContain('scanResult');
    expect(NEVER_SHARED_FIELDS).toContain('measurements');
    expect(NEVER_SHARED_FIELDS).toContain('foodLog');
    expect(NEVER_SHARED_FIELDS).toContain('bodyPhotos');
    expect(isSharedChallengeField('weight')).toBe(false);
    expect(isSharedChallengeField('email')).toBe(false);
  });
});

describe('validateImageFile', () => {
  it('accepts jpeg, png and webp under 5 MB', () => {
    expect(MAX_CHALLENGE_PHOTO_BYTES).toBe(5 * 1024 * 1024);
    expect(validateImageFile({ type: 'image/jpeg', size: 1024 })).toEqual({ ok: true });
    expect(validateImageFile({ type: 'image/png', size: MAX_CHALLENGE_PHOTO_BYTES })).toEqual({ ok: true });
    expect(validateImageFile({ type: 'image/webp', size: 0 })).toEqual({ ok: true });
  });

  it('rejects non-image and unsupported image types', () => {
    expect(validateImageFile({ type: 'image/gif', size: 1024 })).toEqual({
      ok: false,
      error: expect.stringContaining('JPG'),
    });
    expect(validateImageFile({ type: 'application/pdf', size: 1024 }).ok).toBe(false);
    expect(validateImageFile({ type: '', size: 1024 }).ok).toBe(false);
  });

  it('rejects files over 5 MB with a Hebrew error', () => {
    const result = validateImageFile({ type: 'image/jpeg', size: MAX_CHALLENGE_PHOTO_BYTES + 1 });
    expect(result).toEqual({ ok: false, error: 'התמונה גדולה מדי — עד 5MB.' });
  });
});
