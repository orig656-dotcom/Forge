import { useState } from 'react';
import { CalendarDays, Check, Dumbbell, Layers, Sparkles } from 'lucide-react';
import { PROGRAMS, PROGRAM_GOAL_LABELS, programExerciseName, type ReadyProgram } from '@/data/programs';
import { DIFFICULTY_LABELS } from '@/data/exercises';
import { ProBadge } from '@/components/ProScreen';

type Props = {
  /** Called when the user picks a program. The parent converts it with
   * `programToWorkoutPlan` and saves it via the existing plan flow (`onPlanChange`). */
  onSelect: (program: ReadyProgram) => void;
  /** Id of the program already in use, if any — its card shows "בשימוש". */
  activeProgramId?: string | null;
  disabled?: boolean;
  /** Whether the user has Pro — Pro programs are locked without it. */
  isProUser?: boolean;
  /** Called when the user taps a locked Pro program. */
  onShowPro?: () => void;
};

export default function ProgramPicker({ onSelect, activeProgramId, disabled, isProUser = false, onShowPro }: Props) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  return (
    <div className="space-y-4">
      <div className="animate-fade-up">
        <p className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/10 px-2.5 py-1 text-xs font-bold text-emerald-300">
          <Sparkles className="h-3.5 w-3.5" /> תוכניות מוכנות
        </p>
        <h2 className="mt-3 text-xl font-extrabold text-white">בחרו תוכנית והתחילו</h2>
        <p className="mt-1 text-sm text-stone-400">ארבע תוכניות מוכנות לפי המטרה שלכם. הבחירה יוצרת תוכנית אימונים מלאה של 4 שבועות, שאפשר לערוך ולהחליף אחר כך.</p>
      </div>

      {PROGRAMS.map((program) => {
        const isActive = activeProgramId === program.id;
        const expanded = expandedId === program.id;
        const isLocked = Boolean(program.isPro) && !isProUser;
        const exerciseCount = program.days.reduce((n, d) => n + d.exercises.length, 0);
        return (
          <article key={program.id} className="animate-fade-up overflow-hidden rounded-3xl border border-stone-800 bg-stone-900">
            <div className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="flex items-center gap-2 text-lg font-extrabold text-white">
                    {program.he}
                    {program.isPro && <ProBadge />}
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-stone-400">{program.description}</p>
                </div>
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-emerald-400/15 text-emerald-300">
                  <Dumbbell className="h-5 w-5" />
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-full bg-stone-800 px-2.5 py-1 text-xs font-bold text-stone-300">
                  <CalendarDays className="h-3.5 w-3.5" /> {program.daysPerWeek} ימים בשבוע
                </span>
                <span className="rounded-full bg-stone-800 px-2.5 py-1 text-xs font-bold text-stone-300">
                  {PROGRAM_GOAL_LABELS[program.goal]}
                </span>
                <span className="rounded-full bg-stone-800 px-2.5 py-1 text-xs font-bold text-stone-300">
                  {DIFFICULTY_LABELS[program.level]}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-stone-800 px-2.5 py-1 text-xs font-bold text-stone-300">
                  <Layers className="h-3.5 w-3.5" /> {program.durationWeeks} שבועות · {exerciseCount} תרגילים
                </span>
                <span className="rounded-full bg-stone-800 px-2.5 py-1 text-xs font-bold text-stone-300">{program.equipment}</span>
              </div>

              <button
                onClick={() => setExpandedId(expanded ? null : program.id)}
                aria-expanded={expanded}
                className="mt-4 text-sm font-bold text-emerald-300 transition-colors hover:text-emerald-200"
              >
                {expanded ? 'הסתרת פירוט הימים' : 'צפייה בימי האימון'}
              </button>

              {expanded && (
                <div className="mt-3 space-y-3">
                  {program.days.map((day) => (
                    <div key={day.name} className="rounded-2xl border border-stone-800 bg-stone-950/60 p-3">
                      <p className="text-sm font-bold text-white">{day.name}</p>
                      <p className="text-xs text-stone-500">{day.focus}</p>
                      <ul className="mt-2 space-y-1">
                        {day.exercises.map((ex) => (
                          <li key={programExerciseName(ex)} className="flex items-baseline justify-between gap-2 text-sm">
                            <span className="text-stone-300">{programExerciseName(ex)}</span>
                            <span className="num shrink-0 text-xs font-bold text-stone-400">
                              {ex.sets} × {ex.reps}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}

              <button
                onClick={() => (isLocked ? onShowPro?.() : onSelect(program))}
                disabled={disabled || isActive}
                className={`mt-4 w-full rounded-2xl px-4 py-3 text-sm font-extrabold transition-colors ${
                  isActive
                    ? 'cursor-default bg-stone-800 text-emerald-300'
                    : isLocked
                      ? 'bg-amber-400/15 text-amber-300 ring-1 ring-amber-400/40 hover:bg-amber-400/25'
                      : 'bg-emerald-400 text-stone-950 hover:bg-emerald-300 disabled:cursor-not-allowed disabled:bg-stone-800 disabled:text-stone-600'
                }`}
              >
                {isActive ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Check className="h-4 w-4" /> תוכנית זו בשימוש
                  </span>
                ) : isLocked ? (
                  'תוכנית Pro — לצפייה בתכונות Pro'
                ) : (
                  'בחירת תוכנית זו'
                )}
              </button>
              {isLocked && (
                <p className="mt-2 text-center text-xs font-semibold text-amber-300">תוכנית הכוח המתקדמת זמינה ב-Pro. התשלום ייפתח בהמשך.</p>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}
