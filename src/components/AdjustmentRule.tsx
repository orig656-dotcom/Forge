import { useEffect, useState } from 'react';
import { Check, ChevronDown, RotateCcw, TrendingDown, TrendingUp, Activity } from 'lucide-react';
import { clampOffset, RATE_TARGETS, STATUS_LABEL, STEP_KCAL, type PrDrop, type RateStatus, type Recommendation, type Targets, type WeightTrend } from '@/lib/nutrition';
import { toDisplay, unitLabel } from '@/lib/strength';
import type { Units } from '@/types';

type Props = {
  targets: Targets;
  trend: WeightTrend;
  pr: PrDrop;
  rec: Recommendation;
  units: Units;
  appliedAt: string | null;
  compact: boolean;
  onApply: () => void;
  onReset: () => void;
};

const BADGE: Record<RateStatus, string> = {
  on_track: 'bg-emerald-400/15 text-emerald-300 ring-emerald-400/30',
  fast: 'bg-rose-400/15 text-rose-300 ring-rose-400/30',
  slow: 'bg-amber-400/15 text-amber-300 ring-amber-400/30',
  early: 'bg-sky-400/15 text-sky-300 ring-sky-400/30',
  insufficient: 'bg-stone-800 text-stone-400 ring-stone-700',
};

const TONE: Record<Recommendation['tone'], string> = {
  ok: 'border-emerald-400/20 bg-emerald-400/5',
  warn: 'border-amber-400/20 bg-amber-400/5',
  info: 'border-sky-400/20 bg-sky-400/5',
};

const RULES = {
  muscle_gain: [
    ['מהיר מדי (מעל 0.5% בשבוע)', `−${STEP_KCAL} קק"ל מפחמימות ושומן`],
    ['איטי מדי (מתחת ל-0.25%, שבועיים+)', `+${STEP_KCAL} קק"ל מפחמימות`],
    ['ירידה בכוח ב-2 תרגילים או יותר', 'לבדוק שינה והתאוששות, להוסיף פחמימות לפני האימון'],
  ],
  weight_loss: [
    ['מהיר מדי (מעל 1% בשבוע)', `+${STEP_KCAL} קק"ל, בעיקר פחמימות`],
    ['איטי מדי (מתחת ל-0.5%, שבועיים+)', `−${STEP_KCAL} קק"ל, בלי לרדת מהרצפה הבטוחה`],
    ['ירידה בכוח ב-2 תרגילים או יותר', '+100-150 קק"ל פחמימות סביב האימון, או הפסקת דיאטה קצרה'],
  ],
} as const;

const DAY = 86_400_000;

function RateGauge({ trend, goal }: { trend: WeightTrend; goal: Targets['goal'] }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);
  if (trend.ratePct === null) return null;
  const { min, max } = RATE_TARGETS[goal];
  const progress = goal === 'muscle_gain' ? trend.ratePct : -trend.ratePct;
  const scale = max * 2;
  const pos = Math.min(100, Math.max(0, (progress / scale) * 100));
  const color = trend.status === 'on_track' ? 'bg-emerald-400' : trend.status === 'fast' ? 'bg-rose-400' : 'bg-amber-400';
  return (
    <div className="mt-4" dir="ltr">
      <div className="relative h-2 rounded-full bg-stone-800">
        <div
          className="absolute inset-y-0 rounded-full bg-emerald-400/25"
          style={{ left: `${(min / scale) * 100}%`, width: `${((max - min) / scale) * 100}%` }}
        />
        <div
          className={`absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-stone-900 ${color} shadow-lg transition-[left] duration-1000 ease-out`}
          style={{ left: mounted ? `${pos}%` : '0%' }}
        />
      </div>
      <div className="num mt-1.5 flex justify-between text-[10px] font-semibold text-stone-500">
        <span>0%</span>
        <span>
          {min}-{max}%
        </span>
        <span>{scale}%</span>
      </div>
    </div>
  );
}

