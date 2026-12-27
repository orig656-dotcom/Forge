import type { TrainingScope, WorkoutPrefs, WorkoutWeek } from '@/types';

/**
 * Client-side enforcement of the training scope ("מה לאמן?").
 * The deployed coach function does not know about `scope` yet, so the
 * client both steers the request (focus + exclusions) and filters the
 * returned plan. The server prompt in supabase/functions/coach/index.ts
 * already honours scope for a future deploy.
 */

const UPPER_FOCUS = ['חזה', 'גב', 'כתפיים', 'ידיים'];
const LOWER_FOCUS = ['רגליים', 'ישבן'];
const UPPER_ONLY_FOCUS = ['חזה', 'גב', 'כתפיים', 'ידיים'];
const LEG_EXCLUSIONS = ['ללא תרגילי רגליים', 'ללא סקוואט', 'ללא דדליפט', 'ללא לחיצת רגליים', 'ללא מכרעים'];

const dedupe = (list: string[]) => Array.from(new Set(list));

/** Prefs actually sent to the coach: scope steered via focus + exclusions. */
export function effectivePrefsForScope(prefs: WorkoutPrefs): WorkoutPrefs {
  if (prefs.scope === 'upper') {
    const focus = prefs.focus.filter((f) => f !== 'רגליים' && f !== 'ישבן');
    return {
      ...prefs,
      focus: focus.length ? focus : [...UPPER_FOCUS],
      exclusions: dedupe([...prefs.exclusions, ...LEG_EXCLUSIONS]).slice(0, 10),
    };
  }
  if (prefs.scope === 'lower') {
    const focus = prefs.focus.filter((f) => !UPPER_ONLY_FOCUS.includes(f));
    return {
      ...prefs,
      focus: focus.length ? focus : [...LOWER_FOCUS],
      exclusions: dedupe([...prefs.exclusions, 'ללא תרגילי פלג גוף עליון']).slice(0, 10),
    };
  }
  return prefs;
}

/** Keywords (Hebrew or English, matched case-insensitively) that mark a leg/glute exercise. */
const LEG_KEYWORDS = [
  'סקוואט', 'רגל', 'ירך', 'שוק', 'מכרע', 'דדליפט',
  'hip thrust', 'leg press', 'leg curl', 'leg extension', 'leg', 'calf', 'glute', 'bulgarian', 'lunge', 'squat', 'deadlift',
];

/** Keywords that mark an upper-body exercise. */
const UPPER_KEYWORDS = [
  'חזה', 'גב', 'כתף', 'יד', 'לחיצת חזה', 'חתירה', 'מתח', 'כפיפת מרפקים', 'פשיטת מרפקים',
  'bench', 'row', 'pull-up', 'pullup', 'pull up', 'press', 'curl', 'dip', 'chest', 'shoulder',
];

function matchesAny(name: string, keywords: string[]): boolean {
  const n = name.toLowerCase();
  return keywords.some((k) => n.includes(k));
}

/**
 * True when an exercise does not belong in a plan of the given scope.
 * Leg keywords are checked first: "leg press" contains "press", so it must
 * be dropped under 'upper' (a leg exercise) and kept under 'lower'.
 */
export function exerciseOutOfScope(name: string, scope: TrainingScope): boolean {
  if (scope === 'full') return false;
  const isLeg = matchesAny(name, LEG_KEYWORDS);
  if (scope === 'upper') return isLeg;
  // 'lower': leg exercises stay; anything else upper-body goes.
  if (isLeg) return false;
  return matchesAny(name, UPPER_KEYWORDS);
}

/** Drop out-of-scope exercises, then empty days, then empty weeks. */
export function filterWeeksByScope(weeks: WorkoutWeek[], scope?: TrainingScope): WorkoutWeek[] {
  if (!scope || scope === 'full') return weeks;
  return weeks
    .map((w) => ({
      ...w,
      days: w.days
        .map((d) => ({ ...d, exercises: d.exercises.filter((e) => !exerciseOutOfScope(e.name, scope)) }))
        .filter((d) => d.exercises.length > 0),
    }))
    .filter((w) => w.days.length > 0);
}
