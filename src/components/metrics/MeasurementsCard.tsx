import { useState } from 'react';
import { Ruler, Trash2 } from 'lucide-react';
import { BTN_PRIMARY } from '@/components/Section';
import Sheet from '@/components/Sheet';
import { DateField, dayToIso, Delta, FieldLabel, localDay, MetricCard, UnitField } from '@/components/metrics/shared';
import { formatDate } from '@/lib/format';
import type { MeasurementEntry, Units } from '@/types';

const IN = 2.54;
const MIN_CM = 20;
const MAX_CM = 200;

type FieldKey = 'waistCm' | 'chestCm' | 'armCm' | 'thighCm' | 'hipsCm';
const FIELDS: { key: FieldKey; label: string; tip: string }[] = [
  { key: 'waistCm', label: 'מותניים', tip: 'בגובה הטבור, בסוף נשיפה' },
  { key: 'chestCm', label: 'חזה', tip: 'בנקודה הרחבה ביותר' },
  { key: 'armCm', label: 'זרוע', tip: 'בייספס מכווץ, בנקודה הרחבה' },
  { key: 'thighCm', label: 'ירך', tip: 'באמצע הירך' },
  { key: 'hipsCm', label: 'ירכיים / אגן', tip: 'בנקודה הרחבה של הישבן' },
];

type Props = { measurements: MeasurementEntry[]; units: Units; onAdd: (m: MeasurementEntry) => void; onDelete: (id: string) => void };

export default function MeasurementsCard({ measurements, units, onAdd, onDelete }: Props) {
  const [open, setOpen] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const imperial = units === 'imperial';
  const unit = imperial ? 'in' : 'ס"מ';
  const show = (cm: number) => (imperial ? cm / IN : cm);
  const sorted = [...measurements].sort((a, b) => a.date.localeCompare(b.date));

  const rows = FIELDS.map((f) => {
    const withValue = sorted.filter((m) => typeof m[f.key] === 'number');
    const latest = withValue[withValue.length - 1];
    const prev = withValue[withValue.length - 2];
    return { ...f, latest: latest?.[f.key], prev: prev?.[f.key], date: latest?.date };
  }).filter((r) => r.latest !== undefined);

  return (
    <MetricCard
      icon={Ruler}
      tone="bg-sky-400/10 text-sky-300"
      title="היקפים"
      subtitle="מדידה פעם בשבועיים, באותה שעה ובאותו מקום"
      action="מדידה"
      onAction={() => setOpen(true)}
    >
      {rows.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-stone-800 p-4 text-center text-sm text-stone-500">
          היקפים מראים שינוי בהרכב הגוף גם כשהמשקל עומד. התחילו במותניים.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          {rows.map((r) => (
            <div key={r.key} className="rounded-2xl bg-stone-950 p-3">
              <p className="text-[11px] text-stone-500">{r.label}</p>
              <p className="mt-0.5 text-lg font-extrabold text-white">
                <span className="num">{show(r.latest!).toFixed(1)}</span> <span className="text-xs font-semibold text-stone-500">{unit}</span>
              </p>
              {r.prev !== undefined ? (
                <Delta value={show(r.latest! - r.prev)} unit={unit} goodWhen={r.key === 'waistCm' ? 'down' : r.key === 'hipsCm' ? 'none' : 'up'} />
              ) : (
                <span className="text-[11px] text-stone-600">מדידה ראשונה</span>
              )}
            </div>
          ))}
        </div>
      )}

      {sorted.length > 0 && (
        <>
          <button onClick={() => setShowHistory((v) => !v)} className="mt-3 text-xs font-semibold text-sky-300 hover:text-sky-200">
            {showHistory ? 'הסתרת היסטוריה' : <>היסטוריה (<span className="num">{sorted.length}</span>)</>}
          </button>
          {showHistory && (
            <ul className="mt-2 divide-y divide-stone-800">
              {[...sorted].reverse().map((m) => (
                <li key={m.id} className="flex items-center gap-3 py-2.5 text-xs">
                  <span className="w-16 shrink-0 text-stone-500" style={{ unicodeBidi: 'isolate' }}>{formatDate(m.date, { day: 'numeric', month: 'short' })}</span>
                  <span className="min-w-0 flex-1 truncate text-stone-300">
                    {FIELDS.filter((f) => typeof m[f.key] === 'number').map((f, i) => (
                      <span key={f.key}>
                        {i > 0 && ' · '}
                        {f.label} <span className="num">{show(m[f.key]!).toFixed(1)}</span>
                      </span>
                    ))}
                  </span>
                  <button onClick={() => onDelete(m.id)} aria-label="מחיקת מדידה" className="shrink-0 text-stone-600 transition-colors hover:text-red-300">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <Sheet open={open} onClose={() => setOpen(false)} title="מדידת היקפים">
        {open && (
          <MeasurementForm
            unit={unit}
            imperial={imperial}
            onSave={(m) => {
              onAdd(m);
              setOpen(false);
            }}
          />
        )}
      </Sheet>
    </MetricCard>
  );
}

function MeasurementForm({ unit, imperial, onSave }: { unit: string; imperial: boolean; onSave: (m: MeasurementEntry) => void }) {
  const [values, setValues] = useState<Partial<Record<FieldKey, string>>>({});
  const [day, setDay] = useState(localDay());
  const [error, setError] = useState('');
  const range = imperial ? `${(MIN_CM / IN).toFixed(1)} ל-${(MAX_CM / IN).toFixed(1)} אינץ'` : `${MIN_CM} ל-${MAX_CM} ס"מ`;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const entry: MeasurementEntry = { id: crypto.randomUUID(), date: dayToIso(day) };
    for (const f of FIELDS) {
      const raw = values[f.key]?.trim();
      if (!raw) continue;
      const cm = Number(raw) * (imperial ? IN : 1);
      if (!Number.isFinite(cm) || cm < MIN_CM || cm > MAX_CM) {
        setError(`${f.label}: יש להזין ערך בין ${range}.`);
        return;
      }
      entry[f.key] = Math.round(cm * 10) / 10;
    }
    if (!FIELDS.some((f) => entry[f.key] !== undefined)) {
      setError('יש למלא לפחות מדידה אחת.');
      return;
    }
    if (!day || day > localDay()) {
      setError('יש לבחור תאריך שאינו בעתיד.');
      return;
    }
    onSave(entry);
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <label className="block">
        <FieldLabel>תאריך</FieldLabel>
        <DateField value={day} onChange={setDay} />
      </label>
      {FIELDS.map((f) => (
        <label key={f.key} className="block">
          <FieldLabel>
            {f.label} <span className="font-normal text-stone-600">· {f.tip}</span>
          </FieldLabel>
          <UnitField value={values[f.key] ?? ''} onChange={(v) => setValues((p) => ({ ...p, [f.key]: v }))} unit={unit} placeholder="לא חובה" />
        </label>
      ))}
      {error && <p className="text-sm text-red-300">{error}</p>}
      <button type="submit" className={BTN_PRIMARY}>
        שמירת מדידה
      </button>
    </form>
  );
}
