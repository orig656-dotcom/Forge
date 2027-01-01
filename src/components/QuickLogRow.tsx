import { useState } from 'react';
import { Plus } from 'lucide-react';
import { appendQuickSet, quickLogPlaceholders, validateQuickSet } from '@/lib/quickLog';
import { unitLabel } from '@/lib/strength';
import type { LibraryExercise } from '@/data/exercises';
import type { Exercise, ExerciseLog, SetLog, Units } from '@/types';

type Props = {
  exercise: Exercise;
  units: Units;
  /** Library entry for the exercise — decides whether the weight placeholder says "גוף" (bodyweight only) or stays empty (weighted). */
  lib?: LibraryExercise;
  /** Sets already logged for this exercise in the current session. */
  existing?: ExerciseLog;
  /** Previous sessions for this exercise, newest first (same as ExerciseLogger's history). */
  history: ExerciseLog[];
  onAdd: (sets: SetLog[]) => void;
};

/**
 * Small inline quick-log inside one program exercise row: type working
 * weight + reps, tap "הוסף סט" to append one set. The full log sheet
 * (תיעוד משקל וחזרות) stays available for editing all sets.
 */
export default function QuickLogRow({ exercise, units, lib, existing, history, onAdd }: Props) {
  const placeholders = quickLogPlaceholders(exercise, units, existing, history, lib);
  const [weight, setWeight] = useState('');
  const [reps, setReps] = useState('');
  const validation = validateQuickSet(weight, reps, units);
  const showError = (weight.trim() !== '' || reps.trim() !== '') && !validation.ok;

  const add = () => {
    if (!validation.ok) return;
    onAdd(appendQuickSet(existing?.sets, validation.set));
    // Values stay: the next set is usually the same weight/reps.
  };

  return (
    <div className="mt-2">
      <div className="flex items-center gap-1.5">
        <label className="flex items-center gap-1">
          <span className="sr-only">משקל עבודה</span>
          <input
            type="number"
            inputMode="decimal"
            step="0.5"
            min="0"
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
            placeholder={placeholders.weight}
            aria-label="משקל עבודה"
            className="num h-8 w-16 rounded-lg border border-stone-700 bg-stone-900 px-1.5 text-center text-xs font-semibold text-white placeholder:text-stone-600 focus:border-emerald-400 focus:outline-none"
          />
          <span className="text-[10px] font-semibold text-stone-500">{unitLabel(units)}</span>
        </label>
        <label className="flex items-center gap-1">
          <span className="sr-only">חזרות</span>
          <input
            type="number"
            inputMode="numeric"
            min="1"
            max="100"
            value={reps}
            onChange={(e) => setReps(e.target.value)}
            placeholder={placeholders.reps}
            aria-label="חזרות"
            className="num h-8 w-14 rounded-lg border border-stone-700 bg-stone-900 px-1.5 text-center text-xs font-semibold text-white placeholder:text-stone-600 focus:border-emerald-400 focus:outline-none"
          />
          <span className="text-[10px] font-semibold text-stone-500">חזרות</span>
        </label>
        <button
          type="button"
          onClick={add}
          disabled={!validation.ok}
          aria-label="הוספת סט"
          className="flex h-8 shrink-0 items-center gap-1 rounded-lg bg-emerald-400 px-2.5 text-xs font-extrabold text-stone-950 transition-all hover:bg-emerald-300 active:scale-95 disabled:opacity-40"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={3} /> הוסף סט
        </button>
      </div>
      {showError && !validation.ok && <p className="mt-1 text-[11px] text-red-400">{validation.error}</p>}
    </div>
  );
}
