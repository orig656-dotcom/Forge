import { Suspense, useCallback, useEffect, useState } from 'react';
import { Dumbbell } from 'lucide-react';
import AppHeader from '@/components/AppHeader';
import AuthPanel from '@/components/AuthPanel';
import BackupPanel from '@/components/BackupPanel';
import DeleteAccount from '@/components/DeleteAccount';
import HealthSettings from '@/components/HealthSettings';
import HomeHero from '@/components/HomeHero';
import InstallCard from '@/components/InstallCard';
import ProgressStrip from '@/components/ProgressStrip';
import NotificationSettings from '@/components/NotificationSettings';
import UndoToast, { useUndoToast } from '@/components/UndoToast';
import BottomNav, { TABS, type Tab } from '@/components/BottomNav';
import Disclaimer from '@/components/Disclaimer';
import { LegalLinks, LegalScreen, type LegalKind } from '@/components/LegalScreens';
import ProfileStep from '@/components/ProfileStep';
import RetentionHome from '@/components/RetentionHome';
import ThemeSettings from '@/components/ThemeSettings';
import Sheet from '@/components/Sheet';
import SignInCard from '@/components/SignInCard';
import StatusBanners from '@/components/StatusBanners';
import { getSession, subscribeAuth } from '@/lib/authSync';
import type { User } from '@supabase/supabase-js';
import { useAutoSync } from '@/lib/autoSync';
import { useDailyLocalReminders } from '@/lib/notifications';
import { normalizeGoal, activeDays } from '@/lib/activity';
import { daysSinceLastActive } from '@/lib/retention';

// Heavy tabs are code-split: each tab loads its own chunk only the first
// time it is opened (see `visited` below), so the initial bundle stays
// small. Tabs keep their state once visited — they are hidden, not unmounted.
// lazyRetry: a chunk fetch can fail once (flaky network / service-worker
// handover after a redeploy) and React.lazy would cache that rejection and
// crash the app until a refresh, so a failed import is retried once.
import { lazyRetry } from '@/lib/lazyRetry';

const ScanTab = lazyRetry(() => import('@/components/tabs/ScanTab'));
const LegacyTab = lazyRetry(() => import('@/components/tabs/LegacyTab'));
const TrainTab = lazyRetry(() => import('@/components/tabs/TrainTab'));
const FuelTab = lazyRetry(() => import('@/components/tabs/FuelTab'));
const CommunityTab = lazyRetry(() => import('@/components/tabs/CommunityTab'));
const ProgressTab = lazyRetry(() => import('@/components/tabs/ProgressTab'));

function TabFallback() {
  return <p className="rounded-3xl border border-stone-800 bg-stone-900 p-5 text-center text-sm text-stone-400">טוען את הלשונית…</p>;
}

/**
 * Thin wrapper so the daily-reminders hook lives in its own component: App
 * early-returns before the profile exists, and hooks must not appear after
 * that return (the hook count would change once the profile is created).
 */
function DailyReminders(props: { isTrainingDay: boolean; hasWeighedToday: boolean; daysSinceLastActive: number | null; lastLegacyDate: string | null }) {
  useDailyLocalReminders(props);
  return null;
}
import { deleteLegacy, listLegacy, saveLegacy } from '@/lib/legacyDb';
import { addToProgramHistory, archivePlan, PROGRAM_HISTORY_KEY, shouldArchivePlan, type ProgramHistoryEntry } from '@/lib/programHistory';
import type { RetentionState } from '@/lib/retention';
import { QUESTS, levelForXp, questStatusForDay, streakWithFreeze, totalXp } from '@/lib/retention';
import { useStoredState } from '@/lib/storage';
import { exerciseKey } from '@/lib/strength';
import type {
  ActivityLog,
  Analysis,
  ExerciseLog,
  LegacyEntry,
  MeasurementEntry,
  Pose,
  PoseAnnotations,
  Profile,
  SetLog,
  WeightEntry,
  WellnessEntry,
  WorkoutLogEntry,
  WorkoutPlan,
} from '@/types';

const TITLES: Record<Tab, string> = {
  scan: 'סריקת מבנה גוף',
  legacy: 'הצ׳ק-אינים שלך',
  train: 'אימונים',
  fuel: 'מאמן תזונה',
  community: 'קהילה',
  progress: 'התקדמות',
};

const sameDay = (a: string, b: string) => new Date(a).toDateString() === new Date(b).toDateString();

