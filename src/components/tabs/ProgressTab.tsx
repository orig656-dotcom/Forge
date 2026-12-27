import { useMemo, useState } from 'react';
import { CalendarCheck, ChevronLeft, Dumbbell, Gauge, Images, LayoutGrid, Scale } from 'lucide-react';
import Achievements, { LatestPR, RecentPRs } from '@/components/Achievements';
import { BarChart } from '@/components/Charts';
import Challenges from '@/components/Challenges';
import { Section } from '@/components/Section';
import GroupBoard from '@/components/GroupBoard';
import SocialLeaderboard from '@/components/SocialLeaderboard';
import WeeklySummary from '@/components/WeeklySummary';
import ActivityCard from '@/components/metrics/ActivityCard';
import BodyWeightCard from '@/components/metrics/BodyWeightCard';
import FatigueCard from '@/components/metrics/FatigueCard';
import MeasurementsCard from '@/components/metrics/MeasurementsCard';
import StrengthProgress from '@/components/StrengthProgress';
import StrengthTiers, { TierBadge } from '@/components/StrengthTiers';
import { DEFAULT_SLOTS, getLift, SLOTS, type SlotId } from '@/data/keyLifts';
import { computeBadges, findPRs } from '@/lib/achievements';
import { activeDays, weightChange } from '@/lib/activity';
import { formatDate, formatWeight, startOfWeek } from '@/lib/format';
import { type ChallengeId, type RetentionState } from '@/lib/retention';
import { useStoredState } from '@/lib/storage';
import { evaluateLift } from '@/lib/tiers';
import type { ActivityLog, ExerciseLog, MeasurementEntry, Profile, Units, WeightEntry, WellnessEntry, WorkoutLogEntry } from '@/types';

type Props = {
  profile: Profile;
  weights: WeightEntry[];
  units: Units;
  legacyCount: number;
  workoutLog: WorkoutLogEntry[];
  exerciseLogs: ExerciseLog[];
  planHistory: { id: string; total: number }[];
  activities: ActivityLog[];
  measurements: MeasurementEntry[];
  wellness: WellnessEntry[];
  onAddActivity: (a: ActivityLog) => void;
  onDeleteActivity: (id: string) => void;
  onAddMeasurement: (m: MeasurementEntry) => void;
  onDeleteMeasurement: (id: string) => void;
  onSetWellness: (w: WellnessEntry) => void;
  onAddWeight: (kg: number) => void;
  onDeleteWeight: (date: string) => void;
  onDeleteExerciseLog: (id: string) => void;
  retention: RetentionState;
  onRetentionChange: (next: RetentionState | ((prev: RetentionState) => RetentionState)) => void;
};

type Section = 'overview' | 'strength' | 'metrics';

const SECTIONS: { id: Section; label: string; icon: typeof Dumbbell }[] = [
  { id: 'overview', label: 'סקירה', icon: LayoutGrid },
  { id: 'strength', label: 'כוח', icon: Dumbbell },
  { id: 'metrics', label: 'מדדים', icon: Gauge },
];

const WEEKS = 8;

