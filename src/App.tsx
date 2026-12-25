import { useCallback, useEffect, useState } from 'react';
import { Dumbbell } from 'lucide-react';
import AppHeader from '@/components/AppHeader';
import BottomNav, { TABS, type Tab } from '@/components/BottomNav';
import Disclaimer from '@/components/Disclaimer';
import ProfileStep from '@/components/ProfileStep';
import Sheet from '@/components/Sheet';
import ScanTab from '@/components/tabs/ScanTab';
import LegacyTab from '@/components/tabs/LegacyTab';
import TrainTab from '@/components/tabs/TrainTab';
import FuelTab from '@/components/tabs/FuelTab';
import ProgressTab from '@/components/tabs/ProgressTab';
import { normalizeGoal } from '@/lib/activity';
import { deleteLegacy, listLegacy, saveLegacy } from '@/lib/legacyDb';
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
  legacy: 'ה-Legacy שלך',
  train: 'אימונים',
  fuel: 'מאמן תזונה',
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
  const [activities, setActivities] = useStoredState<ActivityLog[]>('activities', []);
  const [measurements, setMeasurements] = useStoredState<MeasurementEntry[]>('measurements', []);
  const [wellness, setWellness] = useStoredState<WellnessEntry[]>('wellness', []);
  const [tab, setTab] = useState<Tab>('scan');
  const [editing, setEditing] = useState(false);
  const [legacy, setLegacy] = useState<LegacyEntry[]>([]);

  useEffect(() => {
    listLegacy()
      .then(setLegacy)
      .catch(() => console.error('Could not load Legacy photos from this device'));
  }, []);

  const go = useCallback((next: Tab) => {
    setTab(next);
    window.scrollTo({ top: 0 });
  }, []);

  const logWeight = (weightKg: number) => {
    const date = new Date().toISOString();
    setWeights((prev) => [...prev.filter((w) => !sameDay(w.date, date)), { date, weightKg }]);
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
    await deleteLegacy(id);
    setLegacy((prev) => prev.filter((e) => e.id !== id));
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
    setPlanState(next);
    if (next) {
      const total = next.weeks.reduce((n, w) => n + w.days.length, 0);
      setPlanHistory((prev) => [...prev.filter((p) => p.id !== next.id), { id: next.id, total }]);
    }
  };

  const upsertWellness = (entry: WellnessEntry) =>
    setWellness((prev) => [...prev.filter((w) => !sameDay(w.date, entry.date)), entry]);

  if (!profile) {
    return (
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
        </main>
      </div>
    );
  }

  const units = profile.units ?? 'metric';
  const suggestedFocus = lastAnalysis ? [...lastAnalysis.lagging].sort((a, b) => a.priority - b.priority).map((l) => l.muscle_group) : [];

  return (
    <div className="min-h-screen bg-stone-950">
      <AppHeader title={TITLES[tab]} onProfile={() => setEditing(true)} />
      <main className="mx-auto max-w-lg px-4 pb-28 pt-6">
        {TABS.map(({ id }) => (
          <div key={id} hidden={tab !== id}>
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
                suggestedFocus={suggestedFocus}
                log={workoutLog}
                exerciseLogs={exerciseLogs}
                onToggle={toggleWorkout}
                onLogExercise={logExercise}
              />
            )}
            {id === 'fuel' && (
              <FuelTab profile={profile} weights={weights} exerciseLogs={exerciseLogs} workoutLog={workoutLog} activities={activities} />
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
                onDeleteActivity={(activityId) => setActivities((prev) => prev.filter((a) => a.id !== activityId))}
                onAddMeasurement={(m) => setMeasurements((prev) => [...prev, m])}
                onDeleteMeasurement={(mId) => setMeasurements((prev) => prev.filter((m) => m.id !== mId))}
                onSetWellness={upsertWellness}
                onDeleteExerciseLog={(logId) => setExerciseLogs((prev) => prev.filter((l) => l.id !== logId))}
                onAddWeight={(kg) => {
                  logWeight(kg);
                  setProfile((p) => (p ? { ...p, weightKg: kg } : p));
                }}
                onDeleteWeight={(date) => setWeights((prev) => prev.filter((w) => w.date !== date))}
              />
            )}
          </div>
        ))}
      </main>
      <BottomNav active={tab} onChange={go} />

      <Sheet open={editing} onClose={() => setEditing(false)} title="עריכת פרופיל">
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
          <Disclaimer />
        </div>
      </Sheet>
    </div>
  );
}

export default App;
