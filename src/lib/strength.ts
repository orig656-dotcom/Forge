import type { ExerciseLog, SetLog, Units } from '@/types';

const LB = 2.20462;

export const exerciseKey = (name: string) => name.trim().toLowerCase().replace(/\s+/g, ' ');

export const unitLabel = (units: Units) => (units === 'metric' ? 'ק"ג' : 'lb');
export const toDisplay = (kg: number, units: Units) => (units === 'metric' ? kg : kg * LB);
export const fromDisplay = (value: number, units: Units) => (units === 'metric' ? value : value / LB);
export const roundLoad = (value: number) => Math.round(value * 10) / 10;

export function formatLoad(kg: number, units: Units) {
  return `${roundLoad(toDisplay(kg, units))} ${unitLabel(units)}`;
}

export function formatSets(sets: SetLog[], units: Units) {
  return sets.map((s) => (s.weightKg > 0 ? `${roundLoad(toDisplay(s.weightKg, units))}×${s.reps}` : `${s.reps} חזרות`)).join(' · ');
}

// Epley formula
export const estimate1RM = (s: SetLog) => (s.reps <= 1 ? s.weightKg : s.weightKg * (1 + s.reps / 30));

export const usesLoad = (logs: ExerciseLog[]) => logs.some((l) => l.sets.some((s) => s.weightKg > 0));

export function sessionScore(log: ExerciseLog, loaded: boolean) {
  return loaded ? Math.max(0, ...log.sets.map(estimate1RM)) : log.sets.reduce((n, s) => n + s.reps, 0);
}

export function topOfRange(reps: string) {
  const nums = reps.match(/\d+/g);
  return nums ? Math.max(...nums.map(Number)) : null;
}

export function suggestion(last: ExerciseLog | undefined, targetReps: string, units: Units) {
  if (!last) return `פעם ראשונה שתועד התרגיל הזה. בחרו משקל שאפשר להרים ל-${targetReps} חזרות כשנשארות עוד 1-2 חזרות במאגר.`;
  const top = topOfRange(targetReps);
  const heaviest = Math.max(0, ...last.sets.map((s) => s.weightKg));
  const hitAll = top !== null && last.sets.every((s) => s.reps >= top);
  if (heaviest === 0) {
    return hitAll ? 'הגעתם לרף העליון בכל הסטים. הוסיפו 1-2 חזרות לסט או מעט משקל נוסף.' : 'נסו להוסיף חזרה אחת לפחות בסט אחד לעומת הפעם הקודמת.';
  }
  if (hitAll) {
    const step = units === 'metric' ? 2.5 : 5;
    const next = roundLoad(toDisplay(heaviest, units) + step);
    return `בפעם הקודמת הגעתם ל-${top} חזרות בכל סט. הגיע הזמן לעלות: נסו ${next} ${unitLabel(units)}.`;
  }
  return `הישארו על ${formatLoad(heaviest, units)} ונסו להוסיף חזרה אחת. כשכל הסטים יגיעו ל-${top ?? 'יעד'} חזרות, הוסיפו משקל.`;
}
