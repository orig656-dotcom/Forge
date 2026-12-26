import { KEY_LIFTS } from '@/data/keyLifts';
import { activeDays, sortWeights } from '@/lib/activity';
import { estimate1RM, exerciseKey, formatLoad, sessionScore, usesLoad } from '@/lib/strength';
import { logsForLift } from '@/lib/tiers';
import type { ActivityLog, ExerciseLog, Goal, SetLog, Units, WeightEntry, WorkoutLogEntry } from '@/types';

const DAY = 86_400_000;

export type PR = { id: string; key: string; exercise: string; date: string; loaded: boolean; best: SetLog; score: number; previous: number };

function groupByKey(logs: ExerciseLog[]) {
  const groups = new Map<string, ExerciseLog[]>();
  for (const l of [...logs].sort((a, b) => a.date.localeCompare(b.date))) {
    const k = exerciseKey(l.exercise);
    groups.set(k, [...(groups.get(k) ?? []), l]);
  }
  return groups;
}

const bestSet = (log: ExerciseLog, loaded: boolean) =>
  log.sets.reduce<SetLog>((best, s) => ((loaded ? estimate1RM(s) > estimate1RM(best) : s.reps > best.reps) ? s : best), log.sets[0] ?? { weightKg: 0, reps: 0 });

/** Sessions whose score beats every earlier session of the exact same exercise. Newest first. */
export function findPRs(logs: ExerciseLog[]): PR[] {
  const prs: PR[] = [];
  for (const [key, items] of groupByKey(logs)) {
    const loaded = usesLoad(items);
    let top = -Infinity;
    items.forEach((l, i) => {
      if (!l.sets.length) return;
      const score = sessionScore(l, loaded);
      if (i > 0 && score > top && top > 0) prs.push({ id: l.id, key, exercise: l.exercise, date: l.date, loaded, best: bestSet(l, loaded), score, previous: top });
      top = Math.max(top, score);
    });
  }
  return prs.sort((a, b) => b.date.localeCompare(a.date));
}

const workingWeight = (l: ExerciseLog) => {
  const solid = l.sets.filter((s) => s.reps >= 3);
  return Math.max(0, ...(solid.length ? solid : l.sets).map((s) => s.weightKg));
};

export type Badge = {
  id: string;
  title: string;
  description: string;
  earned: boolean;
  progress: number;
  status: string;
  count?: number;
  tone: 'emerald' | 'amber' | 'sky' | 'rose';
};

type Input = {
  goal: Goal;
  weights: WeightEntry[];
  exerciseLogs: ExerciseLog[];
  workoutLog: WorkoutLogEntry[];
  planHistory: { id: string; total: number }[];
  activities: ActivityLog[];
  prs: PR[];
  units: Units;
};

export function completedBlocks(planHistory: { id: string; total: number }[], workoutLog: WorkoutLogEntry[]) {
  const done = new Map<string, Set<string>>();
  for (const l of workoutLog) done.set(l.planId, (done.get(l.planId) ?? new Set()).add(l.key));
  const progress = planHistory.map((p) => (p.total > 0 ? (done.get(p.id)?.size ?? 0) / p.total : 0));
  return { count: progress.filter((p) => p >= 1).length, bestOpen: Math.max(0, ...progress.filter((p) => p < 1)) };
}

function cutStrength(goal: Goal, weights: WeightEntry[], logs: ExerciseLog[], units: Units): Pick<Badge, 'earned' | 'progress' | 'status'> {
  if (goal !== 'weight_loss') return { earned: false, progress: 0, status: 'זמין כשהיעד בפרופיל הוא ירידה במשקל' };
  const sorted = sortWeights(weights);
  const latest = sorted[sorted.length - 1];
  if (!latest) return { earned: false, progress: 0, status: 'תעדו משקל גוף לאורך 4 שבועות לפחות' };
  const latestT = new Date(latest.date).getTime();
  const ref = [...sorted].reverse().find((w) => latestT - new Date(w.date).getTime() >= 28 * DAY);
  if (!ref) {
    const span = sorted.length ? (latestT - new Date(sorted[0].date).getTime()) / DAY : 0;
    return { earned: false, progress: Math.min(0.9, span / 28), status: `עוד ${Math.max(1, Math.ceil(28 - span))} ימים של מעקב משקל` };
  }
  const lost = ref.weightKg - latest.weightKg;
  const refT = new Date(ref.date).getTime();
  let tracked = 0;
  let held = true;
  for (const lift of KEY_LIFTS) {
    const items = logsForLift(logs, lift.id);
    const before = items.filter((l) => new Date(l.date).getTime() <= refT + 7 * DAY);
    const after = items.filter((l) => new Date(l.date).getTime() > refT + 7 * DAY);
    if (!before.length || !after.length) continue;
    const loaded = usesLoad(items);
    const base = Math.max(...before.map((l) => sessionScore(l, loaded)));
    const now = Math.max(...after.slice(-3).map((l) => sessionScore(l, loaded)));
    tracked++;
    if (base > 0 && now < base * 0.97) held = false;
  }
  if (!tracked) return { earned: false, progress: Math.min(0.9, Math.max(0, lost)), status: 'תעדו תרגילי מפתח לפני ובמהלך החיטוב' };
  if (lost < 1) return { earned: false, progress: Math.max(0, Math.min(0.9, lost)), status: `ירידה של ${formatLoad(Math.max(0, lost), units)} מתוך ${formatLoad(1, units)} ב-4 שבועות` };
  if (!held) return { earned: false, progress: 0.6, status: 'הכוח באחד התרגילים ירד ביותר מ-3%' };
  return { earned: true, progress: 1, status: `ירדתם ${formatLoad(lost, units)} והכוח נשמר` };
}

