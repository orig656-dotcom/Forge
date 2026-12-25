import { useState } from 'react';
import { Plus, Scale, Trash2 } from 'lucide-react';
import { LineChart } from '@/components/Charts';
import { Delta, MetricCard } from '@/components/metrics/shared';
import { sortWeights, weeklyAverages } from '@/lib/activity';
import { formatDate, formatWeight } from '@/lib/format';
import { fromDisplay, toDisplay, unitLabel } from '@/lib/strength';
import type { Units, WeightEntry } from '@/types';

type Props = { weights: WeightEntry[]; units: Units; onAdd: (kg: number) => void; onDelete: (date: string) => void };

export default function BodyWeightCard({ weights, units, onAdd, onDelete }: Props) {
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [view, setView] = useState<'weekly' | 'daily'>('weekly');

  const sorted = sortWeights(weights);
  const weeks = weeklyAverages(weights);
  const lastWeek = weeks[weeks.length - 1];
  const prevWeek = weeks[weeks.length - 2];
  const u = unitLabel(units);
  const fmt = (v: number) => `${v.toFixed(1)} ${u}`;
  const history = [...sorted].reverse();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const kg = fromDisplay(Number(input), units);
    if (!input || !Number.isFinite(kg) || kg < 35 || kg > 250) {
      setError(`יש להזין משקל בין ${units === 'metric' ? '35 ל-250 ק"ג' : '77 ל-551 lb'}.`);
      return;
    }
    onAdd(Math.round(kg * 10) / 10);
    setInput('');
    setError('');
  };

  return (
    <MetricCard
      icon={Scale}
      tone="bg-emerald-400/10 text-emerald-300"
      title="משקל גוף"
      subtitle={
        sorted.length > 0 ? (
          <>
            <span className="num">{sorted.length}</span> שקילות · ממוצע שבועי מחליק תנודות יומיות
          </>
        ) : (
          'שקילה קבועה בבוקר נותנת את התמונה המדויקת ביותר'
        )
      }
    >
      {lastWeek && (
        <div className="mb-4 grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-stone-950 p-3">
            <p className="num text-lg font-extrabold text-white">{formatWeight(lastWeek.avgKg, units)}</p>
            <p className="text-[11px] text-stone-500">ממוצע השבוע</p>
          </div>
          <div className="rounded-2xl bg-stone-950 p-3">
            <p className="text-lg font-extrabold">
              {prevWeek ? <Delta value={toDisplay(lastWeek.avgKg - prevWeek.avgKg, units)} unit={u} goodWhen="none" /> : <span className="text-stone-500">—</span>}
            </p>
            <p className="text-[11px] text-stone-500">לעומת השבוע הקודם</p>
          </div>
        </div>
      )}

      <div className="mb-3 inline-flex rounded-full bg-stone-950 p-1 text-xs font-semibold">
        {(['weekly', 'daily'] as const).map((v) => (
          <button
            key={v}
            onClick={() => setView(v)}
            className={`rounded-full px-3 py-1 transition-colors ${view === v ? 'bg-stone-800 text-white' : 'text-stone-500 hover:text-stone-300'}`}
          >
            {v === 'weekly' ? 'ממוצע שבועי' : 'שקילות'}
          </button>
        ))}
      </div>
      {view === 'weekly' ? (
        <LineChart points={weeks.slice(-12).map((w) => ({ date: w.weekStart, value: toDisplay(w.avgKg, units) }))} format={fmt} emptyText="צריך שקילות משני שבועות לפחות כדי לראות ממוצע שבועי" />
      ) : (
        <LineChart points={sorted.slice(-30).map((w) => ({ date: w.date, value: toDisplay(w.weightKg, units) }))} format={fmt} />
      )}

      <form onSubmit={submit} className="mt-5 flex gap-2">
        <div className="relative flex-1">
          <input type="number" inputMode="decimal" step="0.1" value={input} onChange={(e) => setInput(e.target.value)} placeholder="המשקל של היום" className="field pe-12" />
          <span className="pointer-events-none absolute inset-y-0 end-4 flex items-center text-sm text-stone-500">{u}</span>
        </div>
        <button
          type="submit"
          aria-label="תיעוד משקל"
          className="grid w-14 shrink-0 place-items-center rounded-2xl bg-emerald-400 text-stone-950 transition-all hover:bg-emerald-300 active:scale-95"
        >
          <Plus className="h-5 w-5" strokeWidth={2.5} />
        </button>
      </form>
      {error && <p className="mt-2 text-sm text-red-300">{error}</p>}

      {history.length > 0 && (
        <ul className="mt-4 divide-y divide-stone-800">
          {(showAll ? history : history.slice(0, 4)).map((w) => (
            <li key={w.date} className="flex items-center justify-between py-2.5 text-sm">
              <span className="text-stone-400" style={{ unicodeBidi: 'isolate' }}>{formatDate(w.date)}</span>
              <span className="flex items-center gap-3">
                <span className="num font-semibold text-white">{formatWeight(w.weightKg, units)}</span>
                <button onClick={() => onDelete(w.date)} aria-label="מחיקת רשומה" className="text-stone-600 transition-colors hover:text-red-300">
                  <Trash2 className="h-4 w-4" />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
      {history.length > 4 && (
        <button onClick={() => setShowAll((v) => !v)} className="mt-2 text-xs font-semibold text-emerald-300 hover:text-emerald-200">
          {showAll ? 'הצגת פחות' : <>הצגת כל <span className="num">{history.length}</span></>}
        </button>
      )}
    </MetricCard>
  );
}
