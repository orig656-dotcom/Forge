import { describe, expect, it } from 'vitest';
import {
  buildGroupProgress,
  defaultDisplayName,
  generateInviteCode,
  INVITE_CODE_ALPHABET,
  INVITE_CODE_PREFIX,
  isSharedField,
  isValidDisplayName,
  isValidGroupName,
  isValidInviteCode,
  NEVER_SHARED_FIELDS,
  normalizeInviteCode,
  SHARED_PROGRESS_FIELDS,
  sortGroupBoard,
  type GroupBoardMember,
  type GroupProgress,
} from '@/lib/groups';
import type { RetentionState } from '@/lib/retention';

const emptyRetention = (): RetentionState => ({ questDays: {}, freezesUsed: {} });

const progress = (over: Partial<GroupProgress>): GroupProgress => ({
  xp: 0,
  level: 1,
  levelName: 'מתחיל',
  streakDays: 0,
  activeDaysWeek: 0,
  lastWorkoutDate: null,
  ...over,
});

const member = (userId: string, displayName: string, over: Partial<GroupProgress>): GroupBoardMember => ({
  userId,
  displayName,
  progress: progress(over),
  updatedAt: '2026-12-27T00:00:00.000Z',
  isMe: false,
  isCreator: false,
});

describe('generateInviteCode', () => {
  it('produces FORGE-XXXXXX with 6 chars from the unambiguous alphabet', () => {
    for (let i = 0; i < 50; i++) {
      const code = generateInviteCode();
      expect(code.startsWith(INVITE_CODE_PREFIX)).toBe(true);
      const body = code.slice(INVITE_CODE_PREFIX.length);
      expect(body).toHaveLength(6);
      for (const ch of body) expect(INVITE_CODE_ALPHABET).toContain(ch);
    }
  });

  it('never uses look-alike characters (0, O, 1, I, L)', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) {
      for (const ch of generateInviteCode().slice(INVITE_CODE_PREFIX.length)) seen.add(ch);
    }
    for (const bad of ['0', 'O', '1', 'I', 'L']) expect(seen.has(bad)).toBe(false);
  });

  it('accepts an injected random source (deterministic)', () => {
    expect(generateInviteCode(() => 0)).toBe(`${INVITE_CODE_PREFIX}AAAAAA`);
    expect(generateInviteCode(() => 0.999)).toBe(`${INVITE_CODE_PREFIX}999999`);
  });
});

describe('normalizeInviteCode / isValidInviteCode', () => {
  it('accepts a well-formed code as-is', () => {
    expect(normalizeInviteCode('FORGE-K7Q2XA')).toBe('FORGE-K7Q2XA');
    expect(isValidInviteCode('FORGE-K7Q2XA')).toBe(true);
  });

  it('accepts lowercase and missing dash', () => {
    expect(normalizeInviteCode('forge-k7q2xa')).toBe('FORGE-K7Q2XA');
    expect(normalizeInviteCode('FORGEK7Q2XA')).toBe('FORGE-K7Q2XA');
    expect(normalizeInviteCode('  forge k7q2xa ')).toBe('FORGE-K7Q2XA');
  });

  it('rejects wrong prefix, wrong length and ambiguous characters', () => {
    expect(normalizeInviteCode('FORGE1-K7Q2XA')).toBeNull(); // the old local code prefix
    expect(normalizeInviteCode('FORGE-K7Q2X')).toBeNull(); // too short
    expect(normalizeInviteCode('FORGE-K7Q2XAB')).toBeNull(); // too long
    expect(normalizeInviteCode('FORGE-K7Q2X0')).toBeNull(); // 0 is not in the alphabet
    expect(normalizeInviteCode('FORGE-K7Q2XI')).toBeNull(); // I is not in the alphabet
    expect(normalizeInviteCode('FORGE-K7Q2XL')).toBeNull(); // L is not in the alphabet
    expect(normalizeInviteCode('')).toBeNull();
    expect(normalizeInviteCode('hello')).toBeNull();
    expect(isValidInviteCode('FORGE-K7Q2X0')).toBe(false);
  });
});

