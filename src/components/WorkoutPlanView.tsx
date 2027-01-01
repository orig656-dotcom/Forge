import { useEffect, useRef, useState } from 'react';
import { ArrowLeftRight, BookOpen, Check, ChevronDown, Dumbbell, NotebookPen, Play, RefreshCw, ShieldCheck, Shuffle, TrendingUp } from 'lucide-react';
import ExerciseCard from '@/components/ExerciseCard';
import ExerciseLogger from '@/components/ExerciseLogger';
import QuickLogRow from '@/components/QuickLogRow';
import Sheet from '@/components/Sheet';
import SwapExerciseSheet from '@/components/SwapExerciseSheet';
import { ENV_ICONS } from '@/components/envIcons';
import { findLibraryExercise, type LibraryExercise } from '@/data/exercises';
import { ENV_LABEL, SPLIT_META } from '@/data/training';
import { revertExercise, swapExercise } from '@/lib/planSwap';
import { parseYouTubeUrl, youtubeEmbedUrl, youtubeThumbnailUrl } from '@/lib/youtube';
import { announceVideoPlay, useStopVideoOnOtherPlay } from '@/lib/videoPlayback';
import { exerciseKey, formatSets } from '@/lib/strength';
import type { Exercise, ExerciseLog, SetLog, Units, WorkoutLogEntry, WorkoutPlan } from '@/types';

type Props = {
  plan: WorkoutPlan;
  log: WorkoutLogEntry[];
  exerciseLogs: ExerciseLog[];
  units: Units;
  /** Guest (one-time friend) plan: read-only — no logging, swapping, completing or saving. */
  guest?: boolean;
  onToggle?: (key: string) => void;
  onLogExercise?: (exercise: string, sessionKey: string, sets: SetLog[]) => void;
  onNewPlan?: () => void;
  onPlanChange?: (plan: WorkoutPlan) => void;
  exclusions?: string[];
};

const VARIETY_RULE = 'כלל גיוון: לפחות 40% מהתרגילים מתחלפים בין תוכנית לתוכנית, כדי שהגוף ימשיך לקבל גירוי חדש.';

