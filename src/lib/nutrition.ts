import { activeDays, sortWeights, weeklyAverages } from '@/lib/activity';
import { estimate1RM, exerciseKey } from '@/lib/strength';
import type { ActivityLog, ExerciseLog, Goal, Profile, Sex, WeightEntry, WorkoutLogEntry } from '@/types';

const DAY = 86_400_000;
const WINDOW_DAYS = 14;
export const MAX_OFFSET = 600;
export const STEP_KCAL = 150;
export const MEALS_PER_DAY = 4;

export const RATE_TARGETS: Record<Goal, { min: number; max: number }> = {
  muscle_gain: { min: 0.25, max: 0.5 },
  weight_loss: { min: 0.5, max: 1.0 },
};

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const round50 = (v: number) => Math.round(v / 50) * 50;
export const clampOffset = (v: number) => clamp(Math.round(v), -MAX_OFFSET, MAX_OFFSET);

export function currentWeight(profile: Profile, weights: WeightEntry[]) {
  const sorted = sortWeights(weights);
  return sorted.length ? sorted[sorted.length - 1].weightKg : profile.weightKg;
}

export function mifflinBMR(weightKg: number, heightCm: number, age: number, sex?: Sex) {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  if (sex === 'male') return base + 5;
  if (sex === 'female') return base - 161;
  return base - 78;
}

export type ActivityInfo = { daysPerWeek: number; cardioMinPerWeek: number; base: number; bump: number; factor: number };

export function activityFactor(
  workoutLog: WorkoutLogEntry[],
  exerciseLogs: ExerciseLog[],
  activities: ActivityLog[],
  now = new Date(),
): ActivityInfo {
  const since = now.getTime() - WINDOW_DAYS * DAY;
  const days = activeDays(workoutLog, exerciseLogs, activities).filter((d) => d >= since && d <= now.getTime());
  const daysPerWeek = days.length / (WINDOW_DAYS / 7);
  const base = daysPerWeek < 1.5 ? 1.35 : daysPerWeek < 3.5 ? 1.45 : daysPerWeek < 5.5 ? 1.55 : 1.7;
  const cardioMin = activities
    .filter((a) => (a.kind === 'run' || a.kind === 'combat') && new Date(a.date).getTime() >= since)
    .reduce((s, a) => s + Math.max(0, a.durationMin || 0), 0);
  const cardioMinPerWeek = cardioMin / (WINDOW_DAYS / 7);
  const bump = Math.min(0.08, Math.floor(cardioMinPerWeek / 60) * 0.02);
  return { daysPerWeek, cardioMinPerWeek, base, bump, factor: base + bump };
}

export type Macro = { grams: number; kcal: number; pct: number };

export type Targets = {
  goal: Goal;
  weightKg: number;
  sexKnown: boolean;
  bmr: number;
  tdee: number;
  activity: ActivityInfo;
  goalDelta: number;
  baseKcal: number;
  offset: number;
  floor: number;
  kcal: number;
  atFloor: boolean;
  protein: Macro;
  fat: Macro;
  carbs: Macro;
  proteinPerKg: number;
  proteinPerMeal: number;
};

