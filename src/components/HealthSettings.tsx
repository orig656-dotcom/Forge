import { useEffect, useState } from 'react';
import { Activity, Check, HeartPulse, Loader2, Scale, Upload } from 'lucide-react';
import type { ActivityLog, WorkoutLogEntry } from '@/types';
import { forgeActivityToHealthWorkout, forgeStrengthSessionToHealthWorkout, healthWorkoutTypeLabel } from '@/lib/health';
import {
  exportWorkout,
  getHealthPlatform,
  importLatestWeight,
  isHealthAvailable,
  requestPermissions,
  type HealthPlatform,
} from '@/lib/healthBridge';

type Props = {
  /** Recent activities (runs / combat / other) — used for workout export. */
  activities: ActivityLog[];
  /** Completed plan days — used for strength-workout export. */
  workoutLog: WorkoutLogEntry[];
  /** Body weight in kg, used only to estimate energy for exported runs. */
  bodyWeightKg?: number;
  /** Called only after the user confirms the imported weight. */
  onImportWeight: (kg: number) => void;
};

/**
 * Apple Health settings (profile/settings sheet, next to NotificationSettings).
 *
 * HealthKit exists only inside the native iOS app. On web/Android the section
 * says so honestly instead of pretending to work. On iOS the plugin is loaded
 * lazily — when it is missing, the section reports that Health is unavailable
 * and never crashes. Importing weight always asks the user to confirm the
 * value before anything is written to Forge's weight log.
 */
