import { describe, expect, it } from 'vitest';
import {
  buildGuestPlanShareText,
  buildGuestPrefs,
  focusForGuestPlan,
  splitForGuestPlan,
  suggestedFocusFromAnalysis,
  type GuestPlanChoices,
} from '@/lib/guestPlan';
import type { Analysis, WorkoutPlan } from '@/types';

const plan = (over: Partial<WorkoutPlan> = {}): WorkoutPlan => ({
  title: 'תוכנית מסה — 4 שבועות',
  overview: 'בניית מסה עם דגש על הגב.',
  progression: ['עלו 2.5 ק״ג כשמגיעים לטווח העליון', 'הוסיפו חזרה כשקל'],
  rules: [],
  weeks: [
    {
      week: 1,
      theme: 'בסיס',
      days: [
        {
          name: 'אימון א׳ — חזה וגב',
          focus: 'חזה וגב',
          exercises: [
            { name: 'לחיצת חזה', sets: 4, reps: '8-10', rest: '2 דקות', role: 'main', alternatives: [] },
            { name: 'מתח', sets: 3, reps: '8-12', rest: '90 שניות', role: 'accessory', alternatives: [] },
          ],
        },
        {
          name: 'אימון ב׳ — רגליים',
          focus: 'רגליים',
          exercises: [{ name: 'סקוואט', sets: 4, reps: '6-8', rest: '3 דקות', role: 'main', alternatives: [] }],
        },
      ],
    },
    {
      week: 2,
      theme: '',
      days: [
        {
          name: 'אימון א׳ — חזה וגב',
          focus: '',
          exercises: [{ name: 'לחיצת חזה', sets: 4, reps: '8-10', rest: '2 דקות', role: 'main', alternatives: [] }],
        },
      ],
    },
  ],
  split: 'upper_lower',
  environments: ['gym'],
  frequencyLabel: '4 אימונים בשבוע',
  id: 'plan-1',
  createdAt: '2026-12-28T00:00:00.000Z',
  ...over,
});

const analysis = (over: Partial<Analysis> = {}): Analysis => ({
  summary: 'גוף מאוזן.',
  strengths: [],
  lagging: [
    { muscle_group: 'גב עליון', reason: '', exercises: [], priority: 1 },
    { muscle_group: 'חזה עליון', reason: '', exercises: [], priority: 2 },
    { muscle_group: 'רגליים', reason: '', exercises: [], priority: 3 },
  ],
  training_focus: { headline: '', points: [] },
  ...over,
});

describe('splitForGuestPlan', () => {
  it('uses the recommended split for a full-body plan', () => {
    expect(splitForGuestPlan(3, 'full')).toBe('full_body');
    expect(splitForGuestPlan(4, 'full')).toBe('upper_lower');
    expect(splitForGuestPlan(5, 'full')).toBe('ppl');
  });

  it('moves upper-only plans to push/pull', () => {
    expect(splitForGuestPlan(4, 'upper')).toBe('push_pull');
    expect(splitForGuestPlan(5, 'upper')).toBe('push_pull');
    expect(splitForGuestPlan(3, 'upper')).toBe('push_pull');
  });

  it('moves lower-only plans to a bro split', () => {
    expect(splitForGuestPlan(4, 'lower')).toBe('bro');
    expect(splitForGuestPlan(5, 'lower')).toBe('bro');
  });
});

describe('focusForGuestPlan', () => {
  it('maps scan muscle names to focus pills in priority order', () => {
    expect(focusForGuestPlan(['גב עליון', 'חזה עליון', 'רגליים'], 'full')).toEqual(['גב', 'חזה', 'רגליים']);
  });

  it('filters focus by scope', () => {
    expect(focusForGuestPlan(['גב עליון', 'רגליים', 'ישבן'], 'upper')).toEqual(['גב']);
    expect(focusForGuestPlan(['גב עליון', 'רגליים', 'ליבה'], 'lower')).toEqual(['רגליים', 'ליבה']);
  });

  it('ignores unknown muscle names and caps at 3', () => {
    expect(focusForGuestPlan(['שריר מסתורי', 'כתף קדמית', 'יד קדמית', 'חזה', 'גב'], 'full')).toEqual([
      'כתפיים',
      'ידיים',
      'חזה',
    ]);
  });
});

describe('suggestedFocusFromAnalysis', () => {
  it('derives focus from lagging groups by priority', () => {
    expect(suggestedFocusFromAnalysis(analysis())).toEqual(['גב', 'חזה', 'רגליים']);
  });

  it('returns an empty list without an analysis', () => {
    expect(suggestedFocusFromAnalysis(null)).toEqual([]);
  });
});

describe('buildGuestPrefs', () => {
  it('assembles full prefs from compact choices', () => {
    const choices: GuestPlanChoices = { daysPerWeek: 4, environment: 'gym', scope: 'upper', goal: 'muscle_gain' };
    const prefs = buildGuestPrefs(choices, ['גב', 'חזה']);
    expect(prefs).toMatchObject({
      environments: ['gym'],
      split: 'push_pull',
      daysPerWeek: 4,
      sessionMinutes: 60,
      focus: ['גב', 'חזה'],
      scope: 'upper',
    });
    expect(prefs.exclusions).toEqual([]);
    expect(prefs.runDays).toBe(0);
  });

  it('supports a home plan', () => {
    const prefs = buildGuestPrefs({ daysPerWeek: 3, environment: 'home_dumbbells', scope: 'full', goal: 'weight_loss' }, []);
    expect(prefs.environments).toEqual(['home_dumbbells']);
    expect(prefs.split).toBe('full_body');
  });
});

describe('buildGuestPlanShareText', () => {
  it('includes the title, weeks, days and exercises with sets×reps', () => {
    const text = buildGuestPlanShareText(plan());
    expect(text).toContain('תוכנית אימון חד-פעמית ב-Forge');
    expect(text).toContain('תוכנית מסה — 4 שבועות');
    expect(text).toContain('בניית מסה עם דגש על הגב.');
    expect(text).toContain('שבוע 1 — בסיס:');
    expect(text).toContain('אימון א׳ — חזה וגב (חזה וגב): לחיצת חזה 4×8-10, מתח 3×8-12');
    expect(text).toContain('אימון ב׳ — רגליים (רגליים): סקוואט 4×6-8');
    expect(text).toContain('שבוע 2:');
    expect(text).toContain('איך להתקדם:');
    expect(text).toContain('עלו 2.5 ק״ג כשמגיעים לטווח העליון');
  });

  it('says the plan is one-time and not saved', () => {
    const text = buildGuestPlanShareText(plan());
    expect(text).toContain('חד-פעמית');
    expect(text).toContain('לא נשמרה');
  });

  it('never includes photos, identifiers or profile data', () => {
    const text = buildGuestPlanShareText(plan());
    expect(text).not.toContain('data:image');
    expect(text).not.toContain('base64');
    expect(text).not.toContain('plan-1');
    expect(text).not.toContain('2026-12-28');
  });

  it('handles a plan with no overview, progression or exercises', () => {
    const text = buildGuestPlanShareText(
      plan({ overview: '', progression: [], weeks: [{ week: 1, theme: '', days: [{ name: 'יום ריק', focus: '', exercises: [] }] }] }),
    );
    expect(text).toContain('תוכנית מסה — 4 שבועות');
    expect(text).toContain('שבוע 1:');
    expect(text).not.toContain('יום ריק');
    expect(text).not.toContain('איך להתקדם');
  });
});
