import { useEffect, useMemo, useState } from 'react';
import { Bell, Check, ChevronDown, Circle, Flame, Lightbulb, PartyPopper, Snowflake } from 'lucide-react';
import type { Tab } from '@/components/BottomNav';
import { activeDays } from '@/lib/activity';
import { updateWidgetData } from '@/lib/widgetData';
import {
  QUESTS,
  getNudges,
  getReminders,
  longestStreak,
  questStatusForDay,
  streakWithFreeze,
  toDateKey,
  todayKey,
  daysSinceLastActive,
  type RetentionState,
} from '@/lib/retention';
import type { ActivityLog, ExerciseLog, LegacyEntry, MeasurementEntry, WeightEntry, WellnessEntry, WorkoutLogEntry } from '@/types';

type Props = {
  weights: WeightEntry[];
  workoutLog: WorkoutLogEntry[];
  exerciseLogs: ExerciseLog[];
  activities: ActivityLog[];
  measurements: MeasurementEntry[];
  wellness: WellnessEntry[];
  legacy: LegacyEntry[];
  isTrainingDay: boolean;
  dayLabel?: string;
  hasWeighedToday: boolean;
  retention: RetentionState;
  onRetentionChange: (next: RetentionState | ((prev: RetentionState) => RetentionState)) => void;
  onNavigate: (tab: Tab) => void;
};

const WEEKDAY_HEADERS = ['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש'];

/** Retention home section, collapsed by default behind "היום שלי": daily
 * quests, streak calendar, nudges, reminders. The summary (XP/level,
 * streak, quests x/3) lives in the ProgressStrip above, so those sections
 * are not repeated here. The XP-banking and widget-sync effects below run
 * regardless of the collapsed state — this component stays mounted. */