export function computeBadges({ goal, weights, exerciseLogs, workoutLog, planHistory, activities, prs, units }: Input): Badge[] {
  let bestGain = 0;
  for (const items of groupByKey(exerciseLogs).values()) {
    if (items.length < 2 || !usesLoad(items)) continue;
    const first = workingWeight(items[0]);
    if (first <= 0) continue;
    const later = Math.max(...items.slice(1).map(workingWeight));
    bestGain = Math.max(bestGain, (later - first) / first);
  }

  const blocks = completedBlocks(planHistory, workoutLog);
  const since = Date.now() - 42 * DAY;
  const variety = new Set(exerciseLogs.filter((l) => new Date(l.date).getTime() >= since).map((l) => exerciseKey(l.exercise))).size;
  const runs = activities.filter((a) => a.kind === 'run').length;
  // Same "active days" definition as the weekly bars, this-week count and streak:
  // a day counts once whether it came from the workout log, an exercise log or an activity.
  const workouts = activeDays(workoutLog, exerciseLogs, activities).length;
  const cut = cutStrength(goal, weights, exerciseLogs, units);

  return [
    {
      id: 'first-pr',
      title: 'שיא ראשון',
      description: 'שברו שיא אישי בתרגיל כלשהו',
      earned: prs.length > 0,
      progress: prs.length > 0 ? 1 : 0,
      status: prs.length > 0 ? `${prs.length} שיאים עד היום` : 'תעדו תרגיל פעמיים ושפרו את הביצוע',
      count: prs.length > 1 ? prs.length : undefined,
      tone: 'amber',
    },
    {
      id: 'working-up',
      title: 'עלייה במשקל עבודה',
      description: 'משקל העבודה עלה ב-5% לפחות לעומת האימון הראשון בתרגיל',
      earned: bestGain >= 0.05,
      progress: Math.max(0, Math.min(1, bestGain / 0.05)),
      status: bestGain >= 0.05 ? `עלייה של עד ${Math.round(bestGain * 100)}%` : `השיפור הגבוה כרגע: ${Math.max(0, Math.round(bestGain * 100))}% מתוך 5%`,
      tone: 'emerald',
    },
    { id: 'cut-strength', title: 'שמירה על כוח בחיטוב', description: 'ירידה של 1 ק"ג לפחות ב-4 שבועות, בלי ירידה של יותר מ-3% בכוח', ...cut, tone: 'sky' },
    {
      id: 'block',
      title: 'השלמת בלוק',
      description: 'סיימו את כל האימונים בתוכנית אחת',
      earned: blocks.count > 0,
      progress: blocks.count > 0 ? 1 : blocks.bestOpen,
      status: blocks.count > 0 ? `${blocks.count} בלוקים הושלמו` : `${Math.round(blocks.bestOpen * 100)}% מהתוכנית הנוכחית`,
      count: blocks.count > 1 ? blocks.count : undefined,
      tone: 'emerald',
    },
    {
      id: 'variety',
      title: 'גיוון תרגילים מוצלח',
      description: '12 תרגילים שונים לפחות ב-6 השבועות האחרונים',
      earned: variety >= 12,
      progress: Math.min(1, variety / 12),
      status: `${variety} מתוך 12 תרגילים`,
      tone: 'rose',
    },
    {
      id: 'ten-workouts',
      title: '10 ימים פעילים',
      description: 'השלימו 10 ימים פעילים — אימון, תרגיל מתועד, ריצה או לחימה',
      earned: workouts >= 10,
      progress: Math.min(1, workouts / 10),
      status: workouts >= 10 ? `${workouts} ימים פעילים הושלמו` : `${workouts} מתוך 10 ימים פעילים`,
      tone: 'amber',
    },
    {
      id: 'first-run',
      title: 'ריצה ראשונה',
      description: 'תעדו ריצה במדדים. נספר ברצף האימונים',
      earned: runs > 0,
      progress: runs > 0 ? 1 : 0,
      status: runs > 0 ? `${runs} ריצות תועדו` : 'תעדו ריצה בלשונית מדדים',
      tone: 'sky',
    },
  ];
}
