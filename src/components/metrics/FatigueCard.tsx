import { useEffect, useState } from 'react';
import { BatteryMedium, HeartPulse } from 'lucide-react';
import { localDay, MetricCard, sameLocalDay } from '@/components/metrics/shared';
import { formatDate } from '@/lib/format';
import type { WellnessEntry } from '@/types';

const LEVELS = [
  { v: 1, label: 'רעננים', tone: 'bg-emerald-400 text-stone-950', soft: 'bg-emerald-400' },
  { v: 2, label: 'במצב טוב', tone: 'bg-emerald-300/80 text-stone-950', soft: 'bg-emerald-300/80' },
  { v: 3, label: 'עייפות קלה', tone: 'bg-amber-300 text-stone-950', soft: 'bg-amber-300' },
  { v: 4, label: 'עייפים', tone: 'bg-orange-400 text-stone-950', soft: 'bg-orange-400' },
  { v: 5, label: 'מותשים', tone: 'bg-rose-400 text-stone-950', soft: 'bg-rose-400' },
];

type Props = { wellness: WellnessEntry[]; onSet: (w: WellnessEntry) => void };

export default function FatigueCard({ wellness, onSet }: Props) {
  const today = localDay();
  const todayEntry = wellness.find((w) => sameLocalDay(w.date, today));
  const [hr, setHr] = useState(todayEntry?.restingHr ? String(todayEntry.restingHr) : '');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!saved) return;
    const t = setTimeout(() => setSaved(false), 1800);
    return () => clearTimeout(t);
  }, [saved]);

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const key = localDay(d);
    return { key, date: d.toISOString(), entry: wellness.find((w) => sameLocalDay(w.date, key)) };
  });
  const rated = days.filter((d) => d.entry);
  const avg = rated.length ? rated.reduce((s, d) => s + d.entry!.fatigue, 0) / rated.length : null;
  const hrs = days.map((d) => d.entry?.restingHr).filter((v): v is number => !!v);
  const avgHr = hrs.length ? Math.round(hrs.reduce((s, v) => s + v, 0) / hrs.length) : null;

  const hint =
    avg === null
      ? 'דרגו כל בוקר איך אתם מרגישים. אחרי כמה ימים תופיע כאן המלצה.'
      : avg >= 4
        ? 'העייפות גבוהה כבר כמה ימים. שקלו יום קל או שבוע דילואד: פחות סטים, אותו משקל, יותר שינה.'
        : avg >= 3
          ? 'עייפות בינונית. שימו לב לשינה ולתזונה, ואפשר להוריד סט באימון הבא.'
          : 'ההתאוששות טובה. זה זמן מצוין לדחוף לשיא.';

  const rate = (fatigue: number) => {
    onSet({ date: todayEntry?.date ?? new Date().toISOString(), fatigue, restingHr: todayEntry?.restingHr });
  };

  const saveHr = (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(hr);
    if (hr && (!Number.isFinite(n) || n < 30 || n > 120)) {
      setError('דופק במנוחה צריך להיות בין 30 ל-120.');
      return;
    }
    if (!todayEntry) {
      setError('דרגו קודם את רמת העייפות של היום.');
      return;
    }
    setError('');
    onSet({ ...todayEntry, restingHr: hr ? Math.round(n) : undefined });
    setSaved(true);
  };

  return (
    <MetricCard
      icon={BatteryMedium}
      tone="bg-amber-400/10 text-amber-300"
      title="מדד עייפות"
      subtitle={
        avg !== null ? (
          <>
            ממוצע <span className="num">7</span> ימים: <span className="num font-bold text-stone-300">{avg.toFixed(1)}</span>
            {avgHr && (
              <>
                {' · '}דופק <span className="num font-bold text-stone-300">{avgHr}</span>
              </>
            )}
          </>
        ) : (
          '1 = רעננים לגמרי, 5 = מותשים'
        )
      }
    >
      <p className="mb-2 text-xs font-semibold text-stone-400">איך אתם מרגישים היום?</p>
      <div className="grid grid-cols-5 gap-1.5">
        {LEVELS.map((l) => {
          const active = todayEntry?.fatigue === l.v;
          return (
            <button
              key={l.v}
              onClick={() => rate(l.v)}
              aria-pressed={active}
              className={`flex flex-col items-center gap-1 rounded-2xl px-1 py-2.5 transition-all active:scale-95 ${
                active ? `${l.tone} shadow-lg` : 'bg-stone-950 text-stone-400 ring-1 ring-stone-800 hover:text-white hover:ring-stone-600'
              }`}
            >
              <span className="num text-lg font-extrabold">{l.v}</span>
              <span className="text-[10px] font-semibold leading-tight">{l.label}</span>
            </button>
          );
        })}
      </div>

      <div dir="ltr" className="mt-4 flex items-end justify-between gap-1.5">
        {[...days].map((d) => (
          <div key={d.key} className="flex flex-1 flex-col items-center gap-1">
            <div className="flex h-10 w-full items-end rounded-md bg-stone-950">
              <div
                className={`w-full rounded-md transition-all duration-500 ${d.entry ? LEVELS[d.entry.fatigue - 1]?.soft : ''}`}
                style={{ height: d.entry ? `${(d.entry.fatigue / 5) * 100}%` : 0 }}
              />
            </div>
            <span className={`text-[10px] ${d.key === today ? 'font-bold text-amber-300' : 'text-stone-600'}`}>{formatDate(d.date, { weekday: 'narrow' })}</span>
          </div>
        ))}
      </div>

      <p className={`mt-4 rounded-2xl p-3 text-xs leading-relaxed ${avg !== null && avg >= 4 ? 'bg-rose-400/10 text-rose-200' : 'bg-stone-950 text-stone-400'}`}>{hint}</p>

      <form onSubmit={saveHr} className="mt-4 flex gap-2">
        <div className="relative flex-1">
          <HeartPulse className="pointer-events-none absolute inset-y-0 start-4 my-auto h-4 w-4 text-rose-300" />
          <input
            type="number"
            inputMode="numeric"
            value={hr}
            onChange={(e) => setHr(e.target.value)}
            placeholder="דופק במנוחה (לא חובה)"
            className="field ps-11 pe-14 text-base"
          />
          <span className="pointer-events-none absolute inset-y-0 end-4 flex items-center text-xs text-stone-500">BPM</span>
        </div>
        <button
          type="submit"
          className="shrink-0 rounded-2xl bg-stone-800 px-4 text-sm font-bold text-white transition-colors hover:bg-stone-700 disabled:opacity-50"
        >
          {saved ? 'נשמר' : 'שמירה'}
        </button>
      </form>
      {error && <p className="mt-2 text-sm text-red-300">{error}</p>}
    </MetricCard>
  );
}
