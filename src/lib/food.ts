import type { Food } from '@/data/foods';
import { findFood } from '@/data/foods';
import { toDateKey, type RetentionState } from '@/lib/retention';
import type { Targets } from '@/lib/nutrition';

/** localStorage key (the `forge.` prefix is added by useStoredState). */
export const FOOD_LOG_KEY = 'foodLog';

export type MealId = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export const MEAL_LABELS: Record<MealId, string> = {
  breakfast: 'ארוחת בוקר',
  lunch: 'ארוחת צהריים',
  dinner: 'ארוחת ערב',
  snack: 'נשנוש',
};

export const MEAL_ORDER: MealId[] = ['breakfast', 'lunch', 'dinner', 'snack'];

export type Macros = { kcal: number; protein: number; carbs: number; fat: number };

export type FoodEntry = {
  id: string;
  /** ISO timestamp of when the entry was logged. */
  date: string;
  meal: MealId;
  /** Library food id, when the entry came from the database; absent for custom foods. */
  foodId?: string;
  /** Display name (library name or the custom name the user typed). */
  name: string;
  grams: number;
  /** Macros already scaled to `grams` (see scaleMacros). */
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  /** True when the user typed the macros manually instead of picking a library food. */
  custom?: boolean;
};

/** Scale per-100g macros to a given weight in grams (rounded to 1 decimal, kcal to whole). */
export function scaleMacros(per100: Macros, grams: number): Macros {
  const f = Math.max(0, grams) / 100;
  return {
    kcal: Math.round(per100.kcal * f),
    protein: Math.round(per100.protein * f * 10) / 10,
    carbs: Math.round(per100.carbs * f * 10) / 10,
    fat: Math.round(per100.fat * f * 10) / 10,
  };
}

/** Macros for a library food at a given weight. */
export function macrosForFood(food: Food, grams: number): Macros {
  return scaleMacros(food, grams);
}

export type NewFoodEntryInput = {
  meal: MealId;
  food: Food;
  grams: number;
  /** ISO timestamp for the entry — defaults to now. Pass a past day's date to log for that day. */
  date?: string;
};

export function buildEntry(input: NewFoodEntryInput): FoodEntry {
  const macros = macrosForFood(input.food, input.grams);
  return {
    id: crypto.randomUUID(),
    date: input.date ?? new Date().toISOString(),
    meal: input.meal,
    foodId: input.food.id,
    name: input.food.he,
    grams: input.grams,
    ...macros,
  };
}

export function buildCustomEntry(input: { meal: MealId; name: string; grams: number; per100: Macros; date?: string }): FoodEntry {
  const macros = scaleMacros(input.per100, input.grams);
  return {
    id: crypto.randomUUID(),
    date: input.date ?? new Date().toISOString(),
    meal: input.meal,
    name: input.name.trim(),
    grams: input.grams,
    ...macros,
    custom: true,
  };
}

/** Round a stored macro value the way entries store it (kcal whole, the rest 1 decimal). */
function roundStored(value: number, whole: boolean): number {
  const v = Math.max(0, Number.isFinite(value) ? value : 0);
  return whole ? Math.round(v) : Math.round(v * 10) / 10;
}

/**
 * Quick Add (MyFitnessPal-style): the user types the totals actually eaten —
 * calories, protein, carbs and fat for the portion — instead of per-100g
 * values. Totals are stored directly on the entry (no back-computed per-100g
 * values), so totalsVsTargets and the entry list work with no special cases.
 * Grams is optional (0 when the user doesn't know the weight).
 */
export function buildQuickEntry(input: {
  meal: MealId;
  /** Optional name — defaults to "הוספה מהירה" when blank. */
  name?: string;
  /** Totals for the portion actually eaten. */
  totals: Macros;
  /** Optional weight of the portion in grams. */
  grams?: number;
  date?: string;
}): FoodEntry {
  const name = input.name?.trim() || 'הוספה מהירה';
  return {
    id: crypto.randomUUID(),
    date: input.date ?? new Date().toISOString(),
    meal: input.meal,
    name,
    grams: Math.max(0, input.grams ?? 0),
    kcal: roundStored(input.totals.kcal, true),
    protein: roundStored(input.totals.protein, false),
    carbs: roundStored(input.totals.carbs, false),
    fat: roundStored(input.totals.fat, false),
    custom: true,
  };
}

/**
 * Edit a logged entry in place: replaces the stored totals (and grams) with
 * the given values. Nothing is rescaled and the library is never touched —
 * for an entry built from a library food this overrides that entry only.
 */
