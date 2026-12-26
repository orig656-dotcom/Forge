import { describe, expect, it } from 'vitest';
import {
  bankFoodQuest,
  buildCustomEntry,
  buildEntry,
  dayTotals,
  entriesForDay,
  entryDisplayName,
  macrosForFood,
  scaleMacros,
  totalsVsTargets,
  type FoodEntry,
} from '@/lib/food';
import { findFood } from '@/data/foods';
import type { Targets } from '@/lib/nutrition';
import type { RetentionState } from '@/lib/retention';

const chicken = findFood('chicken-breast');
if (!chicken) throw new Error('test fixture missing: chicken-breast');

describe('scaleMacros', () => {
  it('scales per-100g macros to the given grams', () => {
    expect(scaleMacros({ kcal: 200, protein: 20, carbs: 10, fat: 5 }, 150)).toEqual({
      kcal: 300,
      protein: 30,
      carbs: 15,
      fat: 7.5,
    });
  });

  it('rounds kcal to whole numbers and macros to 1 decimal', () => {
    expect(scaleMacros({ kcal: 101, protein: 3.33, carbs: 0, fat: 0 }, 50)).toEqual({
      kcal: 51, // 50.5 → 51 (Math.round)
      protein: 1.7,
      carbs: 0,
      fat: 0,
    });
  });

  it('treats negative grams as 0', () => {
    expect(scaleMacros({ kcal: 100, protein: 10, carbs: 10, fat: 10 }, -50)).toEqual({
      kcal: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
    });
  });
});

describe('macrosForFood / buildEntry', () => {
  it('builds an entry with macros scaled to the serving', () => {
    const entry = buildEntry({ meal: 'lunch', food: chicken, grams: 200, date: '2026-12-25T12:00:00' });
    expect(entry.meal).toBe('lunch');
    expect(entry.foodId).toBe(chicken.id);
    expect(entry.name).toBe(chicken.he);
    expect(entry.kcal).toBe(chicken.kcal * 2);
    expect(entry.protein).toBe(chicken.protein * 2);
    expect(entry.grams).toBe(200);
    expect(entry.custom).toBeUndefined();
  });

  it('resolves the display name from the library', () => {
    const entry = buildEntry({ meal: 'lunch', food: chicken, grams: 100 });
    expect(entryDisplayName(entry)).toBe(chicken.he);
  });
});

describe('buildCustomEntry', () => {
  it('scales a custom food and marks it custom', () => {
    const entry = buildCustomEntry({
      meal: 'snack',
      name: ' חטיף בדיקה ',
      grams: 50,
      per100: { kcal: 400, protein: 10, carbs: 50, fat: 20 },
      date: '2026-12-25T12:00:00',
    });
    expect(entry.name).toBe('חטיף בדיקה');
    expect(entry.kcal).toBe(200);
    expect(entry.protein).toBe(5);
    expect(entry.custom).toBe(true);
  });
});

describe('dayTotals / totalsVsTargets', () => {
  const entries: FoodEntry[] = [
    buildEntry({ meal: 'breakfast', food: chicken, grams: 100, date: '2026-12-25T08:00:00' }),
    buildCustomEntry({ meal: 'lunch', name: 'אורז', grams: 200, per100: { kcal: 130, protein: 2.7, carbs: 28, fat: 0.3 }, date: '2026-12-25T13:00:00' }),
  ];

  it('sums a day of entries', () => {
    const totals = dayTotals(entries);
    expect(totals.kcal).toBe(chicken.kcal + 260);
    expect(totals.protein).toBeCloseTo(chicken.protein + 5.4);
    expect(totals.carbs).toBeCloseTo(chicken.carbs + 56);
  });

  it('compares totals against targets', () => {
    const targets = {
      kcal: 2000,
      protein: { grams: 150 },
      carbs: { grams: 200 },
      fat: { grams: 70 },
    } as unknown as Targets;
    const vs = totalsVsTargets(entries, targets);
    expect(vs.remainingKcal).toBe(2000 - vs.totals.kcal);
    expect(vs.progress.kcal).toBeCloseTo(vs.totals.kcal / 2000);
    expect(vs.progress.protein).toBeCloseTo(vs.totals.protein / 150);
  });

  it('filters entries by local day', () => {
    expect(entriesForDay(entries, '2026-12-25')).toHaveLength(2);
    expect(entriesForDay(entries, '2026-12-24')).toHaveLength(0);
  });
});

describe('bankFoodQuest', () => {
  it('banks log-extra once and is idempotent', () => {
    const state: RetentionState = { questDays: {}, freezesUsed: {} };
    const once = bankFoodQuest(state, '2026-12-25');
    expect(once.questDays['2026-12-25']).toEqual(['log-extra']);
    const twice = bankFoodQuest(once, '2026-12-25');
    expect(twice).toBe(once);
    expect(twice.questDays['2026-12-25']).toEqual(['log-extra']);
  });

  it('does not touch other days', () => {
    const state: RetentionState = { questDays: { '2026-12-24': ['train'] }, freezesUsed: {} };
    const next = bankFoodQuest(state, '2026-12-25');
    expect(next.questDays['2026-12-24']).toEqual(['train']);
    expect(next.questDays['2026-12-25']).toEqual(['log-extra']);
  });
});

describe('macrosForFood', () => {
  it('matches scaleMacros for a library food', () => {
    expect(macrosForFood(chicken, 250)).toEqual(scaleMacros(chicken, 250));
  });
});
