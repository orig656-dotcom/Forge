import { describe, expect, it } from 'vitest';
import { appendQuickSet, lastLoggedSet, parseTargetReps, quickLogPlaceholders, validateQuickSet } from '@/lib/quickLog';
import type { Exercise, ExerciseLog, SetLog } from '@/types';

function exercise(reps = '8-10'): Exercise {
  return { name: 'לחיצת חזה', sets: 4, reps, rest: '2 דקות' };
}

function log(date: string, sets: SetLog[]): ExerciseLog {
  return { id: date, date, exercise: 'לחיצת חזה', sets };
}

describe('parseTargetReps', () => {
  it('takes the first number of a range', () => {
    expect(parseTargetReps('8-10')).toBe(8);
    expect(parseTargetReps('10-12')).toBe(10);
  });
  it('takes a single number', () => {
    expect(parseTargetReps('10')).toBe(10);
  });
  it('returns undefined when no usable number', () => {
    expect(parseTargetReps('AMRAP')).toBeUndefined();
    expect(parseTargetReps('')).toBeUndefined();
    expect(parseTargetReps('0-5')).toBeUndefined();
    expect(parseTargetReps('150')).toBeUndefined();
  });
});

describe('lastLoggedSet', () => {
  it('prefers the current session last set over history', () => {
    const existing = log('2026-12-30', [
      { weightKg: 60, reps: 8 },
      { weightKg: 62.5, reps: 7 },
    ]);
    const history = [log('2026-12-28', [{ weightKg: 55, reps: 10 }])];
    expect(lastLoggedSet(existing, history)).toEqual({ weightKg: 62.5, reps: 7 });
  });
  it('falls back to the newest history log', () => {
    const history = [log('2026-12-28', [{ weightKg: 55, reps: 10 }]), log('2026-12-26', [{ weightKg: 50, reps: 9 }])];
    expect(lastLoggedSet(undefined, history)).toEqual({ weightKg: 55, reps: 10 });
  });
  it('returns undefined with nothing logged', () => {
    expect(lastLoggedSet(undefined, [])).toBeUndefined();
    expect(lastLoggedSet(log('2026-12-30', []), [])).toBeUndefined();
  });
});

describe('quickLogPlaceholders', () => {
  it('shows last weight and prescribed reps (metric)', () => {
    const history = [log('2026-12-28', [{ weightKg: 60, reps: 10 }])];
    expect(quickLogPlaceholders(exercise('8-10'), 'metric', undefined, history)).toEqual({ weight: '60', reps: '8' });
  });
  it('shows גוף for bodyweight and the target reps', () => {
    const history = [log('2026-12-28', [{ weightKg: 0, reps: 12 }])];
    expect(quickLogPlaceholders(exercise('10-12'), 'metric', undefined, history)).toEqual({ weight: 'גוף', reps: '10' });
  });
  it('converts the weight to imperial display units', () => {
    const history = [log('2026-12-28', [{ weightKg: 60, reps: 8 }])];
    expect(quickLogPlaceholders(exercise('8-10'), 'imperial', undefined, history)).toEqual({ weight: '132.3', reps: '8' });
  });
  it('falls back to the target reps with no history at all', () => {
    expect(quickLogPlaceholders(exercise('8-10'), 'metric', undefined, [])).toEqual({ weight: 'גוף', reps: '8' });
  });
  it('uses the current session last set for the weight placeholder', () => {
    const existing = log('2026-12-30', [{ weightKg: 70, reps: 6 }]);
    expect(quickLogPlaceholders(exercise('8-10'), 'metric', existing, [])).toEqual({ weight: '70', reps: '8' });
  });
});

describe('validateQuickSet', () => {
  it('accepts a normal set (metric)', () => {
    expect(validateQuickSet('60', '8', 'metric')).toEqual({ ok: true, set: { weightKg: 60, reps: 8 } });
  });
  it('accepts empty weight as bodyweight (0 kg)', () => {
    expect(validateQuickSet('', '12', 'metric')).toEqual({ ok: true, set: { weightKg: 0, reps: 12 } });
  });
  it('converts imperial weight back to kg', () => {
    const v = validateQuickSet('132', '8', 'imperial');
    expect(v.ok).toBe(true);
    if (v.ok) expect(v.set.weightKg).toBeCloseTo(59.87, 2);
  });
  it('rejects empty reps', () => {
    const v = validateQuickSet('60', '', 'metric');
    expect(v.ok).toBe(false);
  });
  it('rejects reps outside 1-100 or non-integer', () => {
    for (const reps of ['0', '101', '8.5', 'abc']) {
      expect(validateQuickSet('60', reps, 'metric').ok).toBe(false);
    }
  });
  it('rejects bad or huge weight', () => {
    for (const weight of ['-5', '600', 'abc']) {
      expect(validateQuickSet(weight, '8', 'metric').ok).toBe(false);
    }
  });
});

describe('appendQuickSet', () => {
  it('appends to existing sets without mutating them', () => {
    const existing: SetLog[] = [{ weightKg: 60, reps: 8 }];
    const next = appendQuickSet(existing, { weightKg: 60, reps: 7 });
    expect(next).toEqual([
      { weightKg: 60, reps: 8 },
      { weightKg: 60, reps: 7 },
    ]);
    expect(existing).toEqual([{ weightKg: 60, reps: 8 }]);
  });
  it('starts a fresh list when nothing is logged yet', () => {
    expect(appendQuickSet(undefined, { weightKg: 0, reps: 12 })).toEqual([{ weightKg: 0, reps: 12 }]);
    expect(appendQuickSet([], { weightKg: 60, reps: 8 })).toEqual([{ weightKg: 60, reps: 8 }]);
  });
});