export function updateFoodEntry(
  entry: FoodEntry,
  patch: Partial<Pick<FoodEntry, 'grams' | 'kcal' | 'protein' | 'carbs' | 'fat'>>,
): FoodEntry {
  return {
    ...entry,
    grams: patch.grams !== undefined ? Math.max(0, patch.grams) : entry.grams,
    kcal: patch.kcal !== undefined ? roundStored(patch.kcal, true) : entry.kcal,
    protein: patch.protein !== undefined ? roundStored(patch.protein, false) : entry.protein,
    carbs: patch.carbs !== undefined ? roundStored(patch.carbs, false) : entry.carbs,
    fat: patch.fat !== undefined ? roundStored(patch.fat, false) : entry.fat,
  };
}

/** All entries logged on a given local day (`YYYY-MM-DD`, defaults to today). */
export function entriesForDay(entries: FoodEntry[], day: string = toDateKey(new Date())): FoodEntry[] {
  return entries.filter((e) => toDateKey(e.date) === day);
}

/** Local `YYYY-MM-DD` key shifted by `days` (negative = past days). */
export function shiftDayKey(dayKey: string, days: number): string {
  const [y, m, d] = dayKey.split('-').map(Number);
  return toDateKey(new Date(y, (m || 1) - 1, (d || 1) + days));
}

const dayFormatter = new Intl.DateTimeFormat('he-IL', { weekday: 'long', day: 'numeric', month: 'long' });

/** Hebrew label for a day key: "היום" / "אתמול" / "יום רביעי, 24 בדצמבר". */
export function dayLabel(dayKey: string): string {
  const today = toDateKey(new Date());
  if (dayKey === today) return 'היום';
  if (dayKey === shiftDayKey(today, -1)) return 'אתמול';
  const [y, m, d] = dayKey.split('-').map(Number);
  return dayFormatter.format(new Date(y, (m || 1) - 1, d || 1));
}

export function dayTotals(entries: FoodEntry[]): Macros {
  return entries.reduce<Macros>(
    (sum, e) => ({
      kcal: sum.kcal + e.kcal,
      protein: Math.round((sum.protein + e.protein) * 10) / 10,
      carbs: Math.round((sum.carbs + e.carbs) * 10) / 10,
      fat: Math.round((sum.fat + e.fat) * 10) / 10,
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  );
}

export type TotalsVsTargets = {
  totals: Macros;
  targets: Macros;
  /** Calories left for the day (negative = over target). */
  remainingKcal: number;
  /** Fraction of each target consumed, 0..1+ (clamped for display by the UI). */
  progress: { kcal: number; protein: number; carbs: number; fat: number };
};

/** Daily totals compared against the user's plan targets (from computeTargets). */
export function totalsVsTargets(entries: FoodEntry[], targets: Targets): TotalsVsTargets {
  const totals = dayTotals(entries);
  const targetMacros: Macros = {
    kcal: targets.kcal,
    protein: targets.protein.grams,
    carbs: targets.carbs.grams,
    fat: targets.fat.grams,
  };
  return {
    totals,
    targets: targetMacros,
    remainingKcal: targetMacros.kcal - totals.kcal,
    progress: {
      kcal: targetMacros.kcal ? totals.kcal / targetMacros.kcal : 0,
      protein: targetMacros.protein ? totals.protein / targetMacros.protein : 0,
      carbs: targetMacros.carbs ? totals.carbs / targetMacros.carbs : 0,
      fat: targetMacros.fat ? totals.fat / targetMacros.fat : 0,
    },
  };
}

/** Re-resolve a stored entry's name from the library (falls back to the stored name). */
export function entryDisplayName(entry: FoodEntry): string {
  if (entry.foodId) return findFood(entry.foodId)?.he ?? entry.name;
  return entry.name;
}

// ------------------------------------------------------- retention quest hook

/**
 * Bank the retention "log-extra" quest for a day, in exactly the shape
 * RetentionHome uses: append `'log-extra'` to `questDays[dayKey]` when it is
 * not already there (idempotent — calling it again for the same day is a
 * no-op, so XP can never double-count). Food logging is an extra log, so
 * logging food for a day completes the quest for that day.
 *
 * This is a pure helper — the caller owns the state update, e.g.
 * `onRetentionChange((prev) => bankFoodQuest(prev))`. It deliberately does
 * NOT touch `retention.ts`: quest completion there is derived from logs, and
 * food entries live in `forge.foodLog`, so the quest is banked here at the
 * moment the first food entry of the day is added.
 */
export function bankFoodQuest(retention: RetentionState, dayKey: string = toDateKey(new Date())): RetentionState {
  const done = retention.questDays[dayKey] ?? [];
  if (done.includes('log-extra')) return retention;
  return { ...retention, questDays: { ...retention.questDays, [dayKey]: [...done, 'log-extra'] } };
}
