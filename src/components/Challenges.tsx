import { CalendarClock, PartyPopper, Target } from 'lucide-react';
import { BTN_GHOST, BTN_PRIMARY_SM, Section } from '@/components/Section';
import { formatDate } from '@/lib/format';
import { CHALLENGES, challengeProgress, type ChallengeId, type RetentionState } from '@/lib/retention';
import type { ActivityLog, ExerciseLog, WorkoutLogEntry } from '@/types';

type Props = {
  retention: RetentionState;
  workoutLog: WorkoutLogEntry[];
  exerciseLogs: ExerciseLog[];
  activities: ActivityLog[];
  onJoin: (id: ChallengeId) => void;
  onLeave: (id: ChallengeId) => void;
};

/** Joinable challenges. Progress is derived from the logs since the join date — nothing else is stored. */
export default function Challenges({ retention, workoutLog, exerciseLogs, activities, onJoin, onLeave }: Props) {
  const logs = { workoutLog, exerciseLogs, activities };
  return (
    <Section
      title="אתגרים"
      icon={Target}
      subtitle="הצטרפו לאתגר וההתקדמות תיספר אוטומטית מהיומנים שלכם."
    >
      <div className="space-y-3">
        {CHALLENGES.map((challenge) => {
          const joined = retention.challenges?.[challenge.id];
          const progress = joined ? challengeProgress(challenge, joined.joinedAt, logs) : null;
          const pct = progress ? Math.min(100, Math.round((progress.current / progress.target) * 100)) : 0;

          return (
            <div key={challenge.id} className={`rounded-2xl border p-4 ${progress?.completed ? 'border-emerald-400/40 bg-emerald-400/5' : 'border-stone-800 bg-stone-950/60'}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-extrabold text-white">{challenge.title}</p>
                  <p className="mt-0.5 text-xs leading-snug text-stone-400">{challenge.description}</p>
                </div>
                {progress?.completed && (
                  <span className="flex shrink-0 items-center gap-1 rounded-full bg-emerald-400 px-2.5 py-1 text-xs font-extrabold text-stone-950">
                    <PartyPopper className="h-3.5 w-3.5" />
                    הושלם!
                  </span>
                )}
              </div>

              {progress ? (
                <>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-stone-800" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                    <div className="h-full rounded-full bg-emerald-400 transition-all" style={{ width: `${Math.max(3, pct)}%` }} />
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2 text-xs text-stone-400">
                    <span>
                      <span className="num font-bold text-white">
                        {progress.current}/{progress.target}
                      </span>
                    </span>
                    <span className="flex items-center gap-1">
                      <CalendarClock className="h-3.5 w-3.5 text-stone-500" />
                      {progress.completed
                        ? 'הושלם לפני סוף האתגר'
                        : progress.daysRemaining > 0
                          ? `נשארו ${progress.daysRemaining} ימים · עד ${formatDate(progress.endDate, { day: 'numeric', month: 'short' })}`
                          : 'האתגר הסתיים'}
                    </span>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-stone-500">הצטרפתם ב-{formatDate(joined!.joinedAt, { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                    <button
                      type="button"
                      onClick={() => onLeave(challenge.id)}
                      className={BTN_GHOST}
                    >
                      עזיבת האתגר
                    </button>
                  </div>
                </>
              ) : (
                <div className="mt-3 flex items-center justify-between gap-2">
                  <span className="text-xs text-stone-500">
                    יעד: <span className="num font-bold text-stone-300">{challenge.target}</span> · {challenge.durationDays} ימים
                  </span>
                  <button
                    type="button"
                    onClick={() => onJoin(challenge.id)}
                    className={BTN_PRIMARY_SM}
                  >
                    הצטרפות לאתגר
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Section>
  );
}
