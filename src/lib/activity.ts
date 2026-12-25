import { startOfWeek } from '@/lib/format';
import type { ActivityLog, ExerciseLog, Goal, WeightEntry, WorkoutLogEntry } from '@/types';

const DAY = 86_400_000;
/** Up to this many rest days in a row keep the daily streak alive. */
const MAX_REST_GAP = 2;
const MIN_WEEKLY_SESSIONS = 2;

export const GOAL_LABELS: Record<Goal, string> = { muscle_gain: 'עלייה במסה', weight_loss: 'ירידה במשקל' };

export const normalizeGoal = (goal: unknown): Goal => (goal === 'weight_loss' ? 'weight_loss' : 'muscle_gain');

const dayStart = (iso: string | Date) => {
  const d = new Date(iso);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

export function activeDays(workoutLog: WorkoutLogEntry[], exerciseLogs: ExerciseLog[], activities: ActivityLog[]): number[] {
  const set = new Set<number>();
  for (const l of workoutLog) set.add(dayStart(l.date));
  for (const l of exerciseLogs) set.add(dayStart(l.date));
  for (const a of activities) set.add(dayStart(a.date));
  return [...set].sort((a, b) => a - b);
}

export type Streak = {
  /** Consecutive weeks (ending this week or last week) with at least MIN_WEEKLY_SESSIONS active days. */
  weeks: number;
  /** Length in calendar days of the current consistent run, where rest gaps of up to MAX_REST_GAP days are allowed. */
  days: number;
  /** Active training/run/combat days inside the current consistent run. */
  activeInRun: number;
  totalActiveDays: number;
};

export function computeStreak(days: number[], now = new Date()): Streak {
  const empty = { weeks: 0, days: 0, activeInRun: 0, totalActiveDays: days.length };
  if (!days.length) return empty;
  const today = dayStart(now);
  const last = days[days.length - 1];

  let runDays = 0;
  let activeInRun = 0;
  if ((today - last) / DAY <= MAX_REST_GAP + 1) {
    let start = last;
    activeInRun = 1;
    for (let i = days.length - 2; i >= 0; i--) {
      if ((start - days[i]) / DAY - 1 > MAX_REST_GAP) break;
      start = days[i];
      activeInRun++;
    }
    runDays = Math.round((today - start) / DAY) + 1;
  }

  const perWeek = new Map<number, number>();
  for (const d of days) {
    const w = startOfWeek(new Date(d)).getTime();
    perWeek.set(w, (perWeek.get(w) ?? 0) + 1);
  }
  let weeks = 0;
  let cursor = startOfWeek(now).getTime();
  if ((perWeek.get(cursor) ?? 0) < MIN_WEEKLY_SESSIONS) cursor -= 7 * DAY;
  while ((perWeek.get(cursor) ?? 0) >= MIN_WEEKLY_SESSIONS) {
    weeks++;
    cursor -= 7 * DAY;
  }

  return { weeks, days: runDays, activeInRun, totalActiveDays: days.length };
}

export const sortWeights = (weights: WeightEntry[]) => [...weights].sort((a, b) => a.date.localeCompare(b.date));

/** Latest weight vs. the most recent entry recorded on or before `since` (or the entry ~7+ days before the latest when no date given). */
export function weightChange(weights: WeightEntry[], since?: string): { current: number; previous: number; delta: number; previousDate: string } | null {
  const sorted = sortWeights(weights);
  if (sorted.length < 2) return null;
  const current = sorted[sorted.length - 1];
  const cutoff = since ? new Date(since).getTime() : new Date(current.date).getTime() - 7 * DAY;
  const candidates = sorted.slice(0, -1).filter((w) => new Date(w.date).getTime() <= cutoff);
  const previous = candidates.length ? candidates[candidates.length - 1] : sorted[0];
  return { current: current.weightKg, previous: previous.weightKg, delta: current.weightKg - previous.weightKg, previousDate: previous.date };
}

/** Average body weight per calendar week (Monday start), oldest first. */
export function weeklyAverages(weights: WeightEntry[]): { weekStart: string; avgKg: number; count: number }[] {
  const map = new Map<number, number[]>();
  for (const w of weights) {
    const k = startOfWeek(new Date(w.date)).getTime();
    map.set(k, [...(map.get(k) ?? []), w.weightKg]);
  }
  return [...map.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([k, list]) => ({ weekStart: new Date(k).toISOString(), avgKg: list.reduce((s, v) => s + v, 0) / list.length, count: list.length }));
}