export default function ProgressTab(props: Props) {
  const { profile, weights, units, legacyCount, workoutLog, exerciseLogs, planHistory, activities } = props;
  const [section, setSection] = useState<Section>('overview');
  const [storedSlots, setStoredSlots] = useStoredState<Partial<Record<SlotId, string>>>('strengthSlots', DEFAULT_SLOTS);

  const slots = useMemo(() => {
    const out = { ...DEFAULT_SLOTS };
    for (const s of SLOTS) {
      const v = storedSlots?.[s.id];
      if (v && s.lifts.includes(v)) out[s.id] = v;
    }
    return out;
  }, [storedSlots]);

  const bodyKg = profile.weightKg;
  const prs = useMemo(() => findPRs(exerciseLogs), [exerciseLogs]);
  const badges = useMemo(
    () => computeBadges({ goal: profile.goal, weights, exerciseLogs, workoutLog, planHistory, activities, prs, units }),
    [profile.goal, weights, exerciseLogs, workoutLog, planHistory, activities, prs, units],
  );

  // One shared definition of "active day" (workout log + exercise logs + activities) for the
  // weekly bars, this week's count and the totals below — same as the streak and badges.
  const days = useMemo(() => activeDays(workoutLog, exerciseLogs, activities), [workoutLog, exerciseLogs, activities]);

  const change30 = weightChange(weights, new Date(Date.now() - 30 * 86_400_000).toISOString());
  const change = change30?.delta ?? 0;

  const thisWeek = startOfWeek(new Date()).getTime();
  const bars = Array.from({ length: WEEKS }, (_, i) => {
    const start = thisWeek - (WEEKS - 1 - i) * 7 * 86_400_000;
    const value = days.filter((d) => startOfWeek(new Date(d)).getTime() === start).length;
    return { label: formatDate(new Date(start).toISOString(), { day: 'numeric', month: 'numeric' }), value, current: i === WEEKS - 1 };
  });
  const thisWeekCount = bars[WEEKS - 1].value;

  const joinChallenge = (id: ChallengeId) =>
    props.onRetentionChange((prev) => ({
      ...prev,
      challenges: { ...(prev.challenges ?? {}), [id]: { joinedAt: new Date().toISOString() } },
    }));
  const leaveChallenge = (id: ChallengeId) =>
    props.onRetentionChange((prev) => {
      const next = { ...(prev.challenges ?? {}) };
      delete next[id];
      return { ...prev, challenges: next };
    });

  return (
    <div className="animate-fade-up space-y-4">
      <div>
        <h1 className="text-3xl font-extrabold text-white">ההתקדמות שלך</h1>
        <p className="mt-2 text-stone-400">
          {thisWeekCount > 1 ? (
            <>
              <span className="num">{thisWeekCount}</span> אימונים השבוע. עקביות בונה שריר.
            </>
          ) : thisWeekCount === 1 ? (
            'אימון אחד השבוע. עקביות בונה שריר.'
          ) : (
            'כל אימון נחשב. צעדים קטנים ועקביים מצטברים.'
          )}
        </p>
      </div>

      <WeeklySummary weights={weights} workoutLog={workoutLog} exerciseLogs={exerciseLogs} activities={activities} retention={props.retention} units={units} />
      <Challenges
        retention={props.retention}
        workoutLog={workoutLog}
        exerciseLogs={exerciseLogs}
        activities={activities}
        onJoin={joinChallenge}
        onLeave={leaveChallenge}
      />
      <GroupBoard
        workoutLog={workoutLog}
        exerciseLogs={exerciseLogs}
        activities={activities}
        retention={props.retention}
      />
      <SocialLeaderboard
        workoutLog={workoutLog}
        exerciseLogs={exerciseLogs}
        activities={activities}
        retention={props.retention}
      />

      <nav className="rounded-2xl border border-stone-800 bg-stone-950/90 p-1 backdrop-blur" aria-label="אזורי התקדמות">
        <div className="grid grid-cols-3 gap-1">
          {SECTIONS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setSection(id)}
              aria-pressed={section === id}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-bold transition-all ${
                section === id ? 'bg-stone-800 text-white shadow-inner' : 'text-stone-500 hover:bg-stone-900 hover:text-stone-200'
              }`}
            >
              <Icon className={`h-4 w-4 ${section === id ? 'text-emerald-300' : ''}`} />
              {label}
            </button>
          ))}
        </div>
      </nav>

      {section === 'overview' && (
        <div key="overview" className="animate-fade-up space-y-4">
          <div className="grid grid-cols-3 gap-2">
            <Stat icon={Dumbbell} label="ימים פעילים" value={String(days.length)} />
            <Stat icon={Images} label="צ׳ק-אינים" value={String(legacyCount)} />
            <Stat icon={Scale} label="שינוי במשקל (30 יום)" value={change30 ? `${change >= 0 ? '+' : '-'}${formatWeight(Math.abs(change), units)}` : '—'} />
          </div>

          <LatestPR prs={prs} units={units} />

          <button
            onClick={() => setSection('strength')}
            className="group w-full rounded-2xl border border-stone-800 bg-stone-900 p-4 text-start transition-colors hover:border-stone-700"
          >
            <div className="mb-3 flex items-center justify-between">
              <p className="text-base font-extrabold text-white">דרגת כוח</p>
              <span className="flex items-center text-xs font-semibold text-emerald-300">
                לפירוט
                <ChevronLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {SLOTS.map((s) => {
                const lift = getLift(slots[s.id])!;
                const r = evaluateLift(lift, exerciseLogs, bodyKg, profile.sex);
                return (
                  <div key={s.id} className="flex flex-col items-center gap-1.5 rounded-2xl bg-stone-950 p-3 text-center">
                    <TierBadge tier={r.tier} size="sm" />
                    <p className="w-full truncate text-[11px] font-semibold text-stone-300">{lift.he}</p>
                    <p className="num text-[11px] text-stone-500">{r.sessions.length ? `${r.ratio.toFixed(2)}×` : '—'}</p>
                  </div>
                );
              })}
            </div>
          </button>

          <Achievements badges={badges} />

          <Section title="אימונים בשבוע" action={<CalendarCheck className="h-4 w-4 text-stone-500" />}>
            <BarChart bars={bars} />
            {days.length === 0 && <p className="mt-4 text-center text-xs text-stone-500">סמנו אימונים שהושלמו בלשונית אימונים כדי למלא את הגרף.</p>}
          </Section>
        </div>
      )}

      {section === 'strength' && (
        <div key="strength" className="animate-fade-up space-y-4">
          <StrengthTiers
            logs={exerciseLogs}
            bodyKg={bodyKg}
            sex={profile.sex}
            units={units}
            slots={slots}
            onChangeSlot={(slot, liftId) => setStoredSlots((prev) => ({ ...DEFAULT_SLOTS, ...prev, [slot]: liftId }))}
          />
          <LatestPR prs={prs} units={units} />
          <RecentPRs prs={prs} units={units} />
          <StrengthProgress logs={exerciseLogs} units={units} onDelete={props.onDeleteExerciseLog} />
        </div>
      )}

      {section === 'metrics' && (
        <div key="metrics" className="animate-fade-up space-y-4">
          <BodyWeightCard weights={weights} units={units} onAdd={props.onAddWeight} onDelete={props.onDeleteWeight} />
          <FatigueCard wellness={props.wellness} onSet={props.onSetWellness} />
          <ActivityCard activities={activities} units={units} onAdd={props.onAddActivity} onDelete={props.onDeleteActivity} />
          <MeasurementsCard measurements={props.measurements} units={units} onAdd={props.onAddMeasurement} onDelete={props.onDeleteMeasurement} />
        </div>
      )}
    </div>
  );
}

function Stat({ icon: Icon, label, value }: { icon: typeof Dumbbell; label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-stone-800 bg-stone-900 p-3">
      <Icon className="h-4 w-4 text-emerald-300" />
      <p className="num mt-2 truncate text-lg font-extrabold text-white">{value}</p>
      <p className="text-[11px] text-stone-500">{label}</p>
    </div>
  );
}
