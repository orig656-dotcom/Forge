import { describe, expect, it } from 'vitest';
import { sanitizePrefs } from '@/data/training';
import { effectivePrefsForScope, filterWeeksByScope } from '@/lib/planScope';
import type { Exercise, WorkoutPrefs, WorkoutWeek } from '@/types';

const basePrefs: WorkoutPrefs = {
  environments: ['gym'],
  split: 'push_pull',
  daysPerWeek: 4,
  sessionMinutes: 60,
  focus: [],
  exclusions: [],
  runDays: 0,
  combatDays: 0,
};

function exercise(name: string): Exercise {
  return { name, sets: 3, reps: '8-12', rest: '90 שניות' };
}

function week(days: Array<{ name: string; exercises: string[] }>): WorkoutWeek {
  return {
    week: 1,
    theme: 'שבוע 1',
    days: days.map((d) => ({ name: d.name, focus: '', exercises: d.exercises.map(exercise) })),
  };
}

describe('sanitizePrefs scope', () => {
  it('keeps scope upper and lower', () => {
    expect(sanitizePrefs({ ...basePrefs, scope: 'upper' })?.scope).toBe('upper');
    expect(sanitizePrefs({ ...basePrefs, scope: 'lower' })?.scope).toBe('lower');
  });

  it('defaults missing scope to full', () => {
    expect(sanitizePrefs({ ...basePrefs, scope: undefined })?.scope).toBe('full');
  });

  it('defaults an invalid scope to full', () => {
    expect(sanitizePrefs({ ...basePrefs, scope: 'arms-only' })?.scope).toBe('full');
  });
});

describe('effectivePrefsForScope', () => {
  it('upper scope defaults focus to upper-body groups and adds leg exclusions', () => {
    const p = effectivePrefsForScope({ ...basePrefs, scope: 'upper' });
    expect(p.focus).toEqual(['חזה', 'גב', 'כתפיים', 'ידיים']);
    expect(p.exclusions).toEqual(
      expect.arrayContaining(['ללא תרגילי רגליים', 'ללא סקוואט', 'ללא דדליפט', 'ללא לחיצת רגליים', 'ללא מכרעים']),
    );
    expect(p.exclusions.length).toBeLessThanOrEqual(10);
  });

  it('upper scope keeps the user focus but drops legs and glutes', () => {
    const p = effectivePrefsForScope({ ...basePrefs, scope: 'upper', focus: ['חזה', 'רגליים', 'ישבן'] });
    expect(p.focus).toEqual(['חזה']);
  });

  it('lower scope defaults focus to legs and glutes and excludes upper-body work', () => {
    const p = effectivePrefsForScope({ ...basePrefs, scope: 'lower' });
    expect(p.focus).toEqual(['רגליים', 'ישבן']);
    expect(p.exclusions).toContain('ללא תרגילי פלג גוף עליון');
  });

  it('full scope passes prefs through unchanged', () => {
    const input = { ...basePrefs, scope: 'full' as const, focus: ['חזה'] };
    expect(effectivePrefsForScope(input)).toEqual(input);
  });
});

describe('filterWeeksByScope', () => {
  const mixedWeek = week([
    { name: 'יום דחיפה', exercises: ['לחיצת חזה (Bench Press)', 'סקוואט (Squat)', 'כתפיים (Shoulder Press)'] },
    { name: 'יום רגליים', exercises: ['סקוואט (Squat)', 'לחיצת רגליים (Leg Press)', 'דדליפט (Deadlift)'] },
  ]);

  it('upper scope drops squat, leg press and deadlift and drops an all-legs day', () => {
    const weeks = filterWeeksByScope([mixedWeek], 'upper');
    expect(weeks).toHaveLength(1);
    expect(weeks[0].days).toHaveLength(1);
    expect(weeks[0].days[0].exercises.map((e) => e.name)).toEqual([
      'לחיצת חזה (Bench Press)',
      'כתפיים (Shoulder Press)',
    ]);
  });

  it('upper scope drops leg press even though its name contains "press"', () => {
    const weeks = filterWeeksByScope(
      [week([{ name: 'יום רגליים', exercises: ['לחיצת רגליים (Leg Press)', 'כפיפת מרפקים (Biceps Curl)'] }])],
      'upper',
    );
    expect(weeks[0].days[0].exercises.map((e) => e.name)).toEqual(['כפיפת מרפקים (Biceps Curl)']);
  });

  it('lower scope drops bench press and rows but keeps leg press', () => {
    const weeks = filterWeeksByScope(
      [
        week([
          {
            name: 'יום מעורב',
            exercises: ['לחיצת חזה (Bench Press)', 'חתירה (Barbell Row)', 'לחיצת רגליים (Leg Press)', 'סקוואט (Squat)'],
          },
        ]),
      ],
      'lower',
    );
    expect(weeks).toHaveLength(1);
    expect(weeks[0].days[0].exercises.map((e) => e.name)).toEqual(['לחיצת רגליים (Leg Press)', 'סקוואט (Squat)']);
  });

  it('a plan with only out-of-scope exercises filters down to zero weeks', () => {
    const weeks = filterWeeksByScope(
      [week([{ name: 'יום רגליים', exercises: ['סקוואט (Squat)', 'מכרעים (Lunges)'] }])],
      'upper',
    );
    expect(weeks).toHaveLength(0);
  });

  it('full scope leaves the plan untouched', () => {
    expect(filterWeeksByScope([mixedWeek], 'full')).toEqual([mixedWeek]);
    expect(filterWeeksByScope([mixedWeek])).toEqual([mixedWeek]);
  });
});
