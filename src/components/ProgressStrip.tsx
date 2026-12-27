import { CheckCircle2, Flame, Trophy } from 'lucide-react';

type Props = {
  streakDays: number;
  level: number;
  levelName: string;
  xp: number;
  xpProgress: number;
  xpIntoLevel: number;
  xpForNextLevel: number;
  questsDone: number;
  questsTotal: number;
};

/**
 * One compact strip under the hero: streak, XP/level (thin progress bar)
 * and today's quests as "x/3" — a single row in a single card, not three
 * separate cards. The details (quest list, calendar, nudges, reminders)
 * live in the collapsed "היום שלי" section below.
 */
export default function ProgressStrip({
  streakDays,
  level,
  levelName,
  xp,
  xpProgress,
  xpIntoLevel,
  xpForNextLevel,
  questsDone,
  questsTotal,
}: Props) {
  return (
    <section className="flex items-center gap-2 rounded-2xl border border-stone-800 bg-stone-900 px-2.5 py-3 min-[400px]:px-3">
      <div className="flex min-w-0 flex-1 items-center gap-1.5">
        <Flame className="h-5 w-5 shrink-0 text-amber-400" />
        <p className="truncate text-sm font-extrabold text-white">
          {streakDays} <span className="font-semibold text-stone-400">{streakDays === 1 ? 'יום רצף' : 'ימי רצף'}</span>
        </p>
      </div>

      <div className="min-w-0 flex-[2] border-x border-stone-800 px-2 min-[400px]:px-3">
        <p className="flex items-center gap-1.5 text-sm font-extrabold text-white">
          <Trophy className="h-4 w-4 shrink-0 text-emerald-400" />
          <span className="truncate">
            רמה {level} · {levelName}
          </span>
        </p>
        <div
          className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-stone-800"
          role="progressbar"
          aria-valuenow={Math.round(xpProgress * 100)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className="h-full rounded-full bg-emerald-400 transition-all" style={{ width: `${Math.round(xpProgress * 100)}%` }} />
        </div>
        <p className="mt-1 text-[11px] leading-snug text-stone-500">
          <span className="whitespace-nowrap">{xp} XP</span>
          {xpForNextLevel > 0 ? (
            <>
              {' · '}
              <span className="whitespace-nowrap">עוד {xpForNextLevel - xpIntoLevel} לרמה הבאה</span>
            </>
          ) : (
            ' · רמה מקסימלית'
          )}
        </p>
      </div>

      <div className="flex shrink-0 items-center justify-end gap-1.5">
        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
        <p className="whitespace-nowrap text-sm font-extrabold text-white">
          {questsDone}/{questsTotal}{' '}
          <span className="hidden font-semibold text-stone-400 min-[400px]:inline">משימות</span>
        </p>
      </div>
    </section>
  );
}
