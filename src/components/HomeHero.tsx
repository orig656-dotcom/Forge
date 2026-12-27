import { BedDouble, ClipboardCheck, Dumbbell, Play } from 'lucide-react';

type Props = {
  isTrainingDay: boolean;
  dayLabel?: string;
  hasWeighedToday?: boolean;
  onStartWorkout: () => void;
  /** Rest-day primary action: a daily check-in instead of a workout. */
  onRestAction?: () => void;
};

/**
 * The single primary hero of the home screen: today's workout (or rest day)
 * + one large start button. Kept compact so it is visible without scrolling
 * on a 390px-wide phone. The weigh-in line here is the only weigh-in
 * reminder outside the collapsed "היום שלי" section — the weigh quest and
 * the weigh reminder string live only inside it.
 */
export default function HomeHero({ isTrainingDay, dayLabel, hasWeighedToday, onStartWorkout, onRestAction }: Props) {
  const today = new Date().toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <section className="rounded-2xl border border-stone-800 bg-stone-900 p-4">
      <p className="text-xs font-semibold text-stone-500">{today}</p>

      <div className="mt-2 flex items-center gap-3">
        <div
          className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${
            isTrainingDay ? 'bg-emerald-400 text-stone-950' : 'bg-stone-800 text-stone-300'
          }`}
        >
          {isTrainingDay ? <Dumbbell className="h-5 w-5" /> : <BedDouble className="h-5 w-5" />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-lg font-extrabold leading-tight text-white">{isTrainingDay ? 'היום יום אימון' : 'היום יום מנוחה'}</p>
          {isTrainingDay ? (
            dayLabel && <p className="mt-0.5 truncate text-sm font-semibold text-stone-200">{dayLabel}</p>
          ) : (
            <p className="mt-0.5 text-sm text-stone-400">מנוחה והתאוששות — מחר חוזרים לעבודה.</p>
          )}
        </div>
      </div>

      {isTrainingDay ? (
        <button
          type="button"
          onClick={onStartWorkout}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-400 py-3 text-base font-extrabold text-stone-950"
        >
          <Play className="h-5 w-5" />
          התחל אימון
        </button>
      ) : (
        <button
          type="button"
          onClick={onRestAction}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-stone-800 py-3 text-base font-extrabold text-white"
        >
          <ClipboardCheck className="h-5 w-5" />
          צ׳ק-אין יומי
        </button>
      )}

      {hasWeighedToday === false && (
        <p className="mt-2.5 flex items-center gap-1.5 text-xs font-semibold text-amber-200/90">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
          עוד לא נשקלת היום
        </p>
      )}
    </section>
  );
}
