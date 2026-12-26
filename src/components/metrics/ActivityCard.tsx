import { useState } from 'react';
import { Activity, Footprints, Swords, Timer, Trash2, Zap } from 'lucide-react';
import { BTN_PRIMARY } from '@/components/Section';
import Sheet from '@/components/Sheet';
import { DateField, dayToIso, FieldLabel, localDay, MetricCard, UnitField } from '@/components/metrics/shared';
import { formatDate } from '@/lib/format';
import type { ActivityKind, ActivityLog, Units } from '@/types';

const MI = 1.60934;

export const KIND_META: Record<ActivityKind, { label: string; icon: typeof Activity; tone: string }> = {
  run: { label: 'ריצה', icon: Footprints, tone: 'text-sky-300 bg-sky-400/10' },
  combat: { label: 'קרב מגע', icon: Swords, tone: 'text-rose-300 bg-rose-400/10' },
  other: { label: 'אחר', icon: Zap, tone: 'text-amber-300 bg-amber-400/10' },
};

/** Minutes per km, or per mile in imperial. */
const paceOf = (a: ActivityLog, units: Units) => (a.distanceKm ? a.durationMin / (units === 'imperial' ? a.distanceKm / MI : a.distanceKm) : null);

export function formatPace(minPer: number) {
  const total = Math.round(minPer * 60);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

type Props = { activities: ActivityLog[]; units: Units; onAdd: (a: ActivityLog) => void; onDelete: (id: string) => void };

export default function ActivityCard({ activities, units, onAdd, onDelete }: Props) {
  const [open, setOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const sorted = [...activities].sort((a, b) => b.date.localeCompare(a.date));
  const paceUnit = units === 'imperial' ? 'דק׳/מייל' : 'דק׳/ק"מ';
  const distUnit = units === 'imperial' ? 'mi' : 'ק"מ';
  const runs = sorted.filter((a) => a.kind === 'run' && a.distanceKm);
  const paces = runs.map((r) => paceOf(r, units)!).filter((p) => p > 0);
  const latestPace = paces[0];
  const bestPace = paces.length ? Math.min(...paces) : undefined;
  const monthAgo = Date.now() - 30 * 86_400_000;
  const monthMinutes = sorted.filter((a) => new Date(a.date).getTime() >= monthAgo).reduce((s, a) => s + a.durationMin, 0);
  const list = showAll ? sorted : sorted.slice(0, 5);

  return (
    <MetricCard
      icon={Timer}
      tone="bg-rose-400/10 text-rose-300"
      title="ריצה, קרב מגע והתאוששות"
      subtitle="ריצות ואימוני קרב מגע נספרים ברצף האימונים"
      action="פעילות"
      onAction={() => setOpen(true)}
    >
      <div className="mb-4 grid grid-cols-3 gap-2">
        <Mini label="קצב אחרון" value={latestPace ? formatPace(latestPace) : '—'} sub={latestPace ? paceUnit : undefined} />
        <Mini label="קצב הכי טוב" value={bestPace ? formatPace(bestPace) : '—'} sub={bestPace ? paceUnit : undefined} highlight={!!bestPace && bestPace === latestPace && paces.length > 1} />
        <Mini label="דקות ב-30 יום" value={String(monthMinutes)} />
      </div>

      {sorted.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-stone-800 p-4 text-center text-sm text-stone-500">
          תעדו ריצה עם מרחק וזמן, והקצב יחושב אוטומטית.
        </p>
      ) : (
        <ul className="divide-y divide-stone-800">
          {list.map((a) => {
            const meta = KIND_META[a.kind];
            const Icon = meta.icon;
            const pace = paceOf(a, units);
            return (
              <li key={a.id} className="flex items-center gap-3 py-2.5 text-sm">
                <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl ${meta.tone}`}>
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-stone-200">
                    {meta.label}
                    {a.note && <span className="font-normal text-stone-500"> · {a.note}</span>}
                  </p>
                  <p className="text-xs text-stone-500">
                    <span className="num">{a.durationMin}</span> דק׳
                    {a.distanceKm ? (
                      <>
                        {' · '}
                        <span className="num">{(units === 'imperial' ? a.distanceKm / MI : a.distanceKm).toFixed(1)}</span> {distUnit}
                      </>
                    ) : null}
                    {pace ? (
                      <>
                        {' · '}
                        <span className="num">{formatPace(pace)}</span> {paceUnit}
                      </>
                    ) : null}
                  </p>
                </div>
                <span className="shrink-0 text-xs text-stone-500" style={{ unicodeBidi: 'isolate' }}>{formatDate(a.date, { day: 'numeric', month: 'short' })}</span>
                <button onClick={() => onDelete(a.id)} aria-label="מחיקת פעילות" className="shrink-0 text-stone-600 transition-colors hover:text-red-300">
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {sorted.length > 5 && (
        <button onClick={() => setShowAll((v) => !v)} className="mt-2 text-xs font-semibold text-rose-300 hover:text-rose-200">
          {showAll ? 'הצגת פחות' : <>הצגת כל <span className="num">{sorted.length}</span></>}
        </button>
      )}

      <Sheet open={open} onClose={() => setOpen(false)} title="תיעוד פעילות">
        {open && (
          <ActivityForm
            units={units}
            onSave={(a) => {
              onAdd(a);
              setOpen(false);
            }}
          />
        )}
      </Sheet>
    </MetricCard>
  );
}

function Mini({ label, value, sub, highlight }: { label: string; value: string; sub?: string; highlight?: boolean }) {
  return (
    <div className="rounded-2xl bg-stone-950 p-3">
      <p className={`num truncate text-lg font-extrabold ${highlight ? 'text-emerald-300' : 'text-white'}`}>{value}</p>
      <p className="truncate text-[11px] text-stone-500">
        {label}
        {sub && <span className="block text-[10px] text-stone-600">{sub}</span>}
      </p>
    </div>
  );
}

function ActivityForm({ units, onSave }: { units: Units; onSave: (a: ActivityLog) => void }) {
  const [kind, setKind] = useState<ActivityKind>('run');
  const [day, setDay] = useState(localDay());
  const [duration, setDuration] = useState('');
  const [distance, setDistance] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const imperial = units === 'imperial';
  const distUnit = imperial ? 'mi' : 'ק"מ';

  const dur = Number(duration);
  const km = distance ? Number(distance) * (imperial ? MI : 1) : undefined;
  const preview = kind === 'run' && dur > 0 && km && km > 0 ? dur / (imperial ? km / MI : km) : null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!Number.isFinite(dur) || dur < 1 || dur > 600) {
      setError('משך הפעילות צריך להיות בין 1 ל-600 דקות.');
      return;
    }
    if (kind === 'run' && km !== undefined && (!Number.isFinite(km) || km < 0.1 || km > 100)) {
      setError(imperial ? 'המרחק צריך להיות בין 0.1 ל-62 מייל.' : 'המרחק צריך להיות בין 0.1 ל-100 ק"מ.');
      return;
    }
    if (!day || day > localDay()) {
      setError('יש לבחור תאריך שאינו בעתיד.');
      return;
    }
    onSave({
      id: crypto.randomUUID(),
      date: dayToIso(day),
      kind,
      durationMin: Math.round(dur),
      distanceKm: kind === 'run' && km ? Math.round(km * 100) / 100 : undefined,
      note: note.trim().slice(0, 80) || undefined,
    });
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid grid-cols-3 gap-2">
        {(Object.keys(KIND_META) as ActivityKind[]).map((k) => {
          const meta = KIND_META[k];
          const Icon = meta.icon;
          return (
            <button
              type="button"
              key={k}
              onClick={() => setKind(k)}
              className={`flex flex-col items-center gap-1.5 rounded-2xl border p-3 text-sm font-bold transition-all ${
                kind === k ? 'border-emerald-400/60 bg-emerald-400/10 text-white' : 'border-stone-800 bg-stone-900 text-stone-400 hover:border-stone-700 hover:text-white'
              }`}
            >
              <Icon className="h-5 w-5" />
              {meta.label}
            </button>
          );
        })}
      </div>
      {kind !== 'other' && <p className="text-xs text-emerald-300/80">נספר ברצף האימונים</p>}
      <label className="block">
        <FieldLabel>תאריך</FieldLabel>
        <DateField value={day} onChange={setDay} />
      </label>
      <label className="block">
        <FieldLabel>משך</FieldLabel>
        <UnitField value={duration} onChange={setDuration} unit="דקות" step="1" placeholder="למשל 30" />
      </label>
      {kind === 'run' && (
        <label className="block">
          <FieldLabel>מרחק</FieldLabel>
          <UnitField value={distance} onChange={setDistance} unit={distUnit} placeholder="לחישוב קצב" />
        </label>
      )}
      {preview && (
        <p className="rounded-2xl bg-sky-400/10 p-3 text-sm text-sky-200">
          קצב: <span className="num font-extrabold">{formatPace(preview)}</span> {imperial ? 'דקות למייל' : 'דקות לק"מ'}
        </p>
      )}
      <label className="block">
        <FieldLabel>הערה (לא חובה)</FieldLabel>
        <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={80} placeholder="אינטרוולים, ספארינג, טיול..." className="field text-base" />
      </label>
      {error && <p className="text-sm text-red-300">{error}</p>}
      <button type="submit" className={BTN_PRIMARY}>
        שמירת פעילות
      </button>
    </form>
  );
}
