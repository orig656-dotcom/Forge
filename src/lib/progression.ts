import { findLibraryExercise } from '@/data/exercises';
import { roundLoad, sessionScore, topOfRange, usesLoad } from '@/lib/strength';
import type { ExerciseLog, Units } from '@/types';

/**
 * Auto-progression — pure functions over the logs the app already keeps.
 *
 * Rule (in order):
 * 1. No activity for a whole week (>= 7 days) → deload: come back at ~65%
 *    of the last working weight instead of jumping up.
 * 2. First time logging the exercise → no suggestion yet.
 * 3. Hit the top of the target rep range in every set, or beat the previous
 *    best session (Epley 1RM estimate) → add weight: +2.5 kg upper body,
 *    +5 kg lower body (metric; 5 / 10 lb imperial).
 * 4. Otherwise → stay on the same weight and add one rep.
 *
 * Bodyweight work (no load logged) always progresses by reps, never by load.
 * Nothing here writes anything — the caller decides what to render.
 */

/** A full week without any activity triggers a gentle re-entry. */
export const DELOAD_AFTER_DAYS = 7;
/** Deload target as a fraction of the last working weight (65%). */
export const DELOAD_FRACTION = 0.65;

export type BodyPart = 'upper' | 'lower';

const LOWER_BODY_KEYWORDS = [
  'רגל',
  'סקוואט',
  'דדליפט',
  'ירך',
  'שוק',
  'ישבן',
  'אגן',
  'hip',
  'squat',
  'deadlift',
  'leg',
  'glute',
  'calf',
  'quad',
  'hamstring',
];

/** Weight jump for the next session, in kg (imperial callers get the lb step converted to kg). */
export function weightStepKg(bodyPart: BodyPart, units: Units): number {
  if (units === 'metric') return bodyPart === 'lower' ? 5 : 2.5;
  return bodyPart === 'lower' ? 10 / 2.20462 : 5 / 2.20462;
}

/**
 * Lower body = the exercise library's `legs` category. Unknown exercises fall
 * back to Hebrew/English lower-body keywords; anything else is upper body
 * (+2.5 kg), the safe default.
 */
export function classifyBodyPart(exerciseName: string): BodyPart {
  const lib = findLibraryExercise(exerciseName);
  if (lib) return lib.category === 'legs' ? 'lower' : 'upper';
  const key = exerciseName.trim().toLowerCase();
  return LOWER_BODY_KEYWORDS.some((w) => key.includes(w)) ? 'lower' : 'upper';
}

export type Progression =
  | { kind: 'first-time' }
  | {
      kind: 'add-weight';
      nextWeightKg: number;
      stepKg: number;
      bodyPart: BodyPart;
      reason: 'top-of-range' | 'new-best';
      lastWeightKg: number;
      topReps: number | null;
    }
  | { kind: 'add-rep'; weightKg: number; topReps: number | null }
  | { kind: 'deload'; deloadWeightKg: number; lastWeightKg: number; daysSinceLastActive: number };

export type ProgressionInput = {
  /** Logs for this exercise, any order (newest-first is fine). */
  history: ExerciseLog[];
  /** Target rep range from the plan, e.g. "8-12". */
  targetReps: string;
  units: Units;
  /**
   * Date of the user's most recent activity of any kind (workout, exercise
   * log or activity). When omitted, falls back to this exercise's last log —
   * less exact, since the user may have trained other things since.
   */
  lastActiveAt?: string | Date | null;
  now?: Date;
};

const DAY = 86_400_000;

export function daysSince(date: string | Date, now = new Date()): number {
  return Math.max(0, Math.floor((now.getTime() - new Date(date).getTime()) / DAY));
}

export function nextProgression(input: ProgressionInput): Progression {
  const now = input.now ?? new Date();
  const sorted = [...input.history].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  const last = sorted[0];
  if (!last) return { kind: 'first-time' };

  const heaviest = Math.max(0, ...last.sets.map((s) => s.weightKg));

  // 1. Deload first: a whole missed week means re-enter gently, never jump up.
  const lastActiveAt = input.lastActiveAt ?? last.date;
  const inactiveDays = daysSince(lastActiveAt, now);
  if (inactiveDays >= DELOAD_AFTER_DAYS && heaviest > 0) {
    return {
      kind: 'deload',
      deloadWeightKg: roundLoad(heaviest * DELOAD_FRACTION),
      lastWeightKg: heaviest,
      daysSinceLastActive: inactiveDays,
    };
  }

  const top = topOfRange(input.targetReps);
  const hitAll = top !== null && last.sets.length > 0 && last.sets.every((s) => s.reps >= top);

  // 2. New best = this session's estimated 1RM beats every earlier session.
  // Needs at least two sessions: a single first log is never a "new best".
  const loaded = usesLoad(sorted);
  const previousBest = Math.max(0, ...sorted.slice(1).map((h) => sessionScore(h, loaded)));
  const newBest = sorted.length > 1 && sessionScore(last, loaded) > previousBest;

  // 3. Bodyweight work progresses by reps, never by load.
  if (heaviest === 0) return { kind: 'add-rep', weightKg: 0, topReps: top };

  // 4. Top of range or new best → add weight.
  if (hitAll || newBest) {
    const bodyPart = classifyBodyPart(last.exercise);
    const stepKg = weightStepKg(bodyPart, input.units);
    return {
      kind: 'add-weight',
      nextWeightKg: roundLoad(heaviest + stepKg),
      stepKg,
      bodyPart,
      reason: hitAll ? 'top-of-range' : 'new-best',
      lastWeightKg: heaviest,
      topReps: top,
    };
  }

  // 5. Otherwise: same weight, one more rep.
  return { kind: 'add-rep', weightKg: heaviest, topReps: top };
}