export function computeTargets(profile: Profile, weightKg: number, activity: ActivityInfo, offset = 0): Targets {
  const goal = profile.goal;
  const bmr = mifflinBMR(weightKg, profile.heightCm, profile.age, profile.sex);
  const tdee = bmr * activity.factor;
  const sexFloor = profile.sex === 'male' ? 1500 : profile.sex === 'female' ? 1200 : 1350;
  const floor = Math.ceil(Math.max(bmr * 1.1, sexFloor) / 50) * 50;

  const goalDelta = goal === 'muscle_gain' ? clamp(tdee * 0.1, 200, 350) : -Math.min(tdee * 0.2, 600);
  const baseKcal = Math.max(round50(tdee + goalDelta), floor);
  const raw = round50(baseKcal + clampOffset(offset));
  const kcal = Math.max(raw, floor);

  const proteinPerKg = goal === 'muscle_gain' ? 1.9 : 2.2;
  let proteinG = Math.round(weightKg * proteinPerKg);
  let fatG = Math.round(Math.max(weightKg * 0.8, (kcal * 0.2) / 9));
  if (kcal - proteinG * 4 - fatG * 9 < 0) fatG = Math.round((kcal * 0.2) / 9);
  let carbsG = Math.max(0, Math.round((kcal - proteinG * 4 - fatG * 9) / 4));

  // Carbs floor: at least 50 g/day. Take the missing kcal from fat first (down to
  // 0.5 g/kg or 15% of kcal, whichever is higher), then from protein (down to
  // 1.6 g/kg); as a last resort shave the rest from fat. Total kcal (and the
  // BMR safety floor above) never change — only the split between macros.
  const CARBS_MIN_G = 50;
  if (carbsG < CARBS_MIN_G) {
    let needKcal = (CARBS_MIN_G - carbsG) * 4;
    const fatMinG = Math.round(Math.max(weightKg * 0.5, (kcal * 0.15) / 9));
    const fatTakeKcal = Math.min(Math.max(0, (fatG - fatMinG) * 9), needKcal);
    fatG -= Math.round(fatTakeKcal / 9);
    needKcal -= fatTakeKcal;
    if (needKcal > 0) {
      const proteinMinG = Math.round(weightKg * 1.6);
      const proteinTakeKcal = Math.min(Math.max(0, (proteinG - proteinMinG) * 4), needKcal);
      proteinG -= Math.round(proteinTakeKcal / 4);
      needKcal -= proteinTakeKcal;
    }
    if (needKcal > 0) fatG = Math.max(0, fatG - Math.round(needKcal / 9));
    carbsG = Math.max(0, Math.round((kcal - proteinG * 4 - fatG * 9) / 4));
  }

  const macro = (grams: number, per: number): Macro => ({ grams, kcal: grams * per, pct: Math.round(((grams * per) / kcal) * 100) });
  const protein = macro(proteinG, 4);
  const fat = macro(fatG, 9);
  const carbs = macro(carbsG, 4);
  // Normalise the rounded percentages so they sum to exactly 100%.
  const pctDiff = 100 - (protein.pct + fat.pct + carbs.pct);
  if (pctDiff !== 0) {
    const largest = [protein, fat, carbs].sort((a, b) => b.kcal - a.kcal)[0];
    largest.pct += pctDiff;
  }

  return {
    goal,
    weightKg,
    sexKnown: !!profile.sex,
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    activity,
    goalDelta: Math.round(goalDelta),
    baseKcal,
    offset: clampOffset(offset),
    floor,
    kcal,
    atFloor: kcal <= floor,
    protein,
    fat,
    carbs,
    proteinPerKg,
    proteinPerMeal: Math.round(proteinG / MEALS_PER_DAY),
  };
}

export type RateStatus = 'insufficient' | 'early' | 'on_track' | 'fast' | 'slow';

export type WeightTrend = {
  status: RateStatus;
  /** % of body weight per week; positive = gaining. */
  ratePct: number | null;
  kgPerWeek: number | null;
  weeksSpan: number;
  qualifiedWeeks: number;
};

const MIN_WEEK_ENTRIES = 2;

export function weightTrend(weights: WeightEntry[], goal: Goal, now = new Date()): WeightTrend {
  const recentCut = now.getTime() - 28 * DAY;
  const weeks = weeklyAverages(weights)
    .filter((w) => w.count >= MIN_WEEK_ENTRIES && new Date(w.weekStart).getTime() >= recentCut)
    .slice(-3);
  if (weeks.length < 2) return { status: 'insufficient', ratePct: null, kgPerWeek: null, weeksSpan: 0, qualifiedWeeks: weeks.length };

  const first = weeks[0];
  const last = weeks[weeks.length - 1];
  const span = Math.max(1, Math.round((new Date(last.weekStart).getTime() - new Date(first.weekStart).getTime()) / (7 * DAY)));
  const kgPerWeek = (last.avgKg - first.avgKg) / span;
  const ratePct = (kgPerWeek / first.avgKg) * 100;

  const { min, max } = RATE_TARGETS[goal];
  const progress = goal === 'muscle_gain' ? ratePct : -ratePct;
  let status: RateStatus = progress > max ? 'fast' : progress < min ? 'slow' : 'on_track';
  if (status === 'slow' && span < 2) status = 'early';
  return { status, ratePct, kgPerWeek, weeksSpan: span, qualifiedWeeks: weeks.length };
}