describe('buildGroupProgress', () => {
  it('returns zeros and no last workout for an empty log', () => {
    const p = buildGroupProgress({ workoutLog: [], exerciseLogs: [], activities: [], retention: emptyRetention() });
    expect(p).toEqual({ xp: 0, level: 1, levelName: 'מתחיל', streakDays: 0, activeDaysWeek: 0, lastWorkoutDate: null });
  });

  it('derives XP and level from banked quest days', () => {
    const retention = emptyRetention();
    retention.questDays = { '2026-12-26': ['train', 'weigh'], '2026-12-27': ['train'] }; // 70 + 50 = 120 XP
    const p = buildGroupProgress({ workoutLog: [], exerciseLogs: [], activities: [], retention });
    expect(p.xp).toBe(120);
    expect(p.level).toBe(2);
    expect(p.levelName).toBe('מתאמן');
  });

  it('counts active days this week and reports the last workout date', () => {
    const now = new Date('2026-12-27T12:00:00'); // a Sunday; week started Mon 2026-12-21
    const p = buildGroupProgress({
      workoutLog: [
        { date: '2026-12-27T08:00:00.000Z', planId: 'p', key: 'a' },
        { date: '2026-12-22T08:00:00.000Z', planId: 'p', key: 'b' },
      ],
      exerciseLogs: [],
      activities: [{ id: 'x', date: '2026-12-20T08:00:00.000Z', kind: 'run', durationMin: 20 }],
      retention: emptyRetention(),
      now,
    });
    expect(p.activeDaysWeek).toBe(2); // 22nd and 27th; the 20th is last week
    expect(p.lastWorkoutDate).toBe('2026-12-27');
    expect(p.streakDays).toBeGreaterThan(0);
  });
});

describe('privacy rules — what is shared vs never shared', () => {
  it('shares exactly five training-progress fields', () => {
    expect(SHARED_PROGRESS_FIELDS.map((f) => f.key).sort()).toEqual(
      ['activeDaysWeek', 'lastWorkoutDate', 'level', 'streakDays', 'xp'].sort(),
    );
    for (const f of SHARED_PROGRESS_FIELDS) expect(isSharedField(f.key)).toBe(true);
  });

  it('never shares weight, photos, scans, measurements, food or email', () => {
    for (const field of NEVER_SHARED_FIELDS) expect(isSharedField(field)).toBe(false);
    expect(NEVER_SHARED_FIELDS).toContain('weight');
    expect(NEVER_SHARED_FIELDS).toContain('photos');
    expect(NEVER_SHARED_FIELDS).toContain('scan');
    expect(NEVER_SHARED_FIELDS).toContain('measurements');
    expect(NEVER_SHARED_FIELDS).toContain('email');
  });

  it('the built progress summary contains no forbidden key', () => {
    const p = buildGroupProgress({ workoutLog: [], exerciseLogs: [], activities: [], retention: emptyRetention() });
    for (const field of NEVER_SHARED_FIELDS) expect(Object.keys(p)).not.toContain(field);
    expect(Object.keys(p).sort()).toEqual(['activeDaysWeek', 'lastWorkoutDate', 'level', 'levelName', 'streakDays', 'xp'].sort());
  });
});

describe('sortGroupBoard', () => {
  it('ranks by XP, streak breaks ties, then name', () => {
    const rows = sortGroupBoard([
      member('b', 'דנה', { xp: 100, streakDays: 3 }),
      member('a', 'אבי', { xp: 200, streakDays: 1 }),
      member('c', 'גיל', { xp: 100, streakDays: 5 }),
    ]);
    expect(rows.map((r) => r.displayName)).toEqual(['אבי', 'גיל', 'דנה']);
    expect(rows.map((r) => r.rank)).toEqual([1, 2, 3]);
  });
});

describe('display and group names', () => {
  it('derives the default display name from the email prefix', () => {
    expect(defaultDisplayName('ori123@gmail.com')).toBe('ori123');
    expect(defaultDisplayName(null)).toBe('חבר/ה');
    expect(defaultDisplayName('')).toBe('חבר/ה');
  });

  it('validates display names (1–30 chars) and group names (1–40 chars)', () => {
    expect(isValidDisplayName('אורי')).toBe(true);
    expect(isValidDisplayName('')).toBe(false);
    expect(isValidDisplayName('   ')).toBe(false);
    expect(isValidDisplayName('x'.repeat(31))).toBe(false);
    expect(isValidGroupName('החבר׳ה מהחדר כושר')).toBe(true);
    expect(isValidGroupName('')).toBe(false);
    expect(isValidGroupName('x'.repeat(41))).toBe(false);
  });
});
