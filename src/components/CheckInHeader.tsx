import { Flame, Scale, Target } from 'lucide-react';
import { GOAL_LABELS, activeDays, computeStreak, sortWeights, weightChange } from '@/lib/activity';
import { formatDate, formatWeight } from '@/lib/format';
import type { ActivityLog, ExerciseLog, Profile, WeightEntry, WorkoutLogEntry } from '@/types';

type Props = {
  profile: Profile;
  weights: WeightEntry[];
  workoutLog: WorkoutLogEntry[];
  exerciseLogs: ExerciseLog[];
  activities: ActivityLog[];
  previousDate?: string;
  compact?: boolean;
};

function useCheckInStats({ profile, weights, workoutLog, exerciseLogs, activities, previousDate }: Props) {
  const change = weightChange(weights, previousDate);
  const sorted = sortWeights(weights);
  const current = change?.current ?? sorted[sorted.length - 1]?.weightKg ?? profile.weightKg;
  const streak = computeStreak(activeDays(workoutLog, exerciseLogs, activities));
  const delta = change && Math.abs(change.delta) >= 0.05 ? change.delta : 0;
  const onTrack = delta !== 0 && (profile.goal === 'weight_loss' ? delta < 0 : delta > 0);
  const units = profile.units ?? 'metric';
  const deltaText = change ? `${delta > 0 ? '+' : delta < 0 ? '−' : '±'}${formatWeight(Math.abs(delta), units)}` : null;
  const deltaTone = !change || delta === 0 ? 'text-stone-300 bg-stone-800' : onTrack ? 'text-emerald-300 bg-emerald-400/10' : 'text-sky-200 bg-sky-400/10';
  return { change, current, streak, deltaText, deltaTone, onTrack, delta, units };
}

export default function CheckInHeader(props: Props) {
  const { profile, previousDate, compact } = props;
  const { change, current, streak, deltaText, deltaTone, onTrack, delta, units } = useCheckInStats(props);
  const goal = GOAL_LABELS[profile.goal] ?? GOAL_LABELS.muscle_gain;

  if (compact) {
    return (
      <div className="animate-fade-in flex flex-wrap items-center gap-2 text-xs">
        <Chip icon={<Target className="h-3.5 w-3.5 text-emerald-400" />}>{goal}</Chip>
        <Chip icon={<Scale className="h-3.5 w-3.5 text-sky-300" />}>
          <span className="num">{formatWeight(current, units)}</span>
          {deltaText && <span className={`num rounded-md px-1.5 py-0.5 ${deltaTone}`}>{deltaText}</span>}
        </Chip>
        <Chip icon={<Flame className="h-3.5 w-3.5 text-amber-300" />}>
          <span className="whitespace-nowrap">
            <span className="num">{streak.weeks}</span> שב׳ · <span className="num">{streak.days}</span> ימים (<span className="num">{streak.activeInRun}</span> פעילים)
          </span>
        </Chip>
      </div>
    );
  }

  const comparedTo = change
    ? previousDate
      ? `לעומת הצ'ק-אין הקודם (${formatDate(change.previousDate, { day: 'numeric', month: 'short' })})`
      : `לעומת ${formatDate(change.previousDate, { day: 'numeric', month: 'short' })}`
    : 'עוד אין מספיק שקילות להשוואה';
  const trendNote = !change || delta === 0 ? 'יציבות זה גם התקדמות' : onTrack ? 'בכיוון של היעד שלכם' : 'שינוי קטן, ממשיכים לעקוב';

  return (
    <section className="animate-fade-up rounded-3xl border border-stone-800 bg-stone-900 p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-bold uppercase tracking-wider text-stone-500">צ'ק-אין</p>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/10 px-3 py-1 text-xs font-bold text-emerald-300">
          <Target className="h-3.5 w-3.5" /> {goal}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-stone-950/60 p-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-stone-400">
            <Scale className="h-3.5 w-3.5 text-sky-300" /> משקל נוכחי
          </p>
          <p className="mt-1.5 text-2xl font-extrabold text-white">
            <span className="num">{formatWeight(current, units)}</span>
          </p>
          {deltaText && (
            <span className={`mt-2 inline-block rounded-lg px-2 py-0.5 text-sm font-bold ${deltaTone}`}>
              <span className="num">{deltaText}</span>
            </span>
          )}
          <p className="mt-1.5 text-[11px] leading-snug text-stone-500">{comparedTo}</p>
          {change && <p className="text-[11px] leading-snug text-stone-400">{trendNote}</p>}
        </div>

        <div className="rounded-2xl bg-stone-950/60 p-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-stone-400">
            <Flame className="h-3.5 w-3.5 text-amber-300" /> רצף אימונים
          </p>
          <p className="mt-1.5 text-2xl font-extrabold text-white">
            <span className="num">{streak.weeks}</span> <span className="text-base font-bold text-stone-300">שבועות</span>
          </p>
          <p className="mt-1 text-sm font-semibold text-stone-300">
            <span className="num">{streak.days}</span> ימים עקביים · מתוכם <span className="num">{streak.activeInRun}</span> ימי אימון
          </p>
          <p className="mt-1.5 text-[11px] leading-snug text-stone-500">הרצף נספר בימים קלנדריים (כולל ימי מנוחה); ריצות ואימוני לחימה נספרים כימי אימון</p>
        </div>
      </div>
    </section>
  );
}

function Chip({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-stone-800 bg-stone-900 px-3 py-1.5 font-semibold text-stone-200">
      {icon}
      {children}
    </span>
  );
}
