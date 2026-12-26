import { describe, expect, it } from 'vitest';
import {
  forgeActivityToHealthWorkout,
  forgeStrengthSessionToHealthWorkout,
  forgeWeightToHealthSample,
  healthSampleToForgeWeight,
  healthWorkoutDurationMin,
  healthWorkoutTypeLabel,
  kgToLb,
  latestWeightEntry,
  lbToKg,
} from '@/lib/health';

describe('kgToLb / lbToKg', () => {
  it('converts 80 kg to ~176.4 lb and back', () => {
    expect(kgToLb(80)).toBeCloseTo(176.4, 1);
    expect(lbToKg(176.4)).toBeCloseTo(80, 1);
  });

  it('round-trips within 0.1 kg', () => {
    for (const kg of [45, 62.5, 90, 120]) {
      expect(lbToKg(kgToLb(kg))).toBeCloseTo(kg, 1);
    }
  });

  it('rounds to 1 decimal', () => {
    expect(kgToLb(70)).toBe(154.3);
    expect(lbToKg(100)).toBe(45.4);
  });
});

describe('forgeWeightToHealthSample / healthSampleToForgeWeight', () => {
  it('maps a Forge entry to a HealthKit sample and back', () => {
    const entry = { date: '2026-12-20T08:00:00.000Z', weightKg: 82.4 };
    const sample = forgeWeightToHealthSample(entry);
    expect(sample).toEqual({ value: 82.4, date: '2026-12-20T08:00:00.000Z' });
    expect(healthSampleToForgeWeight(sample!)).toEqual(entry);
  });

  it('rejects invalid entries and samples', () => {
    expect(forgeWeightToHealthSample({ date: '2026-12-20T08:00:00.000Z', weightKg: 0 })).toBeNull();
    expect(forgeWeightToHealthSample({ date: '2026-12-20T08:00:00.000Z', weightKg: NaN })).toBeNull();
    expect(forgeWeightToHealthSample({ date: 'not-a-date', weightKg: 80 })).toBeNull();
    expect(healthSampleToForgeWeight({ value: -5, date: '2026-12-20T08:00:00.000Z' })).toBeNull();
    expect(healthSampleToForgeWeight({ value: 80, date: 'garbage' })).toBeNull();
  });
});

describe('latestWeightEntry', () => {
  it('returns the newest entry by date, or null for an empty log', () => {
    expect(latestWeightEntry([])).toBeNull();
    const entries = [
      { date: '2026-12-18T08:00:00.000Z', weightKg: 81 },
      { date: '2026-12-22T08:00:00.000Z', weightKg: 80.2 },
      { date: '2026-12-20T08:00:00.000Z', weightKg: 80.8 },
    ];
    expect(latestWeightEntry(entries)).toEqual(entries[1]);
  });
});

describe('forgeActivityToHealthWorkout', () => {
  it('maps a run to a running workout with end = start + duration', () => {
    const workout = forgeActivityToHealthWorkout(
      { kind: 'run', date: '2026-12-24T07:00:00.000Z', durationMin: 40, distanceKm: 5 },
      80,
    );
    expect(workout).not.toBeNull();
    expect(workout!.activityType).toBe('running');
    expect(workout!.startDate).toBe('2026-12-24T07:00:00.000Z');
    expect(workout!.endDate).toBe('2026-12-24T07:40:00.000Z');
    // ~1 kcal per kg per km: 5 km * 80 kg = 400 kcal.
    expect(workout!.totalEnergyBurned).toBe(400);
  });

  it('maps combat to HIIT and other activities to mixed cardio, without energy', () => {
    const combat = forgeActivityToHealthWorkout({ kind: 'combat', date: '2026-12-24T18:00:00.000Z', durationMin: 60 });
    expect(combat!.activityType).toBe('highIntensityIntervalTraining');
    expect(combat!.totalEnergyBurned).toBeUndefined();
    const other = forgeActivityToHealthWorkout({ kind: 'other', date: '2026-12-24T18:00:00.000Z', durationMin: 20 });
    expect(other!.activityType).toBe('mixedCardio');
  });

  it('defaults to 30 minutes for a bad duration and returns null for a bad date', () => {
    const workout = forgeActivityToHealthWorkout({ kind: 'run', date: '2026-12-24T07:00:00.000Z', durationMin: 0 });
    expect(healthWorkoutDurationMin(workout!)).toBe(30);
    expect(forgeActivityToHealthWorkout({ kind: 'run', date: 'nope', durationMin: 30 })).toBeNull();
  });

  it('does not estimate energy for a run without distance or body weight', () => {
    const noDistance = forgeActivityToHealthWorkout({ kind: 'run', date: '2026-12-24T07:00:00.000Z', durationMin: 30 }, 80);
    expect(noDistance!.totalEnergyBurned).toBeUndefined();
    const noWeight = forgeActivityToHealthWorkout(
      { kind: 'run', date: '2026-12-24T07:00:00.000Z', durationMin: 30, distanceKm: 5 },
    );
    expect(noWeight!.totalEnergyBurned).toBeUndefined();
  });
});

describe('forgeStrengthSessionToHealthWorkout', () => {
  it('maps a strength session to traditional strength training, defaulting to 45 min', () => {
    const workout = forgeStrengthSessionToHealthWorkout({ date: '2026-12-23T17:30:00.000Z' });
    expect(workout).toEqual({
      activityType: 'traditionalStrengthTraining',
      startDate: '2026-12-23T17:30:00.000Z',
      endDate: '2026-12-23T18:15:00.000Z',
    });
  });

  it('returns null for a bad date', () => {
    expect(forgeStrengthSessionToHealthWorkout({ date: 'bad' })).toBeNull();
  });
});

describe('healthWorkoutDurationMin / healthWorkoutTypeLabel', () => {
  it('measures duration and guards bad dates', () => {
    expect(
      healthWorkoutDurationMin({
        activityType: 'running',
        startDate: '2026-12-24T07:00:00.000Z',
        endDate: '2026-12-24T07:45:00.000Z',
      }),
    ).toBe(45);
    expect(
      healthWorkoutDurationMin({
        activityType: 'running',
        startDate: '2026-12-24T07:45:00.000Z',
        endDate: '2026-12-24T07:00:00.000Z',
      }),
    ).toBe(0);
  });

  it('labels workout types in Hebrew', () => {
    expect(healthWorkoutTypeLabel('traditionalStrengthTraining')).toBe('אימון כוח');
    expect(healthWorkoutTypeLabel('running')).toBe('ריצה');
    expect(healthWorkoutTypeLabel('other')).toBe('אימון');
  });
});
