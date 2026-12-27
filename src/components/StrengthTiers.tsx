import { useState } from 'react';
import { ArrowLeftRight, Check, ChevronDown, Info, Lock } from 'lucide-react';
import Sheet from '@/components/Sheet';
import { getLift, SLOTS, type KeyLift, type SlotId } from '@/data/keyLifts';
import { formatLoad } from '@/lib/strength';
import { bronzeReps, evaluateLift, TIERS, WORKING_RULE, type SlotResult } from '@/lib/tiers';
import type { ExerciseLog, Sex, Units } from '@/types';

type Props = {
  logs: ExerciseLog[];
  bodyKg: number;
  sex?: Sex;
  units: Units;
  slots: Record<SlotId, string>;
  onChangeSlot: (slot: SlotId, liftId: string) => void;
};

export default function StrengthTiers({ logs, bodyKg, sex, units, slots, onChangeSlot }: Props) {
  const [picking, setPicking] = useState<SlotId | null>(null);
  const pickingSlot = SLOTS.find((s) => s.id === picking);

  return (
    <section className="space-y-3">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-white">דרגת כוח</h2>
          <p className="text-xs text-stone-500">
            ביחס למשקל הגוף (<span className="num">{formatLoad(bodyKg, units)}</span>)
          </p>
        </div>
        <details className="group relative">
          <summary className="flex cursor-pointer list-none items-center gap-1 rounded-full bg-stone-900 px-3 py-1.5 text-xs font-semibold text-stone-400 ring-1 ring-stone-800 transition-colors hover:text-white [&::-webkit-details-marker]:hidden">
            <Info className="h-3.5 w-3.5" />
            איך מחושב?
          </summary>
          <div className="absolute end-0 top-full z-20 mt-2 w-72 rounded-2xl border border-stone-700 bg-stone-900 p-4 text-xs leading-relaxed text-stone-300 shadow-2xl">
            <p>{WORKING_RULE}</p>
            <p className="mt-2 text-stone-400">היחס = משקל עבודה ÷ משקל גוף (מהשקילה האחרונה). הספים מותאמים לכל תרגיל{sex === 'female' ? ' ולנשים' : ''}.</p>
          </div>
        </details>
      </div>

      {SLOTS.map((slot, i) => {
        const lift = getLift(slots[slot.id]) ?? getLift(slot.defaultLift)!;
        return (
          <SlotCard
            key={slot.id}
            label={slot.label}
            hint={slot.hint}
            lift={lift}
            result={evaluateLift(lift, logs, bodyKg, sex)}
            units={units}
            sex={sex}
            delay={i * 60}
            onPick={() => setPicking(slot.id)}
          />
        );
      })}

      <Sheet open={!!pickingSlot} onClose={() => setPicking(null)} title={pickingSlot ? `תרגיל מפתח: ${pickingSlot.label}` : ''}>
        {pickingSlot && (
          <div className="space-y-2">
            <p className="mb-3 text-sm text-stone-400">בחרו את התרגיל שמייצג הכי טוב את הכוח שלכם ב{pickingSlot.hint}.</p>
            {pickingSlot.lifts.map((id) => {
              const l = getLift(id)!;
              const active = (slots[pickingSlot.id] ?? pickingSlot.defaultLift) === id;
              const r = evaluateLift(l, logs, bodyKg, sex);
              return (
                <button
                  key={id}
                  onClick={() => {
                    onChangeSlot(pickingSlot.id, id);
                    setPicking(null);
                  }}
                  className={`flex w-full items-center gap-3 rounded-2xl border p-4 text-start transition-all ${
                    active ? 'border-emerald-400/60 bg-emerald-400/10' : 'border-stone-800 bg-stone-900 hover:border-stone-700'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-white">{l.he}</p>
                    <p className="text-xs text-stone-500">
                      {l.en}
                      {id === pickingSlot.defaultLift && ' · ברירת מחדל'}
                      {r.sessions.length > 0 && (
                        <>
                          {' · '}
                          <span className="num">{r.sessions.length}</span> אימונים
                        </>
                      )}
                    </p>
                  </div>
                  {r.tier >= 0 && <TierBadge tier={r.tier} size="sm" />}
                  {active && <Check className="h-5 w-5 shrink-0 text-emerald-300" />}
                </button>
              );
            })}
          </div>
        )}
      </Sheet>
    </section>
  );
}

export function TierBadge({ tier, size = 'md' }: { tier: number; size?: 'sm' | 'md' | 'lg' }) {
  if (tier < 0) {
    return (
      <span className={`inline-flex items-center gap-1 rounded-xl bg-stone-800/80 font-extrabold text-stone-500 ring-1 ring-stone-700 ${size === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-3 py-1.5 text-xs'}`}>
        <Lock className="h-3 w-3" />
        ללא דירוג
      </span>
    );
  }
  const t = TIERS[tier];
  const pad = size === 'sm' ? 'px-2 py-0.5 text-[10px]' : size === 'lg' ? 'px-4 py-2 text-base' : 'px-3 py-1.5 text-xs';
  return (
    <span className={`num inline-flex items-center rounded-xl font-extrabold uppercase tracking-wider ring-1 ${t.bg} ${t.text} ${t.ring} ${t.glow ?? ''} ${pad}`}>
      {t.name}
    </span>
  );
}

function SlotCard({
  label,
  hint,
  lift,
  result,
  units,
  sex,
  delay,
  onPick,
}: {
  label: string;
  hint: string;
  lift: KeyLift;
  result: SlotResult;
  units: Units;
  sex?: Sex;
  delay: number;
  onPick: () => void;
}) {
  const [ladder, setLadder] = useState(false);
  const bw = lift.kind === 'bodyweight';
  const empty = result.sessions.length === 0;
  const tier = TIERS[result.tier];
  const next = TIERS[result.tier + 1];
  const reps = bronzeReps(lift, sex);

  const targetLabel = (i: number) => {
    if (bw && i === 0) return `${reps} חזרות`;
    return bw ? `+${formatLoad(result.targets[i], units)}` : formatLoad(result.targets[i], units);
  };

  return (
    <article
      className={`animate-fade-up overflow-hidden rounded-3xl border bg-stone-900 transition-colors ${tier?.id === 'apex' ? 'border-emerald-400/40' : 'border-stone-800 hover:border-stone-700'}`}
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-stone-500">
              {label} · {hint}
            </p>
            <p className="mt-0.5 truncate font-extrabold text-white">{lift.he}</p>
          </div>
          <button
            onClick={onPick}
            className="flex shrink-0 items-center gap-1.5 rounded-full bg-stone-800 px-3 py-1.5 text-xs font-semibold text-stone-300 transition-colors hover:bg-stone-700 hover:text-white"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            החלפה
          </button>
        </div>

        {empty ? (
          <div className="mt-4 rounded-2xl border border-dashed border-stone-700 p-4">
            <p className="text-sm text-stone-300">עדיין אין תיעוד לתרגיל הזה.</p>
            <p className="mt-1 text-xs leading-relaxed text-stone-500">
              תעדו משקל וחזרות של {lift.he} ביומן האימון בלשונית אימונים, והדרגה תחושב כאן אוטומטית.
            </p>
            <p className="mt-3 text-xs font-semibold text-orange-300">
              ל-<span className="num">Bronze</span> צריך:{' '}
              {bw ? (
                <>
                  <span className="num">{reps}</span> חזרות נקיות במשקל גוף
                </>
              ) : (
                <>
                  <span className="num">{formatLoad(result.targets[0], units)}</span> × <span className="num">3</span>
                  {lift.kind === 'dumbbell' && ' (משקולת אחת)'}
                </>
              )}
            </p>
          </div>
        ) : (
          <>
            <div className="mt-4 flex items-center gap-4">
              <div className="flex flex-col items-center gap-1">
                <TierBadge tier={result.tier} size="lg" />
                <span className="text-[10px] text-stone-500">{tier ? tier.he : 'בדרך לברונזה'}</span>
              </div>
              <div className="min-w-0 flex-1 text-end">
                <p className="num text-3xl font-extrabold text-white">
                  {bw && result.ratio > 0 ? '+' : ''}
                  {result.ratio.toFixed(2)}×
                </p>
                <p className="text-[11px] text-stone-500">
                  {bw ? 'תוספת' : 'משקל עבודה'}:{' '}
                  <span className="num text-stone-300">
                    {result.workingKg > 0 ? `${formatLoad(result.workingKg, units)} × ${result.workingReps}` : `${result.bestReps} חזרות`}
                  </span>
                </p>
              </div>
            </div>

            <div className="mt-4">
              <div className="mb-1.5 flex justify-between text-[11px] font-semibold">
                <span className={tier?.text ?? 'text-stone-500'}>{tier?.name ?? 'ללא דירוג'}</span>
                <span className={next?.text ?? 'text-emerald-300'}>{next?.name ?? 'הדרגה הגבוהה ביותר'}</span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-stone-800">
                <div
                  className={`h-full rounded-full transition-all duration-700 ${(next ?? tier).bar}`}
                  style={{ width: `${Math.max(4, result.progress * 100)}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-stone-400">
                {result.missingReps !== null ? (
                  <>
                    חסרות <span className="num font-bold text-white">{result.missingReps}</span> חזרות ל-<span className="num">{next.name}</span>
                  </>
                ) : result.missingKg !== null && next ? (
                  <>
                    חסרים <span className="num font-bold text-white">{formatLoad(result.missingKg, units)}</span> ל-<span className="num">{next.name}</span>
                    {bw && result.workingKg === 0 && ' (תוספת משקל)'}
                  </>
                ) : (
                  'הגעתם לרמת העלית. שמרו על זה.'
                )}
              </p>
            </div>
          </>
        )}
      </div>

      <button
        onClick={() => setLadder((v) => !v)}
        aria-expanded={ladder || empty}
        className="flex w-full items-center justify-between border-t border-stone-800 px-5 py-3 text-xs font-semibold text-stone-400 transition-colors hover:bg-stone-800/40 hover:text-white"
      >
        סולם הדרגות
        <ChevronDown className={`h-4 w-4 transition-transform ${ladder || empty ? 'rotate-180' : ''}`} />
      </button>
      {(ladder || empty) && (
        <ol className="grid grid-cols-5 gap-1.5 px-4 pb-4">
          {TIERS.map((t, i) => {
            const reached = i <= result.tier;
            return (
              <li
                key={t.id}
                className={`rounded-xl p-2 text-center ring-1 transition-all ${reached ? `${t.bg} ${t.ring} ${t.glow ?? ''}` : 'bg-stone-950 ring-stone-800'}`}
              >
                <p className={`num text-[10px] font-extrabold uppercase ${reached ? t.text : 'text-stone-500'}`}>{t.name}</p>
                <p className={`num mt-1 text-[10px] leading-tight ${reached ? 'text-white' : 'text-stone-400'}`}>{targetLabel(i)}</p>
              </li>
            );
          })}
        </ol>
      )}
    </article>
  );
}
