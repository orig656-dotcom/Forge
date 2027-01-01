import { fromDisplay, roundLoad, toDisplay } from '@/lib/strength';
import type { Exercise, ExerciseLog, SetLog, Units } from '@/types';

/**
 * Pure helpers for the small inline quick-log in the program view
 * (QuickLogRow): one weight + reps pair appended to the sets already
 * logged for the exercise in this session. Same rules as ExerciseLogger.
 */

/** First number of a prescribed rep range like "8-10" → 8; "10" → 10. */
export function parseTargetReps(reps: string): number | undefined {
  const m = reps.match(/\d+/);
  if (!m) return undefined;
  const n = Number(m[0]);
  return Number.isFinite(n) && n >= 1 && n <= 100 ? n : undefined;
}

/** Last set the user logged for this exercise: current session first, then history (newest first). */
export function lastLoggedSet(existing: ExerciseLog | undefined, history: ExerciseLog[]): SetLog | undefined {
  const fromSession = existing?.sets[existing.sets.length - 1];
  if (fromSession) return fromSession;
  const last = history[0];
  return last?.sets[last.sets.length - 1];
}

/**
 * Placeholder strings for the two quick-log inputs: weight = last logged
 * weight (display units) or 'גוף' for bodyweight, reps = prescribed target.
 */
export function quickLogPlaceholders(
  exercise: Exercise,
  units: Units,
  existing: ExerciseLog | undefined,
  history: ExerciseLog[],
): { weight: string; reps: string } {
  const last = lastLoggedSet(existing, history);
  return {
    weight: last?.weightKg ? String(roundLoad(toDisplay(last.weightKg, units))) : 'גוף',
    reps: String(parseTargetReps(exercise.reps) ?? last?.reps ?? ''),
  };
}

export type QuickSetValidation = { ok: true; set: SetLog } | { ok: false; error: string };

/**
 * Same validation as ExerciseLogger.save, for a single quick set.
 * Empty weight means bodyweight (0 kg); reps is required.
 */
export function validateQuickSet(weightStr: string, repsStr: string, units: Units): QuickSetValidation {
  const repsTrim = repsStr.trim();
  if (!repsTrim) return { ok: false, error: 'יש להזין מספר חזרות.' };
  const reps = Number(repsTrim);
  if (!Number.isInteger(reps) || reps < 1 || reps > 100)
    return { ok: false, error: 'מספר החזרות צריך להיות מספר שלם בין 1 ל-100.' };
  const weightTrim = weightStr.trim();
  const weight = weightTrim ? Number(weightTrim) : 0;
  if (!Number.isFinite(weight) || weight < 0 || fromDisplay(weight, units) > 500)
    return { ok: false, error: 'יש להזין משקל הגיוני, או להשאיר ריק לתרגילי משקל גוף.' };
  return { ok: true, set: { weightKg: Math.round(fromDisplay(weight, units) * 100) / 100, reps } };
}

/** Append one quick set to the sets already logged this session (never mutates). */
export function appendQuickSet(existing: SetLog[] | undefined, set: SetLog): SetLog[] {
  return [...(existing ?? []), set];
}
