import { recommendedSplit } from '@/data/training';
import type { Analysis, Goal, SplitType, TrainingEnv, TrainingScope, WorkoutPlan, WorkoutPrefs } from '@/types';

/**
 * One-time workout plan for a friend ("תוכנית אימון לחבר").
 *
 * Same privacy model as the guest scan (see src/lib/guestScan.ts): the
 * friend's details, scan result and plan live only in component state.
 * Nothing is written to localStorage, sessionStorage, the cloud or sync,
 * and nothing touches the user's profile, plan, check-ins, Legacy or
 * program history. The only thing that leaves the device is the plan
 * request itself, via the existing generateWorkoutPlan call. This file
 * holds the pure helpers so they can be tested.
 */

/** Compact choices the friend-plan prefs step collects (all in-memory). */
export type GuestPlanChoices = {
  daysPerWeek: number;
  /** The compact step offers two places: the gym, or dumbbells at home. */
  environment: TrainingEnv;
  scope: TrainingScope;
  goal: Goal;
};

/** Splits that mandate leg days, so they don't fit an upper-body-only plan. */
const LEG_MANDATING_SPLITS: SplitType[] = ['ab', 'ppl', 'upper_lower', 'full_body'];

/**
 * Split for a compact choice: the recommended split for the day count,
 * adjusted for scope — the same rule WorkoutForm applies when the scope
 * changes (upper-only moves to push/pull, lower-only to a bro split).
 */
export function splitForGuestPlan(days: number, scope: TrainingScope): SplitType {
  const split = recommendedSplit(days);
  if (scope === 'upper' && LEG_MANDATING_SPLITS.includes(split)) return 'push_pull';
  if (scope === 'lower' && [...LEG_MANDATING_SPLITS, 'push_pull'].includes(split)) return 'bro';
  return split;
}

/** Focus pills the plan form knows about. */
const FOCUS_PILLS = ['חזה', 'גב', 'כתפיים', 'ידיים', 'ישבן', 'רגליים', 'ליבה'];

/** Substrings in a scan muscle name that map it to a focus pill. */
const FOCUS_KEYWORDS: Record<string, string[]> = {
  'חזה': ['חזה'],
  'גב': ['גב'],
  'כתפיים': ['כתף'],
  'ידיים': ['יד', 'זרוע'],
  'ישבן': ['ישבן', 'גלוט'],
  'רגליים': ['רגל', 'ירך', 'שוק', 'ארבע ראשי'],
  'ליבה': ['ליבה', 'בטן'],
};

/**
 * Focus groups for the plan, from the scan's lagging muscle names (already
 * in priority order), mapped to focus pills, filtered by scope and capped
 * at 3. Unknown muscle names are ignored, never invented.
 */
export function focusForGuestPlan(laggingMuscleGroups: string[], scope: TrainingScope): string[] {
  const out: string[] = [];
  for (const group of laggingMuscleGroups) {
    const name = group.toLowerCase();
    for (const pill of FOCUS_PILLS) {
      if (out.includes(pill)) continue;
      if ((FOCUS_KEYWORDS[pill] ?? []).some((k) => name.includes(k))) out.push(pill);
    }
    if (out.length >= 3) break;
  }
  if (scope === 'upper') return out.filter((f) => f !== 'רגליים' && f !== 'ישבן');
  if (scope === 'lower') return out.filter((f) => ['רגליים', 'ישבן', 'ליבה'].includes(f));
  return out;
}

/** Assemble the full WorkoutPrefs the coach call needs from compact choices. */
export function buildGuestPrefs(choices: GuestPlanChoices, focus: string[]): WorkoutPrefs {
  return {
    environments: [choices.environment],
    split: splitForGuestPlan(choices.daysPerWeek, choices.scope),
    daysPerWeek: choices.daysPerWeek,
    sessionMinutes: 60,
    focus,
    exclusions: [],
    runDays: 0,
    combatDays: 0,
    scope: choices.scope,
  };
}

/** Suggested focus for the prefs step, from a scan analysis (or empty). */
export function suggestedFocusFromAnalysis(analysis: Analysis | null): string[] {
  if (!analysis) return [];
  const lagging = [...analysis.lagging]
    .sort((a, b) => a.priority - b.priority)
    .map((l) => l.muscle_group)
    .filter(Boolean);
  return focusForGuestPlan(lagging, 'full');
}

/**
 * Build the Hebrew text shared with the friend after a guest plan.
 * Text only: title, overview, each week/day with its exercises and
 * sets×reps, plus the progression rules. Never includes photos, photo
 * data, weight, or any stored identifier — the plan itself carries none.
 */
export function buildGuestPlanShareText(plan: WorkoutPlan): string {
  const lines: string[] = ['תוכנית אימון חד-פעמית ב-Forge', plan.title.trim()];
  const overview = plan.overview.trim();
  if (overview) lines.push(overview);
  for (const week of plan.weeks) {
    if (week.theme.trim()) lines.push(`שבוע ${week.week} — ${week.theme.trim()}:`);
    else lines.push(`שבוע ${week.week}:`);
    for (const day of week.days) {
      const exercises = day.exercises
        .map((e) => `${e.name} ${e.sets}×${e.reps}`)
        .filter(Boolean)
        .join(', ');
      if (!exercises) continue;
      lines.push(`• ${day.name}${day.focus.trim() ? ` (${day.focus.trim()})` : ''}: ${exercises}`);
    }
  }
  const progression = plan.progression.filter(Boolean).slice(0, 3);
  if (progression.length) {
    lines.push('איך להתקדם:');
    lines.push(...progression.map((p) => `• ${p}`));
  }
  lines.push('תוכנית חד-פעמית — לא נשמרה באפליקציה.');
  return lines.filter(Boolean).join('\n');
}
