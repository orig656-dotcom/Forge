import { useState } from 'react';
import { AlertCircle, BookOpen, ClipboardList, Loader2 } from 'lucide-react';
import ExerciseLibrary from '@/components/ExerciseLibrary';
import ProgramHistory from '@/components/ProgramHistory';
import ProgramPicker from '@/components/ProgramPicker';
import ProScreen from '@/components/ProScreen';
import WorkoutForm from '@/components/WorkoutForm';
import WorkoutPlanView from '@/components/WorkoutPlanView';
import { programToWorkoutPlan } from '@/data/programs';
import { sanitizePrefs } from '@/data/training';
import { generateWorkoutPlan } from '@/lib/api';
import { planExerciseNames } from '@/lib/planSwap';
import { type ProgramHistoryEntry } from '@/lib/programHistory';
import { useStoredState } from '@/lib/storage';
import type { ExerciseLog, Profile, SetLog, WorkoutLogEntry, WorkoutPlan, WorkoutPrefs } from '@/types';

type Props = {
  profile: Profile;
  plan: WorkoutPlan | null;
  onPlanChange: (plan: WorkoutPlan | null) => void;
  /** Archived previous plans (full data), for viewing and restoring. */
  programHistory: ProgramHistoryEntry[];
  onRestoreProgram: (entry: ProgramHistoryEntry) => void;
  suggestedFocus: string[];
  log: WorkoutLogEntry[];
  exerciseLogs: ExerciseLog[];
  onToggle: (planId: string, key: string) => void;
  onLogExercise: (entry: { planId: string; sessionKey: string; exercise: string; sets: SetLog[] }) => void;
  /** The user's current level (from XP), passed to the exercise library for content unlocks. */
  currentLevel?: number;
};

type View = 'plan' | 'library';

const VIEWS: { id: View; label: string; icon: typeof BookOpen }[] = [
  { id: 'plan', label: 'התוכנית שלי', icon: ClipboardList },
  { id: 'library', label: 'ספריית תרגילים', icon: BookOpen },
];

const MAX_AVOID = 40;

export default function TrainTab({ profile, plan, onPlanChange, programHistory, onRestoreProgram, suggestedFocus, log, exerciseLogs, onToggle, onLogExercise, currentLevel = 1 }: Props) {
  const [previousExercises, setPreviousExercises] = useStoredState<string[]>('previousPlanExercises', []);
  const [storedPrefs, setStoredPrefs] = useStoredState<WorkoutPrefs | null>('workoutPrefs', null);
  const lastPrefs = sanitizePrefs(storedPrefs);
  const [view, setView] = useState<View>('plan');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPro, setShowPro] = useState(false);

  const generate = async (prefs: WorkoutPrefs) => {
    setLoading(true);
    setError('');
    window.scrollTo({ top: 0 });
    try {
      setStoredPrefs(prefs);
      const avoid = Array.isArray(previousExercises) ? previousExercises.filter((n) => typeof n === 'string').slice(0, MAX_AVOID) : [];
      const variationSeed = Math.floor(Math.random() * 1_000_000);
      onPlanChange(await generateWorkoutPlan(profile, prefs, { avoid, variationSeed }));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'משהו השתבש. נסו שוב.');
    } finally {
      setLoading(false);
    }
  };

  const renderPlan = () => {
    if (loading) {
      return (
        <div className="flex animate-fade-up flex-col items-center py-20 text-center">
          <Loader2 className="h-10 w-10 animate-spin text-emerald-400" />
          <p className="mt-6 text-xl font-semibold text-white">
            בונים את <span className="num">4</span> השבועות הבאים שלך
          </p>
          <p className="mt-2 max-w-xs text-sm text-stone-400">מאזנים נפח, התאוששות ואת השרירים בעדיפות שלך. זה לוקח עד חצי דקה.</p>
        </div>
      );
    }
    if (plan) {
      return (
        <WorkoutPlanView
          key={plan.id}
          plan={plan}
          log={log}
          exerciseLogs={exerciseLogs}
          units={profile.units ?? 'metric'}
          onToggle={(key) => onToggle(plan.id, key)}
          onLogExercise={(exercise, sessionKey, sets) => onLogExercise({ planId: plan.id, sessionKey, exercise, sets })}
          exclusions={lastPrefs?.exclusions}
          onPlanChange={onPlanChange}
          onNewPlan={() => {
            setPreviousExercises(planExerciseNames(plan).slice(0, MAX_AVOID));
            onPlanChange(null);
          }}
        />
      );
    }
    return (
      <div className="space-y-4">
        {error && (
          <div role="alert" className="flex gap-3 rounded-2xl bg-red-500/10 p-4 text-sm text-red-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>{error}</p>
          </div>
        )}
        {showPro ? (
          <div className="space-y-3">
            <button onClick={() => setShowPro(false)} className="text-sm font-bold text-emerald-300 hover:text-emerald-200">
              חזרה לתוכניות המוכנות
            </button>
            <ProScreen />
          </div>
        ) : (
          <ProgramPicker
            onSelect={(program) => onPlanChange(programToWorkoutPlan(program))}
            isProUser={false}
            onShowPro={() => setShowPro(true)}
          />
        )}
        {/* No key on WorkoutForm: suggestedFocus seeds the focus only on first mount
            (useState initialiser), so a new analysis must not wipe choices already filled in. */}
        <WorkoutForm suggestedFocus={suggestedFocus} initial={lastPrefs} onGenerate={generate} />
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div role="tablist" className="grid grid-cols-2 gap-1 rounded-2xl bg-stone-900 p-1">
        {VIEWS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            role="tab"
            aria-selected={view === id}
            onClick={() => setView(id)}
            className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition-all ${
              view === id ? 'bg-white text-stone-950 shadow' : 'text-stone-400 hover:text-white'
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>
      {view === 'plan' ? renderPlan() : <ExerciseLibrary currentLevel={currentLevel} />}
      {view === 'plan' && <ProgramHistory history={programHistory} currentPlanId={plan?.id} onRestore={onRestoreProgram} />}
    </div>
  );
}
