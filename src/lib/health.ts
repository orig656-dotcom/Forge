import type { ActivityKind, WeightEntry } from '@/types';

/**
 * Pure Apple Health (HealthKit) mapping logic — no Capacitor imports here,
 * so this file is unit-testable in node and safe to import on web.
 *
 * HealthKit stores weight in kilograms and workouts as HKWorkout objects
 * (activity type + start/end dates + total energy burned). Forge stores
 * weight in kg and workouts as plan check-ins / exercise logs / activities.
 */

// ------------------------------------------------------------------ weight

export const KG_PER_LB = 0.45359237;

/** Kilograms → pounds, rounded to 1 decimal (HealthKit display precision). */
export function kgToLb(kg: number): number {
  return Math.round((kg / KG_PER_LB) * 10) / 10;
}

/** Pounds → kilograms, rounded to 1 decimal. */
export function lbToKg(lb: number): number {
  return Math.round(lb * KG_PER_LB * 10) / 10;
}

/** A HealthKit body-mass sample, as Forge understands it. */
export type HealthWeightSample = {
  /** Kilograms. */
  value: number;
  /** ISO date string (start of the sample). */
  date: string;
};

/**
 * A Forge weight-log entry → a HealthKit body-mass sample.
 * Returns null for entries that cannot be represented (bad number/date).
 */
export function forgeWeightToHealthSample(entry: WeightEntry): HealthWeightSample | null {
  if (!entry || typeof entry.weightKg !== 'number' || !Number.isFinite(entry.weightKg) || entry.weightKg <= 0) {
    return null;
  }
  const date = new Date(entry.date);
  if (Number.isNaN(date.getTime())) return null;
  return { value: Math.round(entry.weightKg * 10) / 10, date: date.toISOString() };
}

/**
 * A HealthKit body-mass sample → a Forge weight-log entry.
 * Returns null for samples that cannot be represented (bad value/date).
 */
export function healthSampleToForgeWeight(sample: HealthWeightSample): WeightEntry | null {
  if (!sample || typeof sample.value !== 'number' || !Number.isFinite(sample.value) || sample.value <= 0) {
    return null;
  }
  const date = new Date(sample.date);
  if (Number.isNaN(date.getTime())) return null;
  return { date: date.toISOString(), weightKg: Math.round(sample.value * 10) / 10 };
}

/** The newest Forge weight entry (by date), or null when the log is empty. */
export function latestWeightEntry(entries: WeightEntry[]): WeightEntry | null {
  let latest: WeightEntry | null = null;
  for (const entry of entries) {
    if (!entry || typeof entry.weightKg !== 'number' || !Number.isFinite(entry.weightKg)) continue;
    if (new Date(entry.date).getTime() >= new Date(latest?.date ?? 0).getTime()) latest = entry;
  }
  return latest;
}

// ----------------------------------------------------------------- workouts

/** HealthKit workout activity types Forge can produce. */
export type HealthWorkoutType =
  | 'traditionalStrengthTraining'
  | 'functionalStrengthTraining'
  | 'running'
  | 'highIntensityIntervalTraining'
  | 'mixedCardio'
  | 'other';

/** A HealthKit workout, as Forge understands it (subset of HKWorkout). */
export type HealthWorkout = {
  activityType: HealthWorkoutType;
  /** ISO start date. */
  startDate: string;
  /** ISO end date. */
  endDate: string;
  /** Active energy burned, kilocalories. Omitted when unknown. */
  totalEnergyBurned?: number;
};

/** A Forge activity (run / combat / other) with the fields a workout needs. */
export type ForgeActivityInput = {
  kind: ActivityKind;
  date: string;
  /** Duration in minutes. */
  durationMin: number;
  /** Distance in km, for runs. */
  distanceKm?: number;
};

const ACTIVITY_TYPE_BY_KIND: Record<ActivityKind, HealthWorkoutType> = {
  run: 'running',
  combat: 'highIntensityIntervalTraining',
  other: 'mixedCardio',
};

/**
 * Map a Forge activity to a HealthKit workout.
 *
 * Duration defaults to 30 minutes when missing/invalid, and the end date is
 * start + duration. Energy is estimated only for runs (roughly 1 kcal per kg
 * per km); without a body weight or a distance it is left unknown instead of
 * invented. Returns null when the date is not parseable.
 */
export function forgeActivityToHealthWorkout(
  activity: ForgeActivityInput,
  bodyWeightKg?: number,
): HealthWorkout | null {
  const start = new Date(activity.date);
  if (Number.isNaN(start.getTime())) return null;
  const durationMin = Number.isFinite(activity.durationMin) && activity.durationMin > 0 ? activity.durationMin : 30;
  const end = new Date(start.getTime() + durationMin * 60_000);
  const workout: HealthWorkout = {
    activityType: ACTIVITY_TYPE_BY_KIND[activity.kind] ?? 'other',
    startDate: start.toISOString(),
    endDate: end.toISOString(),
  };
  if (
    activity.kind === 'run' &&
    typeof activity.distanceKm === 'number' &&
    Number.isFinite(activity.distanceKm) &&
    activity.distanceKm > 0 &&
    typeof bodyWeightKg === 'number' &&
    Number.isFinite(bodyWeightKg) &&
    bodyWeightKg > 0
  ) {
    workout.totalEnergyBurned = Math.round(activity.distanceKm * bodyWeightKg);
  }
  return workout;
}

/** A Forge strength session (plan check-in) with the fields a workout needs. */
export type ForgeStrengthSessionInput = {
  /** ISO date the session started. */
  date: string;
  /** Session length in minutes (defaults to 45 when missing/invalid). */
  durationMin?: number;
};

/**
 * Map a Forge strength session (a completed plan day) to a HealthKit workout.
 * Returns null when the date is not parseable.
 */
export function forgeStrengthSessionToHealthWorkout(session: ForgeStrengthSessionInput): HealthWorkout | null {
  const start = new Date(session.date);
  if (Number.isNaN(start.getTime())) return null;
  const durationMin =
    typeof session.durationMin === 'number' && Number.isFinite(session.durationMin) && session.durationMin > 0
      ? session.durationMin
      : 45;
  const end = new Date(start.getTime() + durationMin * 60_000);
  return {
    activityType: 'traditionalStrengthTraining',
    startDate: start.toISOString(),
    endDate: end.toISOString(),
  };
}

/** Duration of a HealthKit workout in whole minutes (0 when dates are bad). */
export function healthWorkoutDurationMin(workout: HealthWorkout): number {
  const start = new Date(workout.startDate).getTime();
  const end = new Date(workout.endDate).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return 0;
  return Math.round((end - start) / 60_000);
}

/** Hebrew label for a HealthKit workout type, for the export summary UI. */
export function healthWorkoutTypeLabel(type: HealthWorkoutType): string {
  switch (type) {
    case 'traditionalStrengthTraining':
      return 'אימון כוח';
    case 'functionalStrengthTraining':
      return 'אימון כוח פונקציונלי';
    case 'running':
      return 'ריצה';
    case 'highIntensityIntervalTraining':
      return 'אימון אינטרוולים';
    case 'mixedCardio':
      return 'קרדיו';
    default:
      return 'אימון';
  }
}