export default function HealthSettings({ activities, workoutLog, bodyWeightKg, onImportWeight }: Props) {
  const [platform, setPlatform] = useState<HealthPlatform | 'loading'>('loading');
  const [available, setAvailable] = useState<boolean | null>(null);
  const [permissionGranted, setPermissionGranted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [pendingImport, setPendingImport] = useState<{ kg: number; date: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const p = await getHealthPlatform();
      if (cancelled) return;
      setPlatform(p);
      if (p !== 'ios') return;
      const ok = await isHealthAvailable();
      if (!cancelled) setAvailable(ok);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const ensurePermission = async (): Promise<boolean> => {
    if (permissionGranted) return true;
    const granted = await requestPermissions();
    setPermissionGranted(granted);
    return granted;
  };

  const handleImport = async () => {
    setBusy(true);
    setMessage(null);
    setPendingImport(null);
    if (!(await ensurePermission())) {
      setBusy(false);
      setMessage('ההרשאה ל־Apple Health לא אושרה. אפשרו גישה למשקל בהגדרות הבריאות של האייפון.');
      return;
    }
    const sample = await importLatestWeight();
    setBusy(false);
    if (!sample) {
      setMessage('לא נמצאה שקילה ב־Apple Health ב־30 הימים האחרונים.');
      return;
    }
    setPendingImport(sample);
  };

  const confirmImport = () => {
    if (!pendingImport) return;
    onImportWeight(pendingImport.kg);
    setMessage(`המשקל ${pendingImport.kg} ק״ג נשמר ביומן השקילה.`);
    setPendingImport(null);
  };

  const handleExport = async () => {
    setBusy(true);
    setMessage(null);
    if (!(await ensurePermission())) {
      setBusy(false);
      setMessage('ההרשאה ל־Apple Health לא אושרה. אפשרו גישה לאימונים בהגדרות הבריאות של האייפון.');
      return;
    }
    const since = Date.now() - 90 * 86_400_000;
    const workouts = [
      ...activities
        .filter((a) => new Date(a.date).getTime() >= since)
        .map((a) => forgeActivityToHealthWorkout(a, bodyWeightKg)),
      ...workoutLog
        .filter((w) => new Date(w.date).getTime() >= since)
        .map((w) => forgeStrengthSessionToHealthWorkout({ date: w.date })),
    ].filter((w): w is NonNullable<typeof w> => w !== null);
    const toExport = workouts.slice(0, 50);
    let succeeded = 0;
    for (const workout of toExport) {
      if (await exportWorkout(workout)) succeeded++;
    }
    setBusy(false);
    setMessage(
      toExport.length === 0
        ? 'אין אימונים ב־90 הימים האחרונים לייצוא.'
        : succeeded === toExport.length
          ? `יוצאו ${succeeded} אימונים ל־Apple Health.`
          : `יוצאו ${succeeded} מתוך ${toExport.length} אימונים. חלק מהאימונים לא נשמרו — נסו שוב מאוחר יותר.`,
    );
  };

  return (
    <section className="animate-fade-up space-y-3 rounded-3xl border border-stone-800 bg-stone-900 p-5">
      <div className="flex items-start gap-3">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-rose-400/15 text-rose-300">
          <HeartPulse className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-lg font-extrabold text-white">Apple Health</h2>
          <p className="mt-1 text-sm text-stone-400">
            ייבוא שקילה אחרונה וייצוא אימונים לאפליקציית הבריאות של האייפון.
          </p>
        </div>
      </div>

      {platform === 'loading' ? (
        <p className="flex items-center gap-2 rounded-xl bg-stone-800/60 px-4 py-3 text-sm font-semibold text-stone-400">
          <Loader2 className="h-4 w-4 animate-spin" />
          בודק זמינות של Apple Health…
        </p>
      ) : platform !== 'ios' ? (
        <p className="rounded-xl bg-stone-800/60 px-4 py-3 text-sm font-semibold text-stone-400">
          Apple Health זמין רק באפליקציית האייפון (iOS). בגלישה מהדפדפן {platform === 'android' ? 'ובאנדרואיד ' : ''}
          אי אפשר להתחבר אליו — השקילות והאימונים נשמרים כרגיל בתוך Forge. חיבור Health Connect לאנדרואיד עדיין לא
          נתמך.
        </p>
      ) : available === false ? (
        <p className="rounded-xl bg-stone-800/60 px-4 py-3 text-sm font-semibold text-stone-400">
          Apple Health לא זמין בגרסה הזו של האפליקציה. ודאו שהאפליקציה הותקנה מה־App Store ושהמכשיר תומך ב־HealthKit.
        </p>
      ) : (
        <div className="space-y-2">
          <p className="flex items-center gap-2 rounded-xl bg-emerald-400/10 px-4 py-3 text-sm font-bold text-emerald-300">
            <Check className="h-4 w-4" />
            Apple Health זמין במכשיר{permissionGranted ? ' · ההרשאה אושרה' : ''}
          </p>

          <button
            onClick={handleImport}
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-rose-400 px-6 py-3.5 text-sm font-extrabold text-stone-950 transition-all hover:bg-rose-300 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-stone-800 disabled:text-stone-500"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Scale className="h-4 w-4" />}
            ייבוא שקילה אחרונה מ־Apple Health
          </button>

          {pendingImport && (
            <div className="space-y-2 rounded-2xl border border-amber-400/40 bg-amber-400/10 p-4">
              <p className="text-sm font-bold text-amber-200">
                נמצאה שקילה: {pendingImport.kg} ק״ג ({new Date(pendingImport.date).toLocaleDateString('he-IL')}).
                לשמור אותה ביומן השקילה?
              </p>
              <div className="flex gap-2">
                <button
                  onClick={confirmImport}
                  className="flex-1 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-extrabold text-stone-950 transition-all hover:bg-amber-300"
                >
                  כן, לשמור
                </button>
                <button
                  onClick={() => setPendingImport(null)}
                  className="flex-1 rounded-xl border border-stone-700 px-4 py-2.5 text-sm font-bold text-stone-200 transition-all hover:border-stone-500"
                >
                  ביטול
                </button>
              </div>
            </div>
          )}

          <button
            onClick={handleExport}
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-stone-700 px-6 py-3 text-sm font-bold text-stone-200 transition-all hover:border-stone-500 disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            ייצוא אימונים ל־Apple Health
          </button>

          <p className="flex items-start gap-2 text-xs leading-relaxed text-stone-500">
            <Activity className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            מיוצאים אימוני כוח ({healthWorkoutTypeLabel('traditionalStrengthTraining')}), ריצות ואימונים נוספים מ־90
            הימים האחרונים — עד 50 אימונים בכל ייצוא.
          </p>
        </div>
      )}

      {message && (
        <p role="status" className="rounded-xl bg-stone-800/60 px-4 py-3 text-sm font-semibold text-stone-300">
          {message}
        </p>
      )}
    </section>
  );
}