export default function AdjustmentRule({ targets, trend, pr, rec, units, appliedAt, compact, onApply, onReset }: Props) {
  const [open, setOpen] = useState(!compact);
  const [showRules, setShowRules] = useState(false);
  useEffect(() => setOpen(!compact), [compact]);

  const daysSinceApply = appliedAt ? Math.floor((Date.now() - new Date(appliedAt).getTime()) / DAY) : null;
  const recentlyApplied = daysSinceApply !== null && daysSinceApply < 7;
  const canApply = rec.deltaKcal !== 0 && !recentlyApplied && clampOffset(targets.offset + rec.deltaKcal) !== targets.offset;
  const gaining = (trend.ratePct ?? 0) >= 0;
  const TrendIcon = trend.ratePct === null ? Activity : gaining ? TrendingUp : TrendingDown;

  const header = (
    <div className="flex items-center gap-3">
      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-stone-800 text-stone-200">
        <TrendIcon className="h-5 w-5" />
      </div>
      <div className="min-w-0 flex-1 text-start">
        <p className="text-xs font-semibold text-stone-500">כלל העדכון האוטומטי</p>
        <p className="flex flex-wrap items-center gap-2 font-extrabold text-white">
          {trend.ratePct === null ? (
            'קצב שינוי המשקל'
          ) : (
            <span className="text-lg">
              <span className="num">
                {trend.ratePct > 0 ? '+' : ''}
                {trend.ratePct.toFixed(2)}%
              </span>{' '}
              <span className="text-sm font-semibold text-stone-400">בשבוע</span>
            </span>
          )}
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ring-1 ${BADGE[trend.status]}`}>{STATUS_LABEL[trend.status]}</span>
        </p>
      </div>
    </div>
  );

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="flex w-full animate-fade-up items-center gap-3 rounded-3xl border border-stone-800 bg-stone-900 p-4 transition-colors hover:border-stone-700"
      >
        <div className="flex-1">{header}</div>
        <ChevronDown className="h-5 w-5 shrink-0 text-stone-500" />
      </button>
    );
  }

  return (
    <section className="animate-fade-up overflow-hidden rounded-3xl border border-stone-800 bg-stone-900">
      <div className="p-5">
        <div className="flex items-start gap-2">
          <div className="flex-1">{header}</div>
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

        <RateGauge trend={trend} goal={targets.goal} />
        {trend.kgPerWeek !== null && (
          <p className="mt-2 text-xs text-stone-500">
            לפי ממוצעים שבועיים של <span className="num">{trend.qualifiedWeeks}</span> שבועות אחרונים:{' '}
            <span className="num font-semibold text-stone-300">
              {trend.kgPerWeek > 0 ? '+' : ''}
              {toDisplay(trend.kgPerWeek, units).toFixed(2)}
            </span>{' '}
            {unitLabel(units)} בשבוע. יעד: <span className="num">{RATE_TARGETS[targets.goal].min}-{RATE_TARGETS[targets.goal].max}%</span> בשבוע.
          </p>
        )}

        <div className={`mt-4 rounded-2xl border p-4 ${TONE[rec.tone]}`}>
          <p className="font-extrabold text-white">{rec.title}</p>
          <p className="mt-1 text-sm leading-relaxed text-stone-300">{rec.detail}</p>
          {rec.extra && <p className="mt-2 text-sm leading-relaxed text-amber-200">{rec.extra}</p>}
          {pr.dropped.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {pr.dropped.slice(0, 4).map((d) => (
                <li key={d.name} className="rounded-full bg-stone-950/60 px-2.5 py-1 text-xs font-semibold text-stone-300">
                  {d.name} <span className="num text-rose-300">−{d.pct}%</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {recentlyApplied && (
          <p className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
            <Check className="h-3.5 w-3.5" />
            {daysSinceApply === 0 ? 'עדכנתם את היעד היום.' : `עדכנתם את היעד לפני ${daysSinceApply} ימים.`} תנו לזה שבוע-שבועיים לפני שינוי נוסף.
          </p>
        )}

        <div className="mt-4 flex gap-2">
          {canApply && (
            <button onClick={onApply} className="btn-primary flex-1 py-3 text-sm">
              החלת השינוי
              <span className="num">
                ({rec.deltaKcal > 0 ? '+' : '−'}
                {Math.abs(rec.deltaKcal)})
              </span>
            </button>
          )}
          {targets.offset !== 0 && (
            <button
              onClick={onReset}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl border border-stone-800 px-4 py-3 text-sm font-bold text-stone-300 transition-colors hover:border-stone-700 hover:bg-stone-800 hover:text-white"
            >
              <RotateCcw className="h-4 w-4" /> איפוס התאמה (
              <span className="num">
                {targets.offset > 0 ? '+' : '−'}
                {Math.abs(targets.offset)}
              </span>
              )
            </button>
          )}
        </div>
      </div>

      <button
        onClick={() => setShowRules((v) => !v)}
        aria-expanded={showRules}
        className="flex w-full items-center justify-between border-t border-stone-800 px-5 py-3 text-xs font-bold text-stone-400 transition-colors hover:bg-stone-800/40 hover:text-white"
      >
        הכלל המלא
        <ChevronDown className={`h-4 w-4 transition-transform ${showRules ? 'rotate-180' : ''}`} />
      </button>
      {showRules && (
        <div className="animate-fade-up space-y-2 px-5 pb-5">
          {RULES[targets.goal].map(([when, then]) => (
            <div key={when} className="grid grid-cols-2 gap-3 rounded-2xl bg-stone-950/60 p-3 text-sm">
              <p className="font-semibold text-stone-300">{when}</p>
              <p className="text-stone-400">{then}</p>
            </div>
          ))}
          <p className="pt-1 text-xs leading-relaxed text-stone-500">
            הקצב מחושב מממוצע המשקל השבועי (לפחות <span className="num">2</span> שקילות בשבוע) ב-<span className="num">2-3</span> השבועות
            האחרונים. ירידה בכוח נמדדת לפי הערכת מקסימום חזרה אחת בתרגילים שתיעדתם בשבועיים האחרונים, לעומת השיא הקודם באותו תרגיל (ירידה של
            יותר מ-<span className="num">5%</span>). כל שינוי מוגבל ל-<span className="num">±600</span> קק"ל בסך הכול.
          </p>
        </div>
      )}
    </section>
  );
}