export type PrDrop = { checked: number; dropped: { name: string; pct: number }[]; flagged: boolean };

export function prDrops(logs: ExerciseLog[], now = new Date()): PrDrop {
  const since = now.getTime() - WINDOW_DAYS * DAY;
  const byKey = new Map<string, { name: string; recent: number; prior: number }>();
  for (const log of logs) {
    const best = Math.max(0, ...log.sets.filter((s) => s.weightKg > 0 && s.reps > 0).map(estimate1RM));
    if (!best) continue;
    const key = exerciseKey(log.exercise);
    const entry = byKey.get(key) ?? { name: log.exercise.trim(), recent: 0, prior: 0 };
    if (new Date(log.date).getTime() >= since) entry.recent = Math.max(entry.recent, best);
    else entry.prior = Math.max(entry.prior, best);
    byKey.set(key, entry);
  }
  const compared = [...byKey.values()].filter((e) => e.recent > 0 && e.prior > 0);
  const dropped = compared
    .filter((e) => e.recent < e.prior * 0.95)
    .map((e) => ({ name: e.name, pct: Math.round((1 - e.recent / e.prior) * 100) }))
    .sort((a, b) => b.pct - a.pct);
  return { checked: compared.length, dropped, flagged: dropped.length >= 2 };
}

export type Recommendation = {
  deltaKcal: number;
  title: string;
  detail: string;
  extra?: string;
  tone: 'ok' | 'warn' | 'info';
};