export default function RetentionHome({
  weights,
  workoutLog,
  exerciseLogs,
  activities,
  measurements,
  wellness,
  legacy,
  isTrainingDay,
  dayLabel,
  hasWeighedToday,
  retention,
  onRetentionChange,
  onNavigate,
}: Props) {
  const now = useMemo(() => new Date(), []);
  const today = todayKey(now);
  // Collapsed by default — the details open only on tap.
  const [open, setOpen] = useState(false);

  const completedToday = useMemo(
    () =>
      questStatusForDay({ workoutLog, exerciseLogs, activities, weights, measurements, wellness, date: now }),
    // Re-derive whenever any log that can complete a quest changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [workoutLog, exerciseLogs, activities, weights, measurements, wellness],
  );

  // Bank newly completed quests for today as XP-earning events. Derived
  // completion is never stored on its own — only the moment a quest becomes
  // complete is recorded, so XP survives a later log deletion. The functional
  // update re-checks inside the setter, so this can never double-add.
  useEffect(() => {
    const already = retention.questDays[today] ?? [];
    const missing = completedToday.filter((id) => !already.includes(id));
    if (!missing.length) return;
    onRetentionChange((prev) => {
      const prevDone = prev.questDays[today] ?? [];
      const stillMissing = missing.filter((id) => !prevDone.includes(id));
      if (!stillMissing.length) return prev;
      return { ...prev, questDays: { ...prev.questDays, [today]: [...prevDone, ...stillMissing] } };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today, completedToday]);

  const allDone = QUESTS.every((q) => completedToday.includes(q.id));

  const days = useMemo(() => activeDays(workoutLog, exerciseLogs, activities), [workoutLog, exerciseLogs, activities]);
  const streak = useMemo(() => streakWithFreeze(days, retention.freezesUsed, now), [days, retention.freezesUsed, now]);

  // Keep the iOS home-screen widget in sync (no-op on web): quests done
  // today, current streak, and whether today is a training day.
  useEffect(() => {
    void updateWidgetData({
      weights,
      workoutLog,
      exerciseLogs,
      activities,
      measurements,
      wellness,
      retention,
      isTrainingDay,
      dayLabel,
      now,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weights, workoutLog, exerciseLogs, activities, measurements, wellness, retention, isTrainingDay, dayLabel]);
  const longest = useMemo(() => longestStreak(days), [days]);
  const sinceActive = daysSinceLastActive(days, now);
  const legacyLastDate = legacy.length ? legacy[0].date : null;

  const nudges = useMemo(
    () => getNudges({ daysSinceLastActive: sinceActive, weights, wellness, legacyLastDate, isTrainingDay, now }),
    [sinceActive, weights, wellness, legacyLastDate, isTrainingDay, now],
  );
  const reminders = useMemo(
    () => getReminders({ isTrainingDay, hasWeighedToday, daysSinceLastActive: sinceActive, lastLegacyDate: legacyLastDate, now }),
    [isTrainingDay, hasWeighedToday, sinceActive, legacyLastDate, now],
  );

  // De-duplicate: each message appears once, in exactly one place.
  // getReminders()/getNudges() themselves are left untouched — the local
  // notification in notifications.ts and the retention tests rely on their
  // exact strings — so the filtering happens here, at render time.
  // - Training-day reminder: the hero already says "היום יום אימון" and the
  //   'train' quest covers the action.
  // - Weigh-in reminder: the hero's tiny "עוד לא נשקלת היום" line and the
  //   'weigh' quest cover it.
  // - Inactivity / check-in reminders: dropped only when the same message is
  //   already shown as a nudge (nudges are capped at 2, so a cut-off nudge
  //   still leaves its reminder visible).
  const visibleReminders = useMemo(() => {
    const nudgeIds = new Set(nudges.map((n) => n.id));
    return reminders.filter((reminder) => {
      if (reminder.startsWith('היום יום אימון')) return false;
      if (reminder === 'עוד לא נשקלתם היום') return false;
      if (nudgeIds.has('inactive') && (reminder.startsWith('עברו ') || reminder.startsWith('עוד לא תועד אימון'))) return false;
      if (nudgeIds.has('legacy') && reminder.startsWith('בדיקת צ׳ק-אין חודשית ממתינה')) return false;
      return true;
    });
  }, [reminders, nudges]);

  // Current-month calendar grid (Sunday-first, matching Israel).
  const calendar = useMemo(() => {
    const year = now.getFullYear();
    const month = now.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay(); // 0 = Sunday
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const activeKeys = new Set(days.map((d) => toDateKey(new Date(d))));
    const cells: { key: string; day: number | null; isActive: boolean; isToday: boolean; isFrozen: boolean }[] = [];
    for (let i = 0; i < firstWeekday; i++) cells.push({ key: `blank-${i}`, day: null, isActive: false, isToday: false, isFrozen: false });
    for (let d = 1; d <= daysInMonth; d++) {
      const key = toDateKey(new Date(year, month, d));
      cells.push({ key, day: d, isActive: activeKeys.has(key), isToday: key === today, isFrozen: streak.frozenDayKey === key });
    }
    return cells;
  }, [now, days, today, streak.frozenDayKey]);

  const monthLabel = now.toLocaleDateString('he-IL', { month: 'long', year: 'numeric' });

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between rounded-2xl border border-stone-800 bg-stone-900 px-4 py-3.5 text-start"
      >
        <span className="flex min-w-0 items-baseline gap-2">
          <span className="text-base font-extrabold text-white">היום שלי</span>
          <span className="truncate text-xs text-stone-500">משימות, רצף ותזכורות</span>
        </span>
        <ChevronDown className={`h-5 w-5 shrink-0 text-stone-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <>
      {/* Today's quests — the training-day label is not repeated here; the
          hero above already shows it once. */}
      <section className="rounded-2xl border border-stone-800 bg-stone-900 p-4">
        <p className="text-base font-extrabold text-white">המשימות היומיות</p>
        <ul className="mt-3 space-y-2">
          {QUESTS.map((quest) => {
            const done = completedToday.includes(quest.id);
            return (
              <li key={quest.id} className="flex items-center gap-3 rounded-xl border border-stone-800 bg-stone-950/60 px-3 py-2.5">
                <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${done ? 'bg-emerald-400 text-stone-950' : 'bg-stone-800 text-stone-400'}`}>
                  {done ? <Check className="h-4 w-4" /> : <Circle className="h-4 w-4" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block text-sm font-bold ${done ? 'text-stone-400 line-through' : 'text-white'}`}>{quest.title}</span>
                  <span className="block text-xs text-stone-500">{quest.description}</span>
                </span>
                <span className={`shrink-0 text-xs font-extrabold ${done ? 'text-emerald-300' : 'text-stone-500'}`}>+{quest.xp} XP</span>
              </li>
            );
          })}
        </ul>
        {allDone && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-400/10 px-3 py-2.5 text-sm font-bold text-emerald-200">
            <PartyPopper className="h-4 w-4 shrink-0 text-emerald-300" />
            <p>כל הכבוד! השלמת את כל המשימות היום — 100 נקודות XP נצברו.</p>
          </div>
        )}
      </section>

      {/* Streak calendar — the streak-days headline lives in the
          ProgressStrip above, so only the calendar itself, the active-days
          count and the longest streak are shown here. */}
      <section className="rounded-2xl border border-stone-800 bg-stone-900 p-4">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-400/15 text-amber-300">
            <Flame className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-lg font-extrabold text-white">לוח הרצף</p>
            <p className="text-sm text-stone-400">
              {streak.activeInRun} ימים פעילים ברצף · שיא: {longest} {longest === 1 ? 'יום' : 'ימים'}
            </p>
          </div>
        </div>

        <p className="mt-4 text-sm font-bold text-stone-300">{monthLabel}</p>
        <div className="mt-2 grid grid-cols-7 gap-1 text-center">
          {WEEKDAY_HEADERS.map((h) => (
            <span key={h} className="py-1 text-xs font-bold text-stone-500">
              {h}
            </span>
          ))}
          {calendar.map((cell) =>
            cell.day === null ? (
              <span key={cell.key} />
            ) : (
              <span
                key={cell.key}
                className={`relative grid h-9 place-items-center rounded-lg text-sm font-semibold ${
                  cell.isActive ? 'bg-emerald-400 font-extrabold text-stone-950' : 'bg-stone-800/60 text-stone-300'
                } ${cell.isToday ? 'ring-2 ring-emerald-300 ring-offset-2 ring-offset-stone-900' : ''}`}
              >
                {cell.day}
                {cell.isFrozen && <span className="absolute bottom-1 h-1.5 w-1.5 rounded-full bg-sky-400" aria-label="יום הקפאה" />}
              </span>
            ),
          )}
        </div>

        <div className="mt-3 flex items-center gap-2 border-t border-stone-800 pt-3 text-sm text-stone-300">
          <Snowflake className="h-4 w-4 shrink-0 text-sky-400" />
          {streak.frozenDayKey ? (
            <p>יום הקפאה נוצל כדי לשמור על הרצף.</p>
          ) : streak.freezeAvailable ? (
            <p>נשאר יום הקפאה אחד השבוע</p>
          ) : (
            <p>יום ההקפאה השבועי נוצל</p>
          )}
        </div>
      </section>

      {/* Nudges */}
      {nudges.length > 0 && (
        <section className="rounded-2xl border border-stone-800 bg-stone-900 p-4">
          <div className="flex items-center gap-2">
            <Lightbulb className="h-4 w-4 text-amber-400" />
            <p className="text-base font-extrabold text-white">הצעות להיום</p>
          </div>
          <ul className="mt-3 space-y-2">
            {nudges.map((nudge) => (
              <li key={nudge.id} className="rounded-xl border border-stone-800 bg-stone-950/60 px-3 py-2.5">
                <p className="text-sm font-bold text-white">{nudge.title}</p>
                <p className="mt-0.5 text-sm text-stone-400">{nudge.body}</p>
                {nudge.actionLabel && nudge.actionTab && (
                  <button
                    type="button"
                    onClick={() => onNavigate(nudge.actionTab!)}
                    className="mt-2 rounded-full bg-emerald-400 px-3 py-1.5 text-xs font-extrabold text-stone-950"
                  >
                    {nudge.actionLabel}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Reminders — de-duplicated against the hero, the quests and the
          nudges above (see visibleReminders). */}
      {visibleReminders.length > 0 && (
        <section className="rounded-2xl border border-stone-800 bg-stone-900 p-4">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-amber-400" />
            <p className="text-base font-extrabold text-white">תזכורות</p>
          </div>
          <ul className="mt-3 space-y-1.5">
            {visibleReminders.map((reminder) => (
              <li key={reminder} className="flex items-start gap-2 text-sm text-stone-300">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                {reminder}
              </li>
            ))}
          </ul>
        </section>
      )}
        </>
      )}
    </div>
  );
}