export default function WorkoutPlanView({ plan, log, exerciseLogs, units, guest, onToggle, onLogExercise, onNewPlan, onPlanChange, exclusions = [] }: Props) {
  const done = new Set(log.filter((l) => l.planId === plan.id).map((l) => l.key));
  const total = plan.weeks.reduce((n, w) => n + w.days.length, 0);
  const firstOpenWeek = plan.weeks.findIndex((w, wi) => w.days.some((_, di) => !done.has(`${wi}-${di}`)));
  const [weekIndex, setWeekIndex] = useState(Math.max(0, firstOpenWeek));
  const [openDay, setOpenDay] = useState<number | null>(null);

  // Auto-advance: when the user completes the last open day of the week they are
  // viewing, land on the next week that still has open days. Only reacts to a
  // completion (done.size growing), so manually browsing a finished week is not
  // interrupted.
  const prevDoneSize = useRef(done.size);
  useEffect(() => {
    const grew = done.size > prevDoneSize.current;
    prevDoneSize.current = done.size;
    if (!grew) return;
    const currentWeek = plan.weeks[weekIndex];
    if (!currentWeek || !currentWeek.days.every((_, di) => done.has(`${weekIndex}-${di}`))) return;
    const nextOpen = plan.weeks.findIndex((w, wi) => wi > weekIndex && w.days.some((_, di) => !done.has(`${wi}-${di}`)));
    if (nextOpen !== -1) {
      setWeekIndex(nextOpen);
      setOpenDay(null);
    }
  }, [done.size, plan, weekIndex]);
  const [confirmNew, setConfirmNew] = useState(false);
  const [logging, setLogging] = useState<{ exercise: Exercise; sessionKey: string } | null>(null);
  const [technique, setTechnique] = useState<LibraryExercise | null>(null);
  /** Exercise currently playing its demo video inline in its program row (no sheet, no scrolling). */
  const [playing, setPlaying] = useState<string | null>(null);
  // A video started anywhere else in the app (library card, detail sheet)
  // stops the inline one — only one demo plays at a time.
  useStopVideoOnOtherPlay(playing ?? '', () => setPlaying(null));
  const [swapping, setSwapping] = useState<{ dayIndex: number; name: string } | null>(null);
  const swapTarget = swapping ? plan.weeks[weekIndex]?.days[swapping.dayIndex]?.exercises.find((e) => e.name === swapping.name) : undefined;
  const rules = plan.split || plan.rules?.length ? [...(plan.rules ?? []), VARIETY_RULE] : [];
  const environments = (plan.environments ?? []).filter((e) => ENV_LABEL[e]);
  const badge = plan.frequencyLabel ?? (plan.split ? SPLIT_META[plan.split]?.short : undefined);

  const sessionLog = (sessionKey: string, name: string) =>
    exerciseLogs.find((l) => l.planId === plan.id && l.sessionKey === sessionKey && exerciseKey(l.exercise) === exerciseKey(name));
  const historyFor = (name: string, exclude?: ExerciseLog) =>
    exerciseLogs
      .filter((l) => l !== exclude && exerciseKey(l.exercise) === exerciseKey(name))
      .sort((a, b) => b.date.localeCompare(a.date));
  const activeExisting = logging ? sessionLog(logging.sessionKey, logging.exercise.name) : undefined;
  /** Library entry for the exercise being logged — the sheet shows "גוף" as the weight placeholder only for bodyweight exercises. */
  const loggingLib = logging ? findLibraryExercise(logging.exercise.name) : undefined;

  const week = plan.weeks[weekIndex];
  const pct = total ? Math.round((done.size / total) * 100) : 0;

  return (
    <div className="animate-fade-up space-y-6">
      <section className="keep-dark rounded-3xl border border-stone-800 bg-gradient-to-br from-stone-900 to-stone-950 p-5">
        <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-300">{guest ? 'תוכנית האימון של החבר' : 'התוכנית שלך'}</p>
        <h1 className="mt-2 text-2xl font-extrabold text-white">{plan.title}</h1>
        {(badge || environments.length > 0) && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {badge && (
              <span className="num rounded-full bg-emerald-400 px-3 py-1 text-xs font-extrabold text-stone-950">{badge}</span>
            )}
            {environments.map((env) => {
              const Icon = ENV_ICONS[env];
              return (
                <span key={env} className="inline-flex items-center gap-1 rounded-full bg-stone-800 px-2.5 py-1 text-xs font-semibold text-stone-200">
                  <Icon className="h-3 w-3 text-stone-400" />
                  {ENV_LABEL[env]}
                </span>
              );
            })}
          </div>
        )}
        <p className="mt-2 text-sm text-stone-300">{plan.overview}</p>
        {!guest && (
          <div className="mt-5">
            <div className="mb-2 flex justify-between text-xs font-semibold">
              <span className="text-stone-400">
                <span className="num">{done.size}</span> מתוך <span className="num">{total}</span> אימונים
              </span>
              <span className="num text-emerald-300">{pct}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-stone-800">
              <div className="h-full rounded-full bg-emerald-400 transition-all duration-700" style={{ width: `${pct}%` }} />
            </div>
          </div>
        )}
      </section>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {plan.weeks.map((w, wi) => {
          const weekDone = w.days.every((_, di) => done.has(`${wi}-${di}`));
          return (
            <button
              key={wi}
              onClick={() => {
                setWeekIndex(wi);
                setOpenDay(null);
              }}
              className={`flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition-all ${
                wi === weekIndex ? 'bg-white text-stone-950' : 'bg-stone-900 text-stone-400 hover:text-white'
              }`}
            >
              {weekDone && <Check className="h-3.5 w-3.5 text-emerald-500" strokeWidth={3} />}
              שבוע <span className="num">{w.week ?? wi + 1}</span>
            </button>
          );
        })}
      </div>

      {week && (
        <section className="space-y-3">
          <p className="text-sm font-semibold text-stone-300">{week.theme}</p>
          {week.days.map((day, di) => {
            const key = `${weekIndex}-${di}`;
            const isDone = done.has(key);
            const isOpen = openDay === di;
            return (
              <div
                key={key}
                className={`overflow-hidden rounded-2xl border transition-colors ${
                  isDone ? 'border-emerald-400/30 bg-emerald-400/5' : 'border-stone-800 bg-stone-900'
                }`}
              >
                <button onClick={() => setOpenDay(isOpen ? null : di)} className="flex w-full items-center gap-3 p-4 text-start">
                  <span
                    className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-sm font-extrabold ${
                      isDone ? 'bg-emerald-400 text-stone-950' : 'bg-stone-800 text-white'
                    }`}
                  >
                    {isDone ? <Check className="h-5 w-5" strokeWidth={3} /> : <span className="num">{di + 1}</span>}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-extrabold text-white">{day.name}</span>
                    <span className="block text-xs leading-snug text-stone-300 line-clamp-2">
                      {day.focus} · <span className="num">{day.exercises.length}</span> תרגילים
                    </span>
                  </span>
                  <ChevronDown className={`h-5 w-5 text-stone-500 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                </button>
                {isOpen && (
                  <div className="animate-fade-up border-t border-stone-800 px-4 pb-4">
                    <ul className="divide-y divide-stone-800">
                      {day.exercises.map((ex, ei) => {
                        const logged = sessionLog(key, ex.name);
                        const lib = findLibraryExercise(ex.name);
                        const ytLink = lib?.videoUrl ? parseYouTubeUrl(lib.videoUrl) : null;
                        const ytId = ytLink?.kind === 'video' ? ytLink.id : null;
                        const playKey = `${key}:${ex.name}`;
                        const isPlaying = playing === playKey;
                        return (
                          <li key={ei} className="py-3">
                            <div className="flex items-start gap-3">
                              {lib ? (
                                <button
                                  onClick={() => {
                                    if (!ytId) {
                                      setPlaying(null);
                                      setTechnique(lib);
                                      return;
                                    }
                                    if (isPlaying) {
                                      setPlaying(null);
                                      return;
                                    }
                                    // Announce first: every other player stops
                                    // before this one starts, so only one
                                    // demo video plays at a time.
                                    announceVideoPlay(playKey);
                                    setPlaying(playKey);
                                  }}
                                  aria-label={ytId ? `ניגון סרטון: ${lib.he}` : `הסבר טכני: ${lib.he}`}
                                  className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-stone-800 transition-transform active:scale-95"
                                >
                                  <Dumbbell className="absolute inset-0 m-auto h-6 w-6 text-stone-600" />
                                  {ytId && (
                                    <img
                                      src={youtubeThumbnailUrl(ytId)}
                                      alt=""
                                      loading="lazy"
                                      className="absolute inset-0 h-full w-full object-cover"
                                      onError={(e) => {
                                        e.currentTarget.style.display = 'none';
                                      }}
                                    />
                                  )}
                                  {ytId && (
                                    <span className="absolute inset-0 grid place-items-center bg-black/25">
                                      <Play className="h-6 w-6 fill-white text-white" />
                                    </span>
                                  )}
                                </button>
                              ) : (
                                <span className="grid h-16 w-16 shrink-0 place-items-center rounded-xl bg-stone-800">
                                  <Dumbbell className="h-6 w-6 text-stone-600" />
                                </span>
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="flex items-baseline justify-between gap-3">
                              <span className="font-semibold text-white">
                                {ex.role && (
                                  <span
                                    className={`me-2 inline-block translate-y-[-1px] rounded-md px-1.5 py-0.5 text-[10px] font-extrabold ${
                                      ex.role === 'main' ? 'bg-emerald-400/15 text-emerald-300' : 'bg-stone-800 text-stone-400'
                                    }`}
                                  >
                                    {ex.role === 'main' ? 'ראשי' : 'עזר'}
                                  </span>
                                )}
                                {ex.name}
                                {lib && (
                                  <button
                                    onClick={() => {
                                      // The detail sheet covers the screen:
                                      // stop the inline video behind it.
                                      setPlaying(null);
                                      setTechnique(lib);
                                    }}
                                    aria-label={`הסבר טכני: ${lib.he}`}
                                    className="ms-2 inline-flex translate-y-0.5 items-center gap-1 rounded-full bg-sky-400/10 px-2 py-0.5 text-[11px] font-semibold text-sky-300 transition-colors hover:bg-sky-400/20"
                                  >
                                    <BookOpen className="h-3 w-3" /> טכניקה
                                  </button>
                                )}
                              </span>
                              <span className="num shrink-0 text-sm font-extrabold text-emerald-300">
                                {ex.sets} × {ex.reps}
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs text-stone-400">
                              {lib ? `${lib.target} · ` : ''}מנוחה <span className="[unicode-bidi:isolate]">{ex.rest}</span>
                              {ex.note ? ` · ${ex.note}` : ''}
                            </p>
                            {isPlaying && ytId && (
                              <div className="mt-2 overflow-hidden rounded-xl">
                                <iframe
                                  src={youtubeEmbedUrl(ytId)}
                                  title={`הדגמת וידאו: ${ex.name}`}
                                  className="aspect-video w-full bg-black"
                                  loading="lazy"
                                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                  allowFullScreen
                                />
                              </div>
                            )}
                            {ex.originalName && (
                              <p className="mt-0.5 text-[11px] text-sky-300/80">הוחלף במקום: {ex.originalName}</p>
                            )}
                            {!guest && (
                              <div className="mt-2 flex gap-2">
                                <button
                                  onClick={() => {
                                    setPlaying(null);
                                    setLogging({ exercise: ex, sessionKey: key });
                                  }}
                                  className={`flex min-w-0 flex-1 items-center gap-2 rounded-xl px-3 py-2 text-start text-xs font-semibold transition-all active:scale-[0.99] ${
                                    logged
                                      ? 'bg-emerald-400/10 text-emerald-200 hover:bg-emerald-400/15'
                                      : 'border border-dashed border-stone-700 text-stone-400 hover:border-emerald-400/50 hover:text-white'
                                  }`}
                                >
                                  {logged ? <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={3} /> : <NotebookPen className="h-3.5 w-3.5 shrink-0" />}
                                  <span className="truncate">{logged ? <span className="num">{formatSets(logged.sets, units)}</span> : 'תיעוד משקל וחזרות'}</span>
                                </button>
                                <button
                                  onClick={() => {
                                    setPlaying(null);
                                    setSwapping({ dayIndex: di, name: ex.name });
                                  }}
                                  aria-label={`החלפת ${ex.name}`}
                                  className="flex shrink-0 items-center gap-1.5 rounded-xl border border-stone-800 px-3 py-2 text-xs font-semibold text-stone-300 transition-all hover:border-sky-400/50 hover:text-sky-200 active:scale-95"
                                >
                                  <ArrowLeftRight className="h-3.5 w-3.5" /> החלפה
                                </button>
                              </div>
                            )}
                            {!guest && (
                              <QuickLogRow
                                key={ex.name}
                                exercise={ex}
                                units={units}
                                lib={lib}
                                existing={logged}
                                history={historyFor(ex.name, logged)}
                                onAdd={(sets) => onLogExercise?.(ex.name, key, sets)}
                              />
                            )}
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                    {!guest && (
                      <button
                        onClick={() => onToggle?.(key)}
                        className={`mt-2 w-full rounded-xl py-3 text-sm font-extrabold transition-all active:scale-[0.98] ${
                          isDone ? 'bg-stone-800 text-stone-300 hover:bg-stone-700' : 'bg-emerald-400 text-stone-950 hover:bg-emerald-300'
                        }`}
                      >
                        {isDone ? 'ביטול סימון ההשלמה' : 'סימון האימון כהושלם'}
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </section>
      )}

      {plan.progression.length > 0 && (
        <section className="rounded-2xl border border-stone-800 bg-stone-900 p-4">
          <p className="flex items-center gap-2 font-extrabold text-white">
            <TrendingUp className="h-4 w-4 text-amber-400" /> איך להתקדם
          </p>
          <ul className="mt-3 space-y-2">
            {plan.progression.map((p, i) => (
              <li key={i} className="flex gap-3 text-sm text-stone-300">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                {p}
              </li>
            ))}
          </ul>
        </section>
      )}

      {rules.length > 0 && (
        <section className="rounded-2xl border border-stone-800 bg-stone-900 p-4">
          <p className="flex items-center gap-2 font-extrabold text-white">
            <ShieldCheck className="h-4 w-4 text-sky-400" /> התאמות וכללים
          </p>
          <ul className="mt-3 space-y-2">
            {rules.map((r, i) => (
              <li key={i} className="flex gap-3 text-sm text-stone-300">
                {r === VARIETY_RULE ? (
                  <Shuffle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300" />
                ) : (
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400" />
                )}
                {r}
              </li>
            ))}
          </ul>
        </section>
      )}

      <Sheet open={!!swapping && !!swapTarget} onClose={() => setSwapping(null)} title="החלפת תרגיל">
        {swapping && swapTarget && (
          <SwapExerciseSheet
            key={`${swapping.dayIndex}|${swapTarget.name}`}
            exercise={swapTarget}
            environments={plan.environments}
            exclusions={exclusions}
            onPick={(name) => {
              onPlanChange?.(swapExercise(plan, swapping.dayIndex, swapTarget.name, name));
              setSwapping(null);
            }}
            onRevert={() => {
              onPlanChange?.(revertExercise(plan, swapping.dayIndex, swapTarget.name));
              setSwapping(null);
            }}
          />
        )}
      </Sheet>

      <Sheet open={!!logging} onClose={() => setLogging(null)} title="תיעוד סטים">
        {logging && (
          <ExerciseLogger
            key={`${logging.sessionKey}|${logging.exercise.name}`}
            exercise={logging.exercise}
            units={units}
            lib={loggingLib}
            existing={activeExisting}
            history={historyFor(logging.exercise.name, activeExisting)}
            onSave={(sets) => onLogExercise?.(logging.exercise.name, logging.sessionKey, sets)}
            onClose={() => setLogging(null)}
          />
        )}
      </Sheet>

      <Sheet open={!!technique} onClose={() => setTechnique(null)} title="הסבר טכני">
        {technique && <ExerciseCard key={technique.id} exercise={technique} defaultOpen />}
      </Sheet>

      {!guest && (
        <>
          {confirmNew ? (
            <div className="space-y-3 rounded-2xl border border-stone-800 p-4">
              <p className="text-sm text-stone-300">להחליף את התוכנית? אימונים שהשלמת ימשיכו להיספר בהתקדמות שלך.</p>
              <div className="grid grid-cols-2 gap-3">
                <button onClick={() => setConfirmNew(false)} className="rounded-xl border border-stone-700 py-3 text-sm font-semibold text-stone-200">
                  ביטול
                </button>
                <button onClick={() => onNewPlan?.()} className="rounded-xl bg-white py-3 text-sm font-extrabold text-stone-950">
                  תוכנית חדשה
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setConfirmNew(true)}
              className="flex w-full items-center justify-center gap-2 py-2 text-sm font-semibold text-stone-500 transition-colors hover:text-white"
            >
              <RefreshCw className="h-4 w-4" /> בניית תוכנית חדשה
            </button>
          )}
        </>
      )}
    </div>
  );
}
