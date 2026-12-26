import { activeDays } from '@/lib/activity';
import {
  QUESTS,
  questStatusForDay,
  streakWithFreeze,
  type QuestId,
  type RetentionState,
} from '@/lib/retention';
import type {
  ActivityLog,
  ExerciseLog,
  MeasurementEntry,
  WeightEntry,
  WellnessEntry,
  WorkoutLogEntry,
} from '@/types';

/**
 * Home-screen widget data (iOS WidgetKit).
 *
 * The web app computes a small snapshot — today's quests, current streak,
 * whether today is a training day — and, only when running inside the
 * Capacitor native shell, writes it to the shared App Group UserDefaults so
 * the WidgetKit extension can read it. On web this is a no-op.
 *
 * Native write path: `@capacitor/preferences` (loaded dynamically, so the
 * web build never bundles it) with `configure({ group })` pointing at the
 * App Group `group.com.forge.app`. The widget extension reads the same key
 * from the same group. If the Preferences plugin is missing or `configure`
 * is unavailable, the write is skipped silently — the app keeps working.
 */

export const WIDGET_APP_GROUP = 'group.com.forge.app';
export const WIDGET_STORAGE_KEY = 'forge.widget';

/** What the widget shows. Kept tiny — WidgetKit timelines are cheap to rebuild. */
export type WidgetSnapshot = {
  /** Quest ids completed today. */
  questsDone: QuestId[];
  /** Total quests for today (QUESTS.length). */
  questsTotal: number;
  /** Current streak in days (freeze-aware). */
  streakDays: number;
  /** True when today is a training day in the user's plan. */
  isTrainingDay: boolean;
  /** Training-day label (e.g. "יום אימון א׳"), when there is one. */
  dayLabel?: string;
  /** ISO timestamp of the snapshot. */
  updatedAt: string;
};

export type WidgetDataInput = {
  weights: WeightEntry[];
  workoutLog: WorkoutLogEntry[];
  exerciseLogs: ExerciseLog[];
  activities: ActivityLog[];
  measurements: MeasurementEntry[];
  wellness: WellnessEntry[];
  retention: RetentionState;
  isTrainingDay: boolean;
  dayLabel?: string;
  now?: Date;
};

/** Pure snapshot computation — unit-testable, no native calls. */
export function buildWidgetSnapshot(input: WidgetDataInput): WidgetSnapshot {
  const now = input.now ?? new Date();
  const done = questStatusForDay({
    workoutLog: input.workoutLog,
    exerciseLogs: input.exerciseLogs,
    activities: input.activities,
    weights: input.weights,
    measurements: input.measurements,
    wellness: input.wellness,
    date: now,
  });
  const days = activeDays(input.workoutLog, input.exerciseLogs, input.activities);
  const streak = streakWithFreeze(days, input.retention.freezesUsed, now);
  return {
    questsDone: done,
    questsTotal: QUESTS.length,
    streakDays: streak.days,
    isTrainingDay: input.isTrainingDay,
    dayLabel: input.dayLabel,
    updatedAt: now.toISOString(),
  };
}

/** True when running inside the Capacitor native shell (iOS or Android). */
async function isNativeApp(): Promise<boolean> {
  try {
    const specifier = '@capacitor/core';
    const mod = (await import(/* @vite-ignore */ specifier)) as Record<string, unknown>;
    const Capacitor = mod.Capacitor as { isNativePlatform?: () => boolean } | undefined;
    return Capacitor?.isNativePlatform?.() === true;
  } catch {
    return false;
  }
}

/**
 * Compute the widget snapshot and, on native only, write it to the shared
 * App Group UserDefaults. Never throws; on web it does nothing.
 */
export async function updateWidgetData(input: WidgetDataInput): Promise<void> {
  try {
    if (!(await isNativeApp())) return;
    const specifier = '@capacitor/preferences';
    const mod = (await import(/* @vite-ignore */ specifier)) as Record<string, unknown>;
    const Preferences = mod.Preferences as Record<string, unknown> | undefined;
    if (!Preferences || typeof Preferences.set !== 'function') return;
    // Point Preferences at the shared App Group so the widget extension
    // (a separate process) can read the same values.
    if (typeof Preferences.configure === 'function') {
      try {
        await (Preferences.configure as (opts: unknown) => unknown)({ group: WIDGET_APP_GROUP });
      } catch {
        // configure is iOS-only / version-dependent — fall back to the
        // app-local defaults rather than failing the write.
      }
    }
    const snapshot = buildWidgetSnapshot(input);
    await (Preferences.set as (opts: unknown) => unknown)({
      key: WIDGET_STORAGE_KEY,
      value: JSON.stringify(snapshot),
    });
  } catch {
    // Widget sync must never break the app.
  }
}
