import { useEffect, useRef, useState } from 'react';
import { Check, History, Pause, Play, Plus, SkipForward, Timer, Trophy, TrendingUp, X } from 'lucide-react';
import NextWeightHint from '@/components/NextWeightHint';
import UndoToast, { useUndoToast } from '@/components/UndoToast';
import { formatDate } from '@/lib/format';
import { weightPlaceholder } from '@/lib/quickLog';
import { formatSets, fromDisplay, roundLoad, sessionScore, suggestion, toDisplay, unitLabel, usesLoad } from '@/lib/strength';
import type { LibraryExercise } from '@/data/exercises';
import type { Exercise, ExerciseLog, SetLog, Units } from '@/types';

type Props = {
  exercise: Exercise;
  units: Units;
  /** Library entry for the exercise — decides whether the weight placeholder says "גוף" (bodyweight only) or stays empty (weighted). */
  lib?: LibraryExercise;
  history: ExerciseLog[];
  existing?: ExerciseLog;
  onSave: (sets: SetLog[]) => void;
  onClose: () => void;
};

type Row = { weight: string; reps: string };

const MAX_SETS = 12;

/** exercise.rest is a Hebrew string like "90 שניות" or "2 דקות". Fall back to 90s. */
function parseRestSeconds(rest: string): number {
  const m = rest.match(/(\d+(?:\.\d+)?)/);
  if (!m) return 90;
  const n = Number(m[1]);
  if (/דק/.test(rest)) return Math.round(n * 60);
  return Math.round(n);
}

function formatRest(totalSeconds: number): string {
  const mm = Math.floor(totalSeconds / 60);
  const ss = totalSeconds % 60;
  return `${mm}:${String(ss).padStart(2, '0')}`;
}

function initialRows(exercise: Exercise, units: Units, existing?: ExerciseLog, last?: ExerciseLog): Row[] {
  if (existing) return existing.sets.map((s) => ({ weight: s.weightKg ? String(roundLoad(toDisplay(s.weightKg, units))) : '', reps: String(s.reps) }));
  const count = Math.min(MAX_SETS, Math.max(1, Number(exercise.sets) || last?.sets.length || 3));
  return Array.from({ length: count }, (_, i) => {
    const ref = last?.sets[Math.min(i, last.sets.length - 1)];
    return { weight: ref?.weightKg ? String(roundLoad(toDisplay(ref.weightKg, units))) : '', reps: '' };
  });
}