export function recommend(trend: WeightTrend, pr: PrDrop, targets: Targets): Recommendation {
  const loss = targets.goal === 'weight_loss';
  let delta = 0;
  let title: string;
  let detail: string;
  let tone: Recommendation['tone'] = 'warn';

  switch (trend.status) {
    case 'insufficient':
      tone = 'info';
      title = 'צריך עוד קצת נתונים';
      detail =
        'כדי לזהות מגמה אמינה, שקלו את עצמכם 3-4 פעמים בשבוע במשך שבועיים לפחות (בבוקר, אחרי שירותים ולפני אוכל). בינתיים היצמדו ליעד הנוכחי.';
      break;
    case 'early':
      tone = 'info';
      title = 'מוקדם מדי לשנות';
      detail = 'הקצב איטי מהיעד, אבל יש רק שבוע אחד של השוואה. המשיכו עוד שבוע עם אותו יעד ותעדו משקל באופן קבוע לפני שמשנים משהו.';
      break;
    case 'on_track':
      tone = 'ok';
      title = 'אתם בדיוק בקצב';
      detail = 'הקצב נמצא בטווח היעד. אין צורך לשנות קלוריות, המשיכו כך ובדקו שוב בעוד שבוע.';
      break;
    case 'fast':
      delta = loss ? STEP_KCAL : -STEP_KCAL;
      title = loss ? 'הירידה מהירה מדי' : 'העלייה מהירה מדי';
      detail = loss
        ? `ירידה מהירה מדי עלולה לפגוע בשריר ובאנרגיה. הוסיפו ${STEP_KCAL} קק"ל ביום, בעיקר מפחמימות סביב האימון.`
        : `עלייה מהירה מדי מוסיפה בעיקר משקל שאינו שריר. הורידו ${STEP_KCAL} קק"ל ביום, מפחמימות ושומן, והשאירו את החלבון.`;
      break;
    case 'slow':
      delta = loss ? -STEP_KCAL : STEP_KCAL;
      title = loss ? 'הירידה איטית מהיעד' : 'העלייה איטית מהיעד';
      detail = loss
        ? `כבר שבועיים ומעלה הקצב איטי. הורידו ${STEP_KCAL} קק"ל ביום, מפחמימות או שומן, והשאירו את החלבון גבוה.`
        : `כבר שבועיים ומעלה המשקל כמעט לא זז. הוסיפו ${STEP_KCAL} קק"ל ביום, בעיקר מפחמימות.`;
      break;
  }

  let extra: string | undefined;
  if (pr.flagged) {
    if (loss) {
      if (delta < 0) {
        delta = 0;
        title = 'לא מורידים עוד, הביצועים נפגעים';
        extra =
          'הירידה איטית, אבל הכוח יורד במקביל. במקום לקצץ, שקלו הפסקת דיאטה של 1-2 שבועות ברמת התחזוקה, ואז חזרו לגירעון.';
      } else {
        delta = Math.max(delta, 100);
        extra = 'הכוח בירידה בכמה תרגילים. הוסיפו פחמימות סביב האימון (לפני ואחרי). אם זה נמשך, שקלו הפסקת דיאטה קצרה ברמת התחזוקה.';
      }
    } else {
      extra = 'הכוח בירידה בכמה תרגילים למרות עודף קלורי. בדקו שינה והתאוששות, והוסיפו ארוחה עשירה בפחמימות 1-2 שעות לפני האימון.';
    }
    tone = 'warn';
  }

  if (delta < 0 && targets.kcal + delta < targets.floor) {
    const possible = Math.max(0, targets.kcal - targets.floor);
    delta = -Math.floor(possible / 50) * 50;
    if (delta === 0) {
      extra = [extra, 'היעד כבר ברצפה הבטוחה, אז לא נוריד קלוריות. אפשר להוסיף הליכה יומית או צעדים במקום.'].filter(Boolean).join(' ');
    }
  }

  return { deltaKcal: delta, title, detail, extra, tone };
}

export const STATUS_LABEL: Record<RateStatus, string> = {
  insufficient: 'אין מספיק נתונים',
  early: 'מוקדם לקבוע',
  on_track: 'בטווח',
  fast: 'מהיר מדי',
  slow: 'איטי מדי',
};

export function coachContext(t: Targets, trend: WeightTrend, rec: Recommendation): string {
  const goal = t.goal === 'muscle_gain' ? 'muscle gain (lean surplus)' : 'weight loss (moderate deficit)';
  const rate = trend.ratePct === null ? 'not enough weigh-ins yet' : `${trend.ratePct >= 0 ? '+' : ''}${trend.ratePct.toFixed(2)}%/week (${STATUS_LABEL[trend.status]})`;
  const lines = [
    `Goal: ${goal}.`,
    `Daily target: ${t.kcal} kcal${t.offset ? ` (includes manual adjustment ${t.offset > 0 ? '+' : ''}${t.offset})` : ''}${t.sexKnown ? '' : ' (estimate, sex not set)'}.`,
    `Macros: protein ${t.protein.grams} g, carbs ${t.carbs.grams} g, fat ${t.fat.grams} g.`,
    `About ${MEALS_PER_DAY} meals/day, ~${t.proteinPerMeal} g protein per meal.`,
    `Current weight ${t.weightKg.toFixed(1)} kg. Activity ~${t.activity.daysPerWeek.toFixed(1)} active days/week.`,
    `Weight trend: ${rate}. Target rate ${RATE_TARGETS[t.goal].min}-${RATE_TARGETS[t.goal].max}%/week.`,
    `Recommendation: ${rec.title}${rec.deltaKcal ? ` (${rec.deltaKcal > 0 ? '+' : ''}${rec.deltaKcal} kcal suggested)` : ''}.`,
    'Build meal plans that hit these numbers (±5%). Never discuss body fat percentages.',
  ];
  return lines.join('\n').slice(0, 1500);
}
