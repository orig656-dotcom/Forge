import { ArrowUp, RotateCcw, TrendingUp } from 'lucide-react';
import { DELOAD_FRACTION, nextProgression } from '@/lib/progression';
import { formatLoad } from '@/lib/strength';
import type { ExerciseLog, Units } from '@/types';

type Props = {
  /** Logs for this exercise (same `history` prop ExerciseLogger receives). */
  history: ExerciseLog[];
  /** The exercise being logged — name (for muscle-group classification) and target rep range. */
  exercise: { name: string; reps: string };
  units: Units;
  /**
   * Date of the user's most recent activity of any kind. When omitted, the
   * deload check falls back to this exercise's last log date.
   */
  lastActiveAt?: string | Date | null;
};

/**
 * "Next time" card for the exercise logger: the suggested weight (or rep)
 * for the next session, or a gentle deload after a missed week.
 * Renders nothing on a first-time exercise — the logger's own suggestion
 * box already covers that case.
 */
export default function NextWeightHint({ history, exercise, units, lastActiveAt }: Props) {
  const next = nextProgression({ history, targetReps: exercise.reps, units, lastActiveAt });

  if (next.kind === 'first-time') return null;

  if (next.kind === 'deload') {
    return (
      <div className="flex gap-3 rounded-2xl border border-sky-400/30 bg-sky-400/10 p-3.5 text-sm">
        <RotateCcw className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" />
        <div className="min-w-0">
          <p className="font-extrabold text-sky-100">חזרה הדרגתית אחרי הפסקה</p>
          <p className="mt-0.5 leading-snug text-sky-200/90">
            עברו {next.daysSinceLastActive} ימים מאז הפעילות האחרונה. בפעם הבאה התחילו עם כ-
            <span className="num font-extrabold text-white"> {formatLoad(next.deloadWeightKg, units)}</span> — כ-
            {Math.round(DELOAD_FRACTION * 100)}% מהמשקל האחרון ({formatLoad(next.lastWeightKg, units)}), כדי לחזור
            לשגרה בבטחה.
          </p>
        </div>
      </div>
    );
  }

  if (next.kind === 'add-weight') {
    return (
      <div className="flex gap-3 rounded-2xl border border-emerald-400/30 bg-emerald-400/10 p-3.5 text-sm">
        <TrendingUp className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
        <div className="min-w-0">
          <p className="font-extrabold text-emerald-100">
            בפעם הבאה: <span className="num">{formatLoad(next.nextWeightKg, units)}</span>
          </p>
          <p className="mt-0.5 leading-snug text-emerald-200/90">
            {next.reason === 'top-of-range'
              ? `הגעתם ל-${next.topReps ?? 'ראש הטווח'} חזרות בכל הסטים — הגיע הזמן לעלות במשקל.`
              : 'שברתם את השיא הקודם בתרגיל הזה — נסו לעלות מעט במשקל.'}
          </p>
        </div>
      </div>
    );
  }

  // add-rep (loaded or bodyweight)
  return (
    <div className="flex gap-3 rounded-2xl border border-stone-800 bg-stone-900 p-3.5 text-sm">
      <ArrowUp className="mt-0.5 h-4 w-4 shrink-0 text-stone-400" />
      <div className="min-w-0">
        <p className="font-extrabold text-stone-100">
          {next.weightKg > 0 ? (
            <>
              בפעם הבאה: הישארו על <span className="num">{formatLoad(next.weightKg, units)}</span>
            </>
          ) : (
            'בפעם הבאה: אותו תרגיל, חזרה נוספת'
          )}
        </p>
        <p className="mt-0.5 leading-snug text-stone-400">
          {next.weightKg > 0
            ? 'נסו להוסיף חזרה אחת לפחות בסט אחד. כשתגיעו לראש טווח החזרות בכל הסטים — תעלו במשקל.'
            : 'נסו להוסיף חזרה אחת בכל סט לעומת הפעם הקודמת.'}
        </p>
      </div>
    </div>
  );
}
