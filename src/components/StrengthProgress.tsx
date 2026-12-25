import { useState } from 'react';
import { Dumbbell, Trash2, Trophy } from 'lucide-react';
import { LineChart } from '@/components/Charts';
import { formatDate } from '@/lib/format';
import { exerciseKey, formatSets, roundLoad, sessionScore, toDisplay, unitLabel, usesLoad } from '@/lib/strength';
import type { ExerciseLog, Units } from '@/types';

type Props = {
  logs: ExerciseLog[];
  units: Units;
  onDelete: (id: string) => void;
};

export default function StrengthProgress({ logs, units, onDelete }: Props) {
  const groups = new Map<string, ExerciseLog[]>();
  for (const l of [...logs].sort((a, b) => a.date.localeCompare(b.date))) {
    const k = exerciseKey(l.exercise);
    groups.set(k, [...(groups.get(k) ?? []), l]);
  }
  const exercises = [...groups.entries()]
    .map(([key, items]) => ({ key, name: items[items.length - 1].exercise, items }))
    .sort((a, b) => b.items[b.items.length - 1].date.localeCompare(a.items[a.items.length - 1].date));

  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const selected = exercises.find((e) => e.key === selectedKey) ?? exercises[0];

  if (!selected) {
    return (
      <section className="rounded-3xl border border-dashed border-stone-800 p-6 text-center">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-emerald-400/10 text-emerald-300">
          <Dumbbell className="h-6 w-6" />
        </div>
        <p className="mt-4 font-extrabold text-white">יומן כוח</p>
        <p className="mt-1 text-sm text-stone-400">תעדו משקל וחזרות לכל תרגיל בלשונית אימונים, ותראו כאן איך הכוח שלכם עולה.</p>
      </section>
    );
  }

  const loaded = usesLoad(selected.items);
  const scores = selected.items.map((l) => sessionScore(l, loaded));
  const display = (v: number) => (loaded ? roundLoad(toDisplay(v, units)) : v);
  const fmt = (v: number) => (loaded ? `${roundLoad(v)} ${unitLabel(units)}` : `${Math.round(v)} חזרות`);
  const best = Math.max(...scores);
  const first = scores[0];
  const changePct = first > 0 && scores.length > 1 ? Math.round(((scores[scores.length - 1] - first) / first) * 100) : null;
  const recent = selected.items.slice(-6).reverse();

  return (
    <section className="rounded-3xl border border-stone-800 bg-stone-900 p-5">
      <div className="mb-1 flex items-baseline justify-between">
        <h2 className="font-extrabold text-white">יומן כוח</h2>
        <span className="text-xs text-stone-500"><span className="num">{exercises.length}</span> תרגילים</span>
      </div>
      <p className="mb-4 text-xs text-stone-500">{loaded ? 'הערכת חזרה מקסימלית (1RM) לפי הסט הטוב ביותר בכל אימון' : 'סך החזרות בכל אימון'}</p>

      <div className="-mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pb-1">
        {exercises.map((e) => (
          <button
            key={e.key}
            onClick={() => setSelectedKey(e.key)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
              e.key === selected.key ? 'bg-white text-stone-950' : 'bg-stone-800 text-stone-400 hover:text-white'
            }`}
          >
            {e.name}
          </button>
        ))}
      </div>

      <div className="mb-4 grid grid-cols-3 gap-2">
        <Mini label="אימונים" value={String(selected.items.length)} />
        <Mini label="שיא אישי" value={fmt(display(best))} />
        <Mini
          label="שינוי"
          value={changePct === null ? '-' : `${changePct >= 0 ? '+' : ''}${changePct}%`}
          positive={changePct !== null && changePct > 0}
        />
      </div>

      <LineChart
        points={selected.items.map((l, i) => ({ date: l.date, value: display(scores[i]) }))}
        format={fmt}
        emptyText="תעדו את התרגיל הזה פעם נוספת כדי לראות את המגמה"
      />

      <ul className="mt-4 divide-y divide-stone-800">
        {recent.map((l) => {
          const isBest = sessionScore(l, loaded) === best && selected.items.length > 1;
          return (
            <li key={l.id} className="flex items-center gap-3 py-2.5 text-sm">
              <span className="w-14 shrink-0 text-xs text-stone-500" style={{ unicodeBidi: 'isolate' }}>{formatDate(l.date, { day: 'numeric', month: 'short' })}</span>
              <span className="min-w-0 flex-1 truncate text-start font-semibold text-stone-200"><span className="num">{formatSets(l.sets, units)}</span></span>
              {isBest && <Trophy className="h-4 w-4 shrink-0 text-amber-400" aria-label="שיא אישי" />}
              <button onClick={() => onDelete(l.id)} aria-label="מחיקת תיעוד" className="shrink-0 text-stone-600 transition-colors hover:text-red-300">
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Mini({ label, value, positive }: { label: string; value: string; positive?: boolean }) {
  return (
    <div className="rounded-2xl bg-stone-950 p-3">
      <p className={`num truncate text-base font-extrabold ${positive ? 'text-emerald-300' : 'text-white'}`}>{value}</p>
      <p className="text-[11px] text-stone-500">{label}</p>
    </div>
  );
}
