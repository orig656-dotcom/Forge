import { FEMALE_FACTOR, matchKeyLift, type KeyLift } from '@/data/keyLifts';
import type { ExerciseLog, Sex } from '@/types';

export type TierId = 'bronze' | 'silver' | 'gold' | 'platinum' | 'apex';

export type TierStyle = { id: TierId; name: string; he: string; text: string; bg: string; ring: string; bar: string; glow?: string };

export const TIERS: TierStyle[] = [
  { id: 'bronze', name: 'Bronze', he: 'בסיס יציב', text: 'text-orange-300', bg: 'bg-gradient-to-br from-amber-700/40 to-orange-900/30', ring: 'ring-amber-700/60', bar: 'bg-gradient-to-l from-orange-400 to-amber-700' },
  { id: 'silver', name: 'Silver', he: 'כוח מבוסס', text: 'text-stone-200', bg: 'bg-gradient-to-br from-stone-300/25 to-stone-500/10', ring: 'ring-stone-300/50', bar: 'bg-gradient-to-l from-stone-200 to-stone-400' },
  { id: 'gold', name: 'Gold', he: 'מתקדמים', text: 'text-amber-200', bg: 'bg-gradient-to-br from-amber-300/30 to-yellow-600/15', ring: 'ring-amber-300/60', bar: 'bg-gradient-to-l from-yellow-200 to-amber-400' },
  { id: 'platinum', name: 'Platinum', he: 'רמה גבוהה במיוחד', text: 'text-sky-100', bg: 'bg-gradient-to-br from-sky-200/25 to-cyan-500/15', ring: 'ring-sky-200/60', bar: 'bg-gradient-to-l from-cyan-200 to-sky-400' },
  { id: 'apex', name: 'Apex', he: 'עלית', text: 'text-emerald-200', bg: 'bg-gradient-to-br from-emerald-300/30 to-emerald-600/15', ring: 'ring-emerald-300/70', bar: 'bg-gradient-to-l from-emerald-200 to-emerald-400', glow: 'shadow-[0_0_24px_rgba(110,231,183,0.45)]' },
];

export const WORKING_RULE =
  'משקל העבודה הוא הסט הכבד ביותר עם 3 חזרות ומעלה, מתוך הטוב מבין 3 האימונים האחרונים שתיעדתם בתרגיל. בתרגילי משקל גוף נספר רק המשקל הנוסף (חגורה או אפוד). בתרגילי משקולות נספר משקל של משקולת אחת.';

const MIN_REPS = 3;

export function liftThresholds(lift: KeyLift, sex?: Sex) {
  const f = sex === 'female' ? FEMALE_FACTOR[lift.region] : 1;
  return lift.thresholds.map((t) => t * f);
}

export function bronzeReps(lift: KeyLift, sex?: Sex) {
  const base = lift.bronzeReps ?? 0;
  return sex === 'female' ? Math.max(3, base - 2) : base;
}

export function logsForLift(logs: ExerciseLog[], liftId: string) {
  return logs.filter((l) => matchKeyLift(l.exercise)?.id === liftId).sort((a, b) => a.date.localeCompare(b.date));
}

export type SlotResult = {
  sessions: ExerciseLog[];
  workingKg: number;
  workingReps: number;
  bestReps: number;
  ratio: number;
  /** -1 = below Bronze */
  tier: number;
  progress: number;
  missingKg: number | null;
  missingReps: number | null;
  targets: number[];
};

export function evaluateLift(lift: KeyLift, logs: ExerciseLog[], bodyKg: number, sex?: Sex): SlotResult {
  const sessions = logsForLift(logs, lift.id);
  const th = liftThresholds(lift, sex);
  const targets = th.map((t) => t * bodyKg);
  const recent = sessions.slice(-3);
  let workingKg = 0;
  let workingReps = 0;
  let bestReps = 0;
  for (const s of recent) {
    for (const set of s.sets) {
      bestReps = Math.max(bestReps, set.reps);
      if (set.reps >= MIN_REPS && (set.weightKg > workingKg || (set.weightKg === workingKg && set.reps > workingReps))) {
        workingKg = set.weightKg;
        workingReps = set.reps;
      }
    }
  }
  const ratio = bodyKg > 0 ? workingKg / bodyKg : 0;
  const bw = lift.kind === 'bodyweight';
  const needReps = bronzeReps(lift, sex);

  let tier = -1;
  if (sessions.length) {
    if (bw ? bestReps >= needReps || workingKg > 0 : ratio >= th[0]) tier = 0;
    for (let i = 1; i < th.length; i++) if (tier >= 0 && ratio >= th[i]) tier = i;
  }

  let progress = 1;
  let missingKg: number | null = null;
  let missingReps: number | null = null;
  if (tier < th.length - 1) {
    if (tier === -1 && bw) {
      missingReps = Math.max(1, needReps - bestReps);
      progress = needReps ? Math.min(1, bestReps / needReps) : 0;
    } else {
      const from = tier === -1 ? 0 : th[tier];
      const to = th[tier + 1];
      progress = to > from ? Math.max(0, Math.min(1, (ratio - from) / (to - from))) : 0;
      missingKg = Math.max(0.5, to * bodyKg - workingKg);
    }
  }

  return { sessions, workingKg, workingReps, bestReps, ratio, tier, progress, missingKg, missingReps, targets };
}
