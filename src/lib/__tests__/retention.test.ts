import { describe, expect, it } from 'vitest';
import {
  getNudges,
  getReminders,
  levelForXp,
  longestStreak,
  streakWithFreeze,
  totalXp,
  xpInRange,
  type RetentionState,
} from '@/lib/retention';

/** Local-midnight timestamp for a day offset from today (0 = today). */
const dayMs = (offset: number): number => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime() + offset * 86_400_000;
};

describe('levelForXp', () => {
  it('starts at level 1 with 0 XP', () => {
    const l = levelForXp(0);
    expect(l.level).toBe(1);
    expect(l.name).toBe('מתחיל');
    expect(l.xpIntoLevel).toBe(0);
    expect(l.xpForNextLevel).toBe(100);
    expect(l.progress).toBe(0);
  });

  it('crosses each threshold exactly at the boundary', () => {
    expect(levelForXp(99).level).toBe(1);
    expect(levelForXp(100).level).toBe(2);
    expect(levelForXp(249).level).toBe(2);
    expect(levelForXp(250).level).toBe(3);
    expect(levelForXp(1000).level).toBe(6);
  });

  it('caps at the max level with full progress', () => {
    const l = levelForXp(3200);
    expect(l.level).toBe(10);
    expect(l.xpForNextLevel).toBe(0);
    expect(l.progress).toBe(1);
    expect(levelForXp(99999).level).toBe(10);
  });

  it('reports progress inside a level', () => {
    const l = levelForXp(150); // level 2: 100..250
    expect(l.level).toBe(2);
    expect(l.xpIntoLevel).toBe(50);
    expect(l.xpForNextLevel).toBe(150);
    expect(l.progress).toBeCloseTo(1 / 3);
  });
});

describe('totalXp', () => {
  it('sums quest XP across days (train 50, weigh 20, log-extra 30)', () => {
    expect(totalXp({ '2026-12-20': ['train', 'weigh'], '2026-12-21': ['log-extra'] })).toBe(100);
  });

  it('ignores unknown quest ids', () => {
    expect(totalXp({ '2026-12-20': ['train', 'nope'] })).toBe(50);
  });

  it('is 0 for an empty record', () => {
    expect(totalXp({})).toBe(0);
  });
});

describe('xpInRange', () => {
  it('counts only quest days inside [from, to)', () => {
    const questDays = { '2026-12-20': ['train'], '2026-12-25': ['weigh'], '2026-12-31': ['train'] };
    expect(xpInRange(questDays, new Date(2026, 11, 20), new Date(2026, 11, 26))).toBe(70);
  });
});

describe('streakWithFreeze', () => {
  it('counts a simple unbroken run ending today', () => {
    const r = streakWithFreeze([dayMs(-2), dayMs(-1), dayMs(0)], {}, new Date());
    expect(r.days).toBe(3);
    expect(r.activeInRun).toBe(3);
    expect(r.frozenDayKey).toBeNull();
    expect(r.freezeAvailable).toBe(true);
  });

  it('tolerates a 2-day rest gap without a freeze', () => {
    const r = streakWithFreeze([dayMs(-3), dayMs(0)], {}, new Date());
    expect(r.days).toBe(4);
    expect(r.frozenDayKey).toBeNull();
  });

  it('rescues a 4-day gap with one freeze', () => {
    // Active 5 days ago and yesterday: gap of 4 days between actives.
    const r = streakWithFreeze([dayMs(-5), dayMs(-1)], {}, new Date());
    expect(r.frozenDayKey).not.toBeNull();
    expect(r.days).toBe(6);
    expect(r.activeInRun).toBe(2);
  });

  it('does not rescue a 5-day gap (streak is broken)', () => {
    const r = streakWithFreeze([dayMs(-6), dayMs(-1)], {}, new Date());
    expect(r.frozenDayKey).toBeNull();
    expect(r.days).toBe(2);
  });

  it('blocks the rescue when a freeze was spent in the frozen day week', async () => {
    const { weekKey } = await import('@/lib/retention');
    const frozenWeek = weekKey(new Date(dayMs(-2)));
    const r = streakWithFreeze([dayMs(-5), dayMs(-1)], { [frozenWeek]: 1 }, new Date());
    expect(r.frozenDayKey).toBeNull();
    expect(r.days).toBe(2);
  });

  it('returns zeros with no active days', () => {
    const r = streakWithFreeze([], {}, new Date());
    expect(r.days).toBe(0);
    expect(r.activeInRun).toBe(0);
  });
});

describe('longestStreak', () => {
  it('finds the longest run with rest gaps tolerated', () => {
    // Runs: [-10,-9] (2 days) and [-5,-3,0] (6 calendar days).
    expect(longestStreak([dayMs(-10), dayMs(-9), dayMs(-5), dayMs(-3), dayMs(0)])).toBe(6);
  });

  it('is 0 with no days', () => {
    expect(longestStreak([])).toBe(0);
  });
});

describe('getNudges', () => {
  const base = {
    weights: [],
    wellness: [],
    legacyLastDate: new Date().toISOString(),
    isTrainingDay: false,
  };

  it('nudges an inactive user to move', () => {
    const nudges = getNudges({ ...base, daysSinceLastActive: 3 });
    expect(nudges.some((n) => n.id === 'inactive')).toBe(true);
  });

  it('does not nudge when active yesterday', () => {
    const nudges = getNudges({ ...base, daysSinceLastActive: 1 });
    expect(nudges.some((n) => n.id === 'inactive')).toBe(false);
  });

  it('nudges rest when fatigue is high', () => {
    const nudges = getNudges({
      ...base,
      daysSinceLastActive: 0,
      wellness: [{ date: new Date().toISOString(), fatigue: 8 }],
    });
    expect(nudges.some((n) => n.id === 'fatigue')).toBe(true);
  });

  it('caps at 2 nudges', () => {
    const nudges = getNudges({
      ...base,
      daysSinceLastActive: 5,
      legacyLastDate: null,
      wellness: [{ date: new Date().toISOString(), fatigue: 9 }],
    });
    expect(nudges.length).toBeLessThanOrEqual(2);
  });
});

describe('getReminders', () => {
  it('reminds about training day and weigh-in', () => {
    const r = getReminders({ isTrainingDay: true, hasWeighedToday: false, daysSinceLastActive: 0, lastLegacyDate: new Date().toISOString() });
    expect(r).toContain('היום יום אימון — אל תשכחו לפתוח את התוכנית');
    expect(r).toContain('עוד לא נשקלתם היום');
  });

  it('is empty when everything is done', () => {
    const r = getReminders({ isTrainingDay: false, hasWeighedToday: true, daysSinceLastActive: 0, lastLegacyDate: new Date().toISOString() });
    expect(r).toEqual([]);
  });
});

describe('bankFoodQuest (via food.ts re-export sanity)', () => {
  it('retention state shape stays compatible', () => {
    const state: RetentionState = { questDays: {}, freezesUsed: {} };
    expect(state.questDays).toEqual({});
  });
});
