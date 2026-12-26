import { describe, expect, it } from 'vitest';
import { nextProgression, type ProgressionInput } from '@/lib/progression';
import type { ExerciseLog } from '@/types';

const NOW = new Date(2026, 11, 25, 12, 0, 0);
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000).toISOString();

function log(exercise: string, sets: Array<{ weightKg: number; reps: number }>, date: string): ExerciseLog {
  return { id: `log-${date}`, date, exercise, sets };
}

const base: Omit<ProgressionInput, 'history'> = { targetReps: '8-12', units: 'metric', now: NOW };

describe('nextProgression', () => {
  it('first time logging an exercise → no suggestion yet', () => {
    expect(nextProgression({ ...base, history: [] })).toEqual({ kind: 'first-time' });
  });

  it('top of the rep range in every set → add weight (+2.5 kg upper body)', () => {
    const history = [
      log('לחיצת חזה', [{ weightKg: 50, reps: 12 }, { weightKg: 50, reps: 12 }], daysAgo(1)),
      log('לחיצת חזה', [{ weightKg: 45, reps: 10 }], daysAgo(4)),
    ];
    const p = nextProgression({ ...base, history, lastActiveAt: daysAgo(1) });
    expect(p.kind).toBe('add-weight');
    if (p.kind === 'add-weight') {
      expect(p.nextWeightKg).toBe(52.5);
      expect(p.stepKg).toBe(2.5);
      expect(p.reason).toBe('top-of-range');
      expect(p.lastWeightKg).toBe(50);
    }
  });

  it('lower body → +5 kg step', () => {
    const history = [
      log('סקוואט', [{ weightKg: 80, reps: 12 }, { weightKg: 80, reps: 12 }], daysAgo(1)),
      log('סקוואט', [{ weightKg: 75, reps: 10 }], daysAgo(4)),
    ];
    const p = nextProgression({ ...base, history, lastActiveAt: daysAgo(1) });
    expect(p.kind).toBe('add-weight');
    if (p.kind === 'add-weight') {
      expect(p.nextWeightKg).toBe(85);
      expect(p.stepKg).toBe(5);
      expect(p.bodyPart).toBe('lower');
    }
  });

  it('new best session (higher estimated 1RM) → add weight even below top of range', () => {
    const history = [
      log('לחיצת חזה', [{ weightKg: 60, reps: 8 }], daysAgo(1)),
      log('לחיצת חזה', [{ weightKg: 50, reps: 8 }], daysAgo(4)),
    ];
    const p = nextProgression({ ...base, history, lastActiveAt: daysAgo(1) });
    expect(p.kind).toBe('add-weight');
    if (p.kind === 'add-weight') expect(p.reason).toBe('new-best');
  });

  it('neither top of range nor new best → same weight, one more rep', () => {
    const history = [log('לחיצת חזה', [{ weightKg: 50, reps: 8 }, { weightKg: 50, reps: 8 }], daysAgo(1))];
    const p = nextProgression({ ...base, history, lastActiveAt: daysAgo(1) });
    expect(p).toEqual({ kind: 'add-rep', weightKg: 50, topReps: 12 });
  });

  it('a whole week without activity → deload to 65%', () => {
    const history = [log('לחיצת חזה', [{ weightKg: 100, reps: 10 }], daysAgo(10))];
    const p = nextProgression({ ...base, history, lastActiveAt: daysAgo(10) });
    expect(p.kind).toBe('deload');
    if (p.kind === 'deload') {
      expect(p.deloadWeightKg).toBe(65);
      expect(p.lastWeightKg).toBe(100);
      expect(p.daysSinceLastActive).toBe(10);
    }
  });

  it('6 days off is not a deload', () => {
    const history = [log('לחיצת חזה', [{ weightKg: 50, reps: 8 }], daysAgo(6))];
    const p = nextProgression({ ...base, history, lastActiveAt: daysAgo(6) });
    expect(p.kind).toBe('add-rep');
  });

  it('bodyweight work progresses by reps, never by load', () => {
    const history = [
      log('שכיבות סמיכה', [{ weightKg: 0, reps: 12 }, { weightKg: 0, reps: 12 }], daysAgo(1)),
      log('שכיבות סמיכה', [{ weightKg: 0, reps: 10 }], daysAgo(4)),
    ];
    const p = nextProgression({ ...base, history, lastActiveAt: daysAgo(1) });
    expect(p).toEqual({ kind: 'add-rep', weightKg: 0, topReps: 12 });
  });

  it('imperial units use the lb step converted to kg', () => {
    const history = [
      log('לחיצת חזה', [{ weightKg: 50, reps: 12 }], daysAgo(1)),
      log('לחיצת חזה', [{ weightKg: 45, reps: 10 }], daysAgo(4)),
    ];
    const p = nextProgression({ ...base, units: 'imperial', history, lastActiveAt: daysAgo(1) });
    expect(p.kind).toBe('add-weight');
    if (p.kind === 'add-weight') expect(p.stepKg).toBeCloseTo(5 / 2.20462, 5);
  });
});