function App() {
  const [storedProfile, setProfile] = useStoredState<Profile | null>('profile', null);
  const profile = storedProfile ? { ...storedProfile, goal: normalizeGoal(storedProfile.goal) } : null;
  const [weights, setWeights] = useStoredState<WeightEntry[]>('weights', []);
  const [workoutLog, setWorkoutLog] = useStoredState<WorkoutLogEntry[]>('workoutLog', []);
  const [exerciseLogs, setExerciseLogs] = useStoredState<ExerciseLog[]>('exerciseLogs', []);
  const [lastAnalysis, setLastAnalysis] = useStoredState<Analysis | null>('lastAnalysis', null);
  const [plan, setPlanState] = useStoredState<WorkoutPlan | null>('plan', null);
  const [planHistory, setPlanHistory] = useStoredState<{ id: string; total: number }[]>('planHistory', []);
  // Archived plans (full data) — separate from planHistory above, which only
  // stores { id, total } for badges and must keep its shape.
  const [programHistory, setProgramHistory] = useStoredState<ProgramHistoryEntry[]>(PROGRAM_HISTORY_KEY, []);
  const { undo, showUndo, handleUndo, dismiss: dismissUndo } = useUndoToast();
  const [activities, setActivities] = useStoredState<ActivityLog[]>('activities', []);
  const [measurements, setMeasurements] = useStoredState<MeasurementEntry[]>('measurements', []);
  const [wellness, setWellness] = useStoredState<WellnessEntry[]>('wellness', []);
  const [retention, setRetention] = useStoredState<RetentionState>('retention', { questDays: {}, freezesUsed: {} });
  const [tab, setTab] = useState<Tab>('scan');
  const [editing, setEditing] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [legal, setLegal] = useState<LegalKind | null>(null);
  const [legacy, setLegacy] = useState<LegacyEntry[]>([]);
  /** Signed-in account user, or null when signed out. Drives the header
      sign-in pill and the home sign-in card — same session observation as
      AuthPanel (getSession + subscribeAuth), no new auth mechanism. */
  const [user, setUser] = useState<User | null>(null);
  /** Tabs opened at least once — only those are mounted (and their chunk loaded). */
  const [visited, setVisited] = useState<Tab[]>(['scan']);

  // Automatic cloud sync when signed in (debounced, background, never blocking).
  useAutoSync();

  // Observe the account session for the header sign-in pill / home card.
  useEffect(() => {
    let alive = true;
    getSession()
      .then((u) => {
        if (alive) setUser(u);
      })
      .catch(() => {
        /* local mode */
      });
    const unsubscribe = subscribeAuth((u) => {
      if (alive) setUser(u);
    });
    return () => {
      alive = false;
      unsubscribe();
    };
  }, []);

  // A session appearing while the auth sheet is open (e.g. magic-link
  // sign-in completing) closes the sheet — the header pill flips to the
  // profile icon, which is the signed-in confirmation.
  useEffect(() => {
    if (user) setAuthOpen(false);
  }, [user]);

  useEffect(() => {
    listLegacy()
      .then(setLegacy)
      .catch(() => console.error('Could not load Legacy photos from this device'));
  }, []);

  const go = useCallback((next: Tab) => {
    setTab(next);
    setVisited((prev) => (prev.includes(next) ? prev : [...prev, next]));
    window.scrollTo({ top: 0 });
  }, []);

  const logWeight = (weightKg: number) => {
    const date = new Date().toISOString();
    setWeights((prev) => [...prev.filter((w) => !sameDay(w.date, date)), { date, weightKg }]);
  };

  // Deleting a weight entry syncs the profile weight to the newest remaining
  // entry, so the profile never shows a deleted weight. If no entries remain,
  // the profile weight is left unchanged. Undo restores the entry (at its
  // original position) and the profile weight from before the delete.
  const deleteWeight = (date: string) => {
    const index = weights.findIndex((w) => w.date === date);
    if (index === -1) return;
    const removed = weights[index];
    const prevProfileWeight = profile?.weightKg;
    const remaining = weights.filter((w) => w.date !== date);
    setWeights(remaining);
    if (remaining.length) {
      const newest = [...remaining].sort((a, b) => a.date.localeCompare(b.date))[remaining.length - 1];
      setProfile((p) => (p ? { ...p, weightKg: newest.weightKg } : p));
    }
    showUndo('רשומת המשקל נמחקה', () => {
      setWeights((prev) => {
        const next = [...prev];
        next.splice(Math.min(index, next.length), 0, removed);
        return next;
      });
      if (prevProfileWeight !== undefined) setProfile((p) => (p ? { ...p, weightKg: prevProfileWeight } : p));
    });
  };

  /** Delete one item from a stored list, with an undo toast that restores it at its original position. */
  const deleteListItem = <T extends { id: string }>(
    items: T[],
    setItems: (next: T[] | ((prev: T[]) => T[])) => void,
    id: string,
    message: string,
  ) => {
    const index = items.findIndex((i) => i.id === id);
    if (index === -1) return;
    const removed = items[index];
    setItems(items.filter((i) => i.id !== id));
    showUndo(message, () => {
      setItems((prev) => {
        const next = [...prev];
        next.splice(Math.min(index, next.length), 0, removed);
        return next;
      });
    });
  };

  const saveProfile = (p: Profile) => {
    if (!profile || profile.weightKg !== p.weightKg) logWeight(p.weightKg);
    setProfile(p);
  };

  const addLegacy = async (photos: Record<Pose, string>, summary?: string, annotations?: PoseAnnotations[]) => {
    if (!profile) return;
    const entry: LegacyEntry = {
      id: crypto.randomUUID(),
      date: new Date().toISOString(),
      weightKg: profile.weightKg,
      photos,
      summary,
      annotations,
    };
    await saveLegacy(entry);
    setLegacy((prev) => [entry, ...prev]);
  };

  const removeLegacy = async (id: string) => {
    const index = legacy.findIndex((e) => e.id === id);
    const removed = legacy[index];
    await deleteLegacy(id);
    setLegacy((prev) => prev.filter((e) => e.id !== id));
    // The confirm in LegacyDetail stays; undo is offered on top of it.
    if (removed) {
      showUndo('הצ׳ק-אין נמחק', async () => {
        await saveLegacy(removed);
        setLegacy((prev) => {
          const next = [...prev];
          next.splice(Math.min(index, next.length), 0, removed);
          return next;
        });
      });
    }
  };

  const toggleWorkout = (planId: string, key: string) =>
    setWorkoutLog((prev) =>
      prev.some((l) => l.planId === planId && l.key === key)
        ? prev.filter((l) => !(l.planId === planId && l.key === key))
        : [...prev, { planId, key, date: new Date().toISOString() }],
    );

  const logExercise = (entry: { planId: string; sessionKey: string; exercise: string; sets: SetLog[] }) =>
    setExerciseLogs((prev) => {
      const existing = prev.find(
        (l) => l.planId === entry.planId && l.sessionKey === entry.sessionKey && exerciseKey(l.exercise) === exerciseKey(entry.exercise),
      );
      const next: ExerciseLog = { ...entry, id: existing?.id ?? crypto.randomUUID(), date: existing?.date ?? new Date().toISOString() };
      return [...prev.filter((l) => l !== existing), next];
    });

  const setPlan = (next: WorkoutPlan | null) => {
    // A plan being replaced — or cleared to build a new one — is archived
    // (full data) before it is lost. Same-id updates (e.g. swapping an
    // exercise) are edits to the current plan, not a replacement.
    if (shouldArchivePlan(plan, next)) {
      setProgramHistory((prev) => addToProgramHistory(prev, archivePlan(plan!, profile?.goal ?? 'muscle_gain')));
    }
    setPlanState(next);
    if (next) {
      const total = next.weeks.reduce((n, w) => n + w.days.length, 0);
      setPlanHistory((prev) => [...prev.filter((p) => p.id !== next.id), { id: next.id, total }]);
    }
  };

  /** Switch back to a past plan. setPlan archives the current plan first, so nothing is lost. */
  const restoreProgram = (entry: ProgramHistoryEntry) => {
    setPlan(entry.plan);
    setProgramHistory((prev) => prev.filter((e) => e.id !== entry.id));
  };

  const upsertWellness = (entry: WellnessEntry) =>
    setWellness((prev) => [...prev.filter((w) => !sameDay(w.date, entry.date)), entry]);

  if (!profile) {
    return (
      <>
      <div className="min-h-screen bg-stone-950">
        <header className="mx-auto flex max-w-lg items-center gap-3 px-4 pt-6">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-400 text-stone-950">
            <Dumbbell className="h-5 w-5" />
          </div>
          <p className="text-sm font-extrabold tracking-wide text-white">FORGE</p>
        </header>
        <main className="mx-auto max-w-lg space-y-8 px-4 pb-16 pt-8">
          <ProfileStep initial={null} onSubmit={saveProfile} submitLabel="בואו נתחיל" />
          <Disclaimer />
          <LegalLinks onOpen={setLegal} />
        </main>
      </div>
      <Sheet open={legal !== null} onClose={() => setLegal(null)} title="מסמכים משפטיים">
        {legal && <LegalScreen kind={legal} onBack={() => setLegal(null)} />}
      </Sheet>
    </>
    );
  }

  const units = profile.units ?? 'metric';
  const suggestedFocus = lastAnalysis ? [...lastAnalysis.lagging].sort((a, b) => a.priority - b.priority).map((l) => l.muscle_group) : [];

  // Today's session: the plan stores days as ordered lists per week with no
  // weekday mapping, so "today" is the first incomplete session of the current
  // (first open) week. Its name is the Hebrew day label.
  const doneKeys = new Set(workoutLog.filter((l) => l.planId === plan?.id).map((l) => l.key));
  const todayWeekIdx = plan ? plan.weeks.findIndex((w, wi) => w.days.some((_, di) => !doneKeys.has(`${wi}-${di}`))) : -1;
  const todayDay =
    todayWeekIdx >= 0 ? plan?.weeks[todayWeekIdx].days.find((_, di) => !doneKeys.has(`${todayWeekIdx}-${di}`)) : undefined;
  const hasWeighedToday = weights.some((w) => sameDay(w.date, new Date().toISOString()));
  // Home summary (ProgressStrip): XP/level, streak and quests done today —
  // the same pure derivations RetentionHome uses for its detail sections.
  const xp = totalXp(retention.questDays);
  const level = levelForXp(xp);
  const streak = streakWithFreeze(activeDays(workoutLog, exerciseLogs, activities), retention.freezesUsed);
  const completedToday = questStatusForDay({ workoutLog, exerciseLogs, activities, weights, measurements, wellness });
  // Current level from banked XP — drives content unlocks in the exercise library.
  const currentLevel = level.level;

  // Local daily reminders (workout day / weigh-in / streak at risk) — same
  // getReminders() logic as RetentionHome, shown at most once a day as a
  // Notification when reminders are enabled. See src/lib/notifications.ts.
  const reminderProps = {
    isTrainingDay: !!todayDay,
    hasWeighedToday,
    daysSinceLastActive: daysSinceLastActive(activeDays(workoutLog, exerciseLogs, activities)),
    lastLegacyDate: legacy.length ? legacy[0].date : null,
  };

  return (
    <div className="min-h-screen bg-stone-950">
      <AppHeader title={TITLES[tab]} signedIn={!!user} onProfile={() => setEditing(true)} onSignIn={() => setAuthOpen(true)} />
      <DailyReminders {...reminderProps} />
      <StatusBanners />
      <main className="mx-auto max-w-lg px-4 pb-28 pt-6">
        {/* Home header (install card, hero, progress strip, "היום שלי") —
            visible only on the Scan tab, which is the home screen. It stays
            mounted (hidden, not unmounted) on the other tabs so
            RetentionHome's XP-banking and widget-sync effects keep running. */}
        <div hidden={tab !== 'scan'} className="mb-5 space-y-4">
          <InstallCard />
          <HomeHero isTrainingDay={!!todayDay} dayLabel={todayDay?.name} hasWeighedToday={hasWeighedToday} onStartWorkout={() => go('train')} onRestAction={() => go('legacy')} />
          {!user && <SignInCard onSignIn={() => setAuthOpen(true)} />}
          <ProgressStrip
            streakDays={streak.days}
            level={level.level}
            levelName={level.name}
            xp={xp}
            xpProgress={level.progress}
            xpIntoLevel={level.xpIntoLevel}
            xpForNextLevel={level.xpForNextLevel}
            questsDone={completedToday.length}
            questsTotal={QUESTS.length}
          />
          <RetentionHome
            weights={weights}
            workoutLog={workoutLog}
            exerciseLogs={exerciseLogs}
            activities={activities}
            measurements={measurements}
            wellness={wellness}
            legacy={legacy}
            isTrainingDay={!!todayDay}
            dayLabel={todayDay?.name}
            hasWeighedToday={hasWeighedToday}
            retention={retention}
            onRetentionChange={setRetention}
            onNavigate={go}
          />
        </div>
        {TABS.map(({ id }) => (
          <div key={id} hidden={tab !== id}>
            {(tab === id || visited.includes(id)) && (
              <Suspense fallback={<TabFallback />}>
                {id === 'scan' && (
              <ScanTab
                profile={profile}
                weights={weights}
                workoutLog={workoutLog}
                exerciseLogs={exerciseLogs}
                activities={activities}
                previousCheckIn={legacy[0]}
                onAnalyzed={setLastAnalysis}
                onSaveLegacy={addLegacy}
                onBuildPlan={() => go('train')}
              />
            )}
            {id === 'legacy' && (
              <LegacyTab entries={legacy} units={units} onAdd={(photos) => addLegacy(photos)} onDelete={removeLegacy} onScan={() => go('scan')} />
            )}
            {id === 'train' && (
              <TrainTab
                profile={profile}
                plan={plan}
                onPlanChange={setPlan}
                programHistory={programHistory}
                onRestoreProgram={restoreProgram}
                suggestedFocus={suggestedFocus}
                log={workoutLog}
                exerciseLogs={exerciseLogs}
                onToggle={toggleWorkout}
                onLogExercise={logExercise}
                currentLevel={currentLevel}
              />
            )}
            {id === 'fuel' && (
              <FuelTab profile={profile} weights={weights} exerciseLogs={exerciseLogs} workoutLog={workoutLog} activities={activities} retention={retention} onRetentionChange={setRetention} />
            )}
            {id === 'community' && (
              <CommunityTab workoutLog={workoutLog} exerciseLogs={exerciseLogs} activities={activities} retention={retention} />
            )}
            {id === 'progress' && (
              <ProgressTab
                profile={profile}
                weights={weights}
                units={units}
                legacyCount={legacy.length}
                workoutLog={workoutLog}
                exerciseLogs={exerciseLogs}
                planHistory={planHistory}
                activities={activities}
                measurements={measurements}
                wellness={wellness}
                onAddActivity={(a) => setActivities((prev) => [...prev, a])}
                onDeleteActivity={(activityId) => deleteListItem(activities, setActivities, activityId, 'הפעילות נמחקה')}
                onAddMeasurement={(m) => setMeasurements((prev) => [...prev, m])}
                onDeleteMeasurement={(mId) => deleteListItem(measurements, setMeasurements, mId, 'המדידה נמחקה')}
                onSetWellness={upsertWellness}
                onDeleteExerciseLog={(logId) => deleteListItem(exerciseLogs, setExerciseLogs, logId, 'תיעוד הסטים נמחק')}
                retention={retention}
                onRetentionChange={setRetention}
                onAddWeight={(kg) => {
                  logWeight(kg);
                  setProfile((p) => (p ? { ...p, weightKg: kg } : p));
                }}
                onDeleteWeight={deleteWeight}
              />
            )}
              </Suspense>
            )}
          </div>
        ))}
      </main>
      <BottomNav active={tab} onChange={go} />
      <UndoToast undo={undo} onUndo={handleUndo} onDismiss={dismissUndo} />

      <Sheet
        open={editing}
        onClose={() => {
          setEditing(false);
          setLegal(null);
        }}
        title="עריכת פרופיל"
      >
        {legal ? (
          <LegalScreen kind={legal} onBack={() => setLegal(null)} />
        ) : (
        <div className="space-y-6">
          <ProfileStep
            key={String(editing)}
            initial={profile}
            title="עריכה מהירה"
            subtitle="עדכנו את הנתונים בכל זמן. התוכניות והמאמן משתמשים בנתונים העדכניים ביותר."
            submitLabel="שמירה"
            onSubmit={(p) => {
              saveProfile(p);
              setEditing(false);
            }}
          />
          <ThemeSettings />
          <NotificationSettings />
          <HealthSettings
            activities={activities}
            workoutLog={workoutLog}
            bodyWeightKg={profile?.weightKg}
            onImportWeight={(kg) => {
              logWeight(kg);
              setProfile((p) => (p ? { ...p, weightKg: kg } : p));
            }}
          />
          <BackupPanel />
          <AuthPanel />
          <DeleteAccount />
          <LegalLinks onOpen={setLegal} />
          <Disclaimer />
        </div>
        )}
      </Sheet>

      {/* Standalone sign-in sheet: one tap from the header pill or the home
          card, without going through the profile panel. Reuses AuthPanel;
          the sheet closes on a successful sign-in (via onSignedIn, and via
          the session effect above for any other sign-in path). The profile
          panel keeps its own AuthPanel unchanged. */}
      <Sheet open={authOpen} onClose={() => setAuthOpen(false)} title="התחברות">
        <AuthPanel compact onSignedIn={() => setAuthOpen(false)} />
      </Sheet>
    </div>
  );
}

export default App;
