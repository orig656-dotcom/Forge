import { useEffect, useState } from 'react';
import { ChevronDown, Flame, Info, UserRound } from 'lucide-react';
import { GOAL_LABELS } from '@/lib/activity';
import { MEALS_PER_DAY, type Targets } from '@/lib/nutrition';

type Props = { targets: Targets; compact: boolean };

const MACROS = [
  { key: 'protein', label: 'חלבון', bar: 'bg-emerald-400', text: 'text-emerald-300', dot: 'bg-emerald-400' },
  { key: 'carbs', label: 'פחמימות', bar: 'bg-amber-400', text: 'text-amber-300', dot: 'bg-amber-400' },
  { key: 'fat', label: 'שומן', bar: 'bg-sky-400', text: 'text-sky-300', dot: 'bg-sky-400' },
] as const;

const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}`;

function useMounted() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);
  return mounted;
}

function MacroBar({ targets }: { targets: Targets }) {
  const mounted = useMounted();
  return (
    <div className="flex h-3 w-full gap-1 overflow-hidden rounded-full bg-stone-800" dir="ltr">
      {MACROS.map((m) => (
        <div
          key={m.key}
          className={`${m.bar} h-full rounded-full transition-[width] duration-1000 ease-out`}
          style={{ width: mounted ? `${targets[m.key].pct}%` : '0%' }}
        />
      ))}
    </div>
  );
}

export default function NutritionTargets({ targets: t, compact }: Props) {
  const [open, setOpen] = useState(!compact);
  const [showMath, setShowMath] = useState(false);

  useEffect(() => setOpen(!compact), [compact]);

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="flex w-full animate-fade-up items-center gap-3 rounded-3xl border border-stone-800 bg-stone-900 p-4 text-start transition-colors hover:border-emerald-400/40"
      >
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-emerald-400/15 text-emerald-300">
          <Flame className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-stone-500">היעד היומי שלכם</p>
          <p className="truncate font-extrabold text-white">
            <span className="num">{t.kcal.toLocaleString('en-US')}</span> קק"ל
            <span className="ms-2 text-xs font-semibold text-stone-400">
              {MACROS.map((m) => (
                <span key={m.key} className={`me-2 ${m.text}`}>
                  {m.label[0]} <span className="num">{t[m.key].grams}</span>
                </span>
              ))}
            </span>
          </p>
        </div>
        <ChevronDown className="h-5 w-5 shrink-0 text-stone-500" />
      </button>
    );
  }

  return (
    <section className="animate-fade-up overflow-hidden rounded-3xl border border-stone-800 bg-stone-900">
      <div className="relative p-5">
        <div className="pointer-events-none absolute -top-16 end-[-4rem] h-48 w-48 rounded-full bg-emerald-400/10 blur-3xl" />
        <div className="relative flex items-start justify-between gap-3">
          <div>
            <p className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/10 px-2.5 py-1 text-xs font-bold text-emerald-300">
              <Flame className="h-3.5 w-3.5" /> יעד יומי · {GOAL_LABELS[t.goal]}
            </p>
            <p className="mt-3 flex items-baseline gap-2">
              <span className="num text-5xl font-extrabold tracking-tight text-white">{t.kcal.toLocaleString('en-US')}</span>
              <span className="text-lg font-bold text-stone-400">קק"ל</span>
            </p>
            {!t.sexKnown && <p className="mt-1 text-xs font-semibold text-amber-300">הערכה ממוצעת</p>}
          </div>
          {compact && (
            <button
              onClick={() => setOpen(false)}
              aria-label="כיווץ"
              className="grid h-9 w-9 place-items-center rounded-xl text-stone-500 transition-colors hover:bg-stone-800 hover:text-white"
            >
              <ChevronDown className="h-5 w-5 rotate-180" />
            </button>
          )}
        </div>

        {!t.sexKnown && (
          <div className="relative mt-4 flex gap-3 rounded-2xl border border-amber-400/20 bg-amber-400/10 p-3 text-sm text-amber-100">
            <UserRound className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <p>
              כדי לדייק את החישוב, הוסיפו בפרופיל את המין הביולוגי (דרך כפתור הפרופיל בראש המסך). בינתיים מוצגת הערכה לפי ממוצע של שתי הנוסחאות.
            </p>
          </div>
        )}

        <div className="relative mt-5 grid grid-cols-3 gap-2">
          {MACROS.map((m) => (
            <div key={m.key} className="rounded-2xl border border-stone-800 bg-stone-950/60 p-3 transition-colors hover:border-stone-700">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-stone-400">
                <span className={`h-2 w-2 rounded-full ${m.dot}`} /> {m.label}
              </p>
              <p className="mt-1 text-2xl font-extrabold text-white">
                <span className="num">{t[m.key].grams}</span>
                <span className="ms-0.5 text-sm font-bold text-stone-500">ג׳</span>
              </p>
              <p className="text-xs text-stone-500">
                <span className="num">{t[m.key].kcal}</span> קק"ל · <span className="num">{t[m.key].pct}%</span>
              </p>
            </div>
          ))}
        </div>

        <div className="relative mt-4">
          <MacroBar targets={t} />
        </div>

        <div className="relative mt-4 rounded-2xl bg-stone-950/60 p-4">
          <p className="text-sm font-bold text-white">
            חלוקה ל-<span className="num">{MEALS_PER_DAY}</span> ארוחות
          </p>
          <p className="mt-1 text-sm text-stone-400">
            בכל ארוחה כ-<span className="num font-bold text-emerald-300">{t.proteinPerMeal}</span> ג׳ חלבון, כ-
            <span className="num font-bold text-amber-300">{Math.round(t.carbs.grams / MEALS_PER_DAY)}</span> ג׳ פחמימות ו-
            <span className="num font-bold text-sky-300">{Math.round(t.fat.grams / MEALS_PER_DAY)}</span> ג׳ שומן. את רוב הפחמימות כדאי לשים
            בארוחות שלפני ואחרי האימון.
          </p>
        </div>
      </div>

      <button
        onClick={() => setShowMath((v) => !v)}
        aria-expanded={showMath}
        className="flex w-full items-center justify-between border-t border-stone-800 px-5 py-3 text-xs font-bold text-stone-400 transition-colors hover:bg-stone-800/40 hover:text-white"
      >
        <span className="inline-flex items-center gap-1.5">
          <Info className="h-3.5 w-3.5" /> איך חישבנו
        </span>
        <ChevronDown className={`h-4 w-4 transition-transform ${showMath ? 'rotate-180' : ''}`} />
      </button>
      {showMath && (
        <dl className="animate-fade-up space-y-2 px-5 pb-5 text-sm">
          {[
            ['חילוף חומרים במנוחה (Mifflin-St Jeor)', `${t.bmr}`],
            [
              `פעילות: ${t.activity.daysPerWeek.toFixed(1)} ימים פעילים בשבוע${t.activity.bump ? ', כולל ריצה/לחימה' : ''}`,
              `×${t.activity.factor.toFixed(2)}`,
            ],
            ['הוצאה יומית משוערת', `${t.tdee}`],
            [t.goal === 'muscle_gain' ? 'עודף לבניית שריר' : 'גירעון לירידה במשקל', signed(t.goalDelta)],
            ...(t.offset ? [['התאמה ידנית שהחלתם', signed(t.offset)]] : []),
            ['רצפה בטוחה', `${t.floor}`],
          ].map(([label, value]) => (
            <div key={label} className="flex items-center justify-between gap-3 border-b border-stone-800/70 pb-2 last:border-0">
              <dt className="text-stone-400">{label}</dt>
              <dd className="num font-bold text-stone-100">{value}</dd>
            </div>
          ))}
          <p className="pt-1 text-xs text-stone-500">
            חלבון: <span className="num">{t.proteinPerKg}</span> ג׳ לק"ג משקל גוף. שומן: כ-<span className="num">0.8</span> ג׳ לק"ג (לפחות{' '}
            <span className="num">20%</span> מהקלוריות). פחמימות: היתרה. היעד מתעדכן אוטומטית לפי המשקל והפעילות שתיעדתם.
          </p>
        </dl>
      )}
    </section>
  );
}
