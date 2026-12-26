import { useMemo, useState } from 'react';
import { CalendarDays, Scale, Share2, Trophy, Zap } from 'lucide-react';
import { prLabel } from '@/components/Achievements';
import { BTN_PRIMARY_SM, Section } from '@/components/Section';
import { findPRs } from '@/lib/achievements';
import { activeDays, weightChange } from '@/lib/activity';
import { formatDate, formatWeight, startOfWeek } from '@/lib/format';
import { xpInRange, type RetentionState } from '@/lib/retention';
import { shareResultLabel, shareText } from '@/lib/share';
import type { ActivityLog, ExerciseLog, Units, WeightEntry, WorkoutLogEntry } from '@/types';

const DAY = 86_400_000;

type Props = {
  weights: WeightEntry[];
  workoutLog: WorkoutLogEntry[];
  exerciseLogs: ExerciseLog[];
  activities: ActivityLog[];
  retention: RetentionState;
  units: Units;
};

/** This week's recap (Monday start): active days, XP earned, weight change and newest PR — with a share button. */
export default function WeeklySummary({ weights, workoutLog, exerciseLogs, activities, retention, units }: Props) {
  const [feedback, setFeedback] = useState<string | null>(null);

  const weekStart = useMemo(() => startOfWeek(new Date()), []);
  const weekEnd = useMemo(() => new Date(weekStart.getTime() + 7 * DAY), [weekStart]);

  const activeThisWeek = useMemo(() => {
    const start = weekStart.getTime();
    const end = weekEnd.getTime();
    return activeDays(workoutLog, exerciseLogs, activities).filter((d) => d >= start && d < end).length;
  }, [workoutLog, exerciseLogs, activities, weekStart, weekEnd]);

  const xpThisWeek = useMemo(() => xpInRange(retention.questDays, weekStart, weekEnd), [retention.questDays, weekStart, weekEnd]);

  const weight = useMemo(() => weightChange(weights, weekStart.toISOString()), [weights, weekStart]);

  const weekPr = useMemo(() => {
    const start = weekStart.getTime();
    return findPRs(exerciseLogs).find((pr) => new Date(pr.date).getTime() >= start) ?? null;
  }, [exerciseLogs, weekStart]);

  const share = async () => {
    const parts = [`השבוע ב-Forge: ${activeThisWeek} ימים פעילים, ${xpThisWeek} נקודות XP`];
    if (weight) {
      const sign = weight.delta >= 0 ? '+' : '−';
      parts.push(`משקל ${formatWeight(weight.current, units)} (${sign}${formatWeight(Math.abs(weight.delta), units)})`);
    }
    if (weekPr) parts.push(`שיא חדש: ${weekPr.exercise} — ${prLabel(weekPr, units)}`);
    setFeedback(shareResultLabel(await shareText({ title: 'השבוע שלי ב-Forge', text: parts.join(' · ') })));
  };

  const weightValue = weight ? `${weight.delta >= 0 ? '+' : '−'}${formatWeight(Math.abs(weight.delta), units)}` : '—';

  return (
    <Section
      title="השבוע שלך"
      action={
        <span className="shrink-0 text-xs text-stone-500">
          {formatDate(weekStart.toISOString(), { day: 'numeric', month: 'short' })} –{' '}
          {formatDate(new Date(weekEnd.getTime() - DAY).toISOString(), { day: 'numeric', month: 'short' })}
        </span>
      }
    >
      <div className="grid grid-cols-3 gap-2">
        <Stat icon={CalendarDays} label="ימים פעילים" value={String(activeThisWeek)} />
        <Stat icon={Zap} label="XP השבוע" value={String(xpThisWeek)} />
        <Stat icon={Scale} label="שינוי במשקל" value={weightValue} />
      </div>

      <p className="mt-3 flex items-center gap-2 text-sm text-stone-300">
        <Trophy className="h-4 w-4 shrink-0 text-amber-300" />
        {weekPr ? (
          <span>
            שיא חדש השבוע: <span className="font-bold text-white">{weekPr.exercise}</span> —{' '}
            <span className="num font-bold text-white">{prLabel(weekPr, units)}</span>
          </span>
        ) : (
          'אין שיא חדש השבוע — עוד קצת וזה יגיע.'
        )}
      </p>

      <button
        type="button"
        onClick={share}
        className={`mt-4 ${BTN_PRIMARY_SM}`}
      >
        <Share2 className="h-4 w-4" />
        שיתוף סיכום השבוע
      </button>
      {feedback && <p className="mt-2 text-xs font-semibold text-emerald-300">{feedback}</p>}
    </Section>
  );
}

function Stat({ icon: Icon, label, value }: { icon: typeof CalendarDays; label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-stone-800 bg-stone-950 p-3">
      <Icon className="h-4 w-4 text-emerald-300" />
      <p className="num mt-2 truncate text-lg font-extrabold text-white">{value}</p>
      <p className="text-[11px] text-stone-500">{label}</p>
    </div>
  );
}