export default function ExerciseLogger({ exercise, units, lib, history, existing, onSave, onClose }: Props) {
  const last = history[0];
  const [rows, setRows] = useState<Row[]>(() => initialRows(exercise, units, existing, last));
  const [error, setError] = useState('');
  const rowsRef = useRef<HTMLDivElement>(null);

  /**
   * On open, bring the first set row into view so logging starts without
   * scrolling. No autofocus — on iOS that would pop the keyboard open.
   */
  useEffect(() => {
    rowsRef.current?.scrollIntoView({ behavior: 'auto', block: 'nearest' });
  }, []);
  const { undo, showUndo, handleUndo, dismiss: dismissUndo } = useUndoToast();

  /** Removing a set row before saving can be undone from the toast. */
  const removeRow = (i: number) => {
    const removed = rows[i];
    if (!removed) return;
    setRows((prev) => prev.filter((_, idx) => idx !== i));
    showUndo(`סט ${i + 1} הוסר`, () => {
      setRows((prev) => {
        const next = [...prev];
        next.splice(Math.min(i, next.length), 0, removed);
        return next;
      });
    });
  };
  const [result, setResult] = useState<{ pr: boolean } | null>(null);
  const [restLeft, setRestLeft] = useState<number | null>(null);
  const [restRunning, setRestRunning] = useState(false);

  useEffect(() => {
    if (!restRunning || restLeft === null || restLeft <= 0) return;
    const t = setInterval(() => setRestLeft((s) => (s === null ? null : Math.max(0, s - 1))), 1000);
    return () => clearInterval(t);
  }, [restRunning, restLeft]);

  useEffect(() => {
    if (restLeft === 0) setRestRunning(false);
  }, [restLeft]);

  const update = (i: number, field: keyof Row, value: string) =>
    setRows((prev) => prev.map((r, idx) => (idx === i ? { ...r, [field]: value } : r)));

  const save = () => {
    const sets: SetLog[] = [];
    for (const r of rows) {
      if (!r.reps.trim()) continue;
      const reps = Number(r.reps);
      const weight = r.weight.trim() ? Number(r.weight) : 0;
      if (!Number.isInteger(reps) || reps < 1 || reps > 100) return setError('מספר החזרות צריך להיות מספר שלם בין 1 ל-100.');
      if (!Number.isFinite(weight) || weight < 0 || fromDisplay(weight, units) > 500) return setError('יש להזין משקל הגיוני, או להשאיר ריק לתרגילי משקל גוף.');
      sets.push({ weightKg: Math.round(fromDisplay(weight, units) * 100) / 100, reps });
    }
    if (sets.length === 0) return setError('יש להזין חזרות לפחות לסט אחד.');

    const entry = { id: '', date: '', exercise: exercise.name, sets };
    const loaded = usesLoad([...history, entry]);
    const best = Math.max(0, ...history.map((h) => sessionScore(h, loaded)));
    onSave(sets);
    // PR flag only for a NEW log entry, never when editing an existing one.
    setResult({ pr: !existing && history.length > 0 && sessionScore(entry, loaded) > best });
    // Start the rest timer automatically from the exercise's rest value.
    setRestLeft(parseRestSeconds(exercise.rest));
    setRestRunning(true);
  };

  if (result) {
    return (
      <div className="animate-fade-up py-6 text-center">
        <div className={`mx-auto grid h-16 w-16 place-items-center rounded-2xl ${result.pr ? 'bg-amber-400 text-stone-950' : 'bg-emerald-400 text-stone-950'}`}>
          {result.pr ? <Trophy className="h-8 w-8" /> : <Check className="h-8 w-8" strokeWidth={3} />}
        </div>
        <p className="mt-5 text-2xl font-extrabold text-white">{result.pr ? 'שיא אישי חדש!' : 'הסטים נשמרו'}</p>
        <p className="mt-2 text-sm text-stone-400">
          {result.pr ? 'עקפת את כל האימונים הקודמים שלך. ככה נראה עומס מתקדם בפעולה.' : 'עוד צעד בדרך להיות חזק יותר. ממשיכים לצבור אימונים.'}
        </p>

        {restLeft !== null && (
          <div className="mx-auto mt-6 max-w-xs rounded-2xl border border-stone-800 bg-stone-900 p-4">
            <p className="flex items-center justify-center gap-1.5 text-xs font-semibold text-stone-500">
              <Timer className="h-4 w-4 text-emerald-400" /> מנוחה עד הסט הבא
            </p>
            <p className="num mt-1 text-4xl font-extrabold text-white">{formatRest(restLeft)}</p>
            {restLeft === 0 && <p className="mt-1 text-sm font-semibold text-emerald-300">המנוחה הסתיימה — אפשר להמשיך</p>}
            <div className="mt-3 flex items-center justify-center gap-2">
              <button
                onClick={() => setRestRunning((r) => !r)}
                disabled={restLeft === 0}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-sm font-bold text-stone-950 transition-colors hover:bg-stone-200 disabled:opacity-40"
              >
                {restRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                {restRunning ? 'השהה' : 'המשך'}
              </button>
              <button
                onClick={() => setRestLeft((s) => (s ?? 0) + 15)}
                className="rounded-full bg-stone-800 px-3.5 py-2 text-sm font-semibold text-stone-200 transition-colors hover:bg-stone-700"
              >
                +15 שניות
              </button>
              <button
                onClick={() => { setRestRunning(false); setRestLeft(null); }}
                className="inline-flex items-center gap-1.5 rounded-full bg-stone-800 px-3.5 py-2 text-sm font-semibold text-stone-200 transition-colors hover:bg-stone-700"
              >
                <SkipForward className="h-4 w-4" /> דלג
              </button>
            </div>
          </div>
        )}

        <button onClick={onClose} className="btn-primary mt-8">סיום</button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div>
        <p className="text-lg font-extrabold leading-snug text-white">{exercise.name}</p>
        <p className="mt-0.5 text-xs text-stone-400">
          יעד <span className="num">{exercise.sets} × {exercise.reps}</span> · מנוחה <span className="num">{exercise.rest}</span>
        </p>
      </div>

      {last && (
        <div className="flex gap-3 rounded-2xl border border-stone-800 bg-stone-900 p-2.5 text-xs">
          <History className="mt-0.5 h-4 w-4 shrink-0 text-stone-500" />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-stone-500">בפעם הקודמת · {formatDate(last.date, { day: 'numeric', month: 'short' })}</p>
            <p className="num mt-0.5 font-semibold text-stone-200">{formatSets(last.sets, units)}</p>
          </div>
        </div>
      )}

      <div className="flex gap-3 rounded-2xl bg-amber-400/10 p-2.5 text-xs leading-snug text-amber-100">
        <TrendingUp className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
        <p>{suggestion(last, exercise.reps, units)}</p>
      </div>

      <NextWeightHint history={history} exercise={exercise} units={units} />

      <div ref={rowsRef}>
        <div className="mb-1.5 grid grid-cols-[2rem_1fr_1fr_2rem] gap-2 px-1 text-[11px] font-semibold uppercase tracking-wide text-stone-500">
          <span>סט</span>
          <span>משקל ({unitLabel(units)})</span>
          <span>חזרות</span>
          <span />
        </div>
        <div className="space-y-2">
          {rows.map((r, i) => {
            const ref = last?.sets[i];
            return (
              <div key={i} className="grid grid-cols-[2rem_1fr_1fr_2rem] items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-stone-800 text-xs font-extrabold text-stone-300"><span className="num">{i + 1}</span></span>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.5"
                  min="0"
                  value={r.weight}
                  onChange={(e) => update(i, 'weight', e.target.value)}
                  placeholder={weightPlaceholder(ref?.weightKg, units, lib)}
                  aria-label={`משקל לסט ${i + 1}`}
                  className="field py-2.5 text-center"
                />
                <input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  value={r.reps}
                  onChange={(e) => update(i, 'reps', e.target.value)}
                  placeholder={ref ? String(ref.reps) : exercise.reps}
                  aria-label={`חזרות לסט ${i + 1}`}
                  className="field py-2.5 text-center"
                />
                <button
                  onClick={() => removeRow(i)}
                  disabled={rows.length === 1}
                  aria-label={`הסרת סט ${i + 1}`}
                  className="grid h-8 w-8 place-items-center rounded-lg text-stone-600 transition-colors hover:text-red-300 disabled:opacity-30"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>
        {rows.length < MAX_SETS && (
          <button
            onClick={() => setRows((prev) => [...prev, { weight: prev[prev.length - 1]?.weight ?? '', reps: '' }])}
            className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-300 transition-colors hover:text-emerald-200"
          >
            <Plus className="h-4 w-4" /> הוספת סט
          </button>
        )}
      </div>

      <p className="text-xs text-stone-500">בתרגילי משקל גוף אפשר להשאיר את המשקל ריק. שורות בלי חזרות לא יישמרו.</p>

      {/*
        Sticky footer: the save button stays pinned to the bottom of the
        sheet while the set rows scroll underneath it, so it is always
        visible — no more scrolling down to save. The validation error
        lives here too, right above the button, so it is seen on tap.
      */}
      <div className="sticky bottom-0 z-10 -mx-5 rounded-b-3xl border-t border-stone-800 bg-stone-950/95 px-5 pb-3 pt-3 backdrop-blur">
        {error && <p role="alert" className="mb-2 text-sm font-semibold text-red-300">{error}</p>}
        <button onClick={save} className="btn-primary">
          <Check className="h-5 w-5" /> {existing ? 'עדכון התיעוד' : 'שמירת הסטים'}
        </button>
      </div>
      <UndoToast undo={undo} onUndo={handleUndo} onDismiss={dismissUndo} />
    </div>
  );
}
