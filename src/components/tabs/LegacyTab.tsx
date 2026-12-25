import { useState } from 'react';
import { ArrowRight, CalendarDays, Camera, ChevronLeft, Images, Lock, ScanLine } from 'lucide-react';
import PhotoStep from '@/components/PhotoStep';
import LegacyDetail from '@/components/LegacyDetail';
import { daysBetween, formatDate, formatWeight } from '@/lib/format';
import type { CapturedPhoto, LegacyEntry, Pose, Units } from '@/types';

const POSE_LABELS: Record<Pose, string> = { front: 'חזית', side: 'צד', back: 'גב' };

type Props = {
  entries: LegacyEntry[];
  units: Units;
  onAdd: (photos: Record<Pose, string>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onScan: () => void;
};

export default function LegacyTab({ entries, units, onAdd, onDelete, onScan }: Props) {
  const [adding, setAdding] = useState(false);
  const [photos, setPhotos] = useState<Partial<Record<Pose, CapturedPhoto>>>({});
  const [selected, setSelected] = useState<LegacyEntry | null>(null);
  const [error, setError] = useState('');

  const first = entries[entries.length - 1];

  const saveCheckIn = async () => {
    if (!photos.front || !photos.side || !photos.back) return;
    try {
      await onAdd({ front: photos.front.previewUrl, side: photos.side.previewUrl, back: photos.back.previewUrl });
      setPhotos({});
      setAdding(false);
      setError('');
    } catch {
      setError('לא הצלחנו לשמור. ייתכן שאין מספיק מקום פנוי במכשיר.');
    }
  };

  if (adding) {
    return (
      <div className="space-y-4">
        <button
          onClick={() => setAdding(false)}
          className="inline-flex items-center gap-2 text-sm font-semibold text-stone-400 transition-colors hover:text-white"
        >
          <ArrowRight className="h-4 w-4" /> חזרה ל-Legacy
        </button>
        <PhotoStep
          title="צ'ק-אין חדש"
          photos={photos}
          onChange={(pose, photo) =>
            setPhotos((prev) => {
              const next = { ...prev };
              if (photo) next[pose] = photo;
              else delete next[pose];
              return next;
            })
          }
          onSubmit={saveCheckIn}
          submitLabel="שמירה ב-Legacy"
        />
        {error && <p role="alert" className="text-sm font-semibold text-red-300">{error}</p>}
      </div>
    );
  }

  return (
    <div className="animate-fade-up space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold text-white">ה-Legacy שלך</h1>
        <p className="mt-2 text-stone-400">כל הצ'ק-אינים, לפי הסדר. תראו איך העבודה הקשה מצטברת.</p>
      </div>

      {entries.length > 0 && (
        <div className="grid grid-cols-3 gap-2">
          <Stat label="צ'ק-אינים" value={String(entries.length)} />
          <Stat label="ימי מעקב" value={first ? String(daysBetween(first.date, entries[0].date)) : '0'} />
          <Stat label="מאז" value={first ? formatDate(first.date, { month: 'short', year: '2-digit' }) : '-'} />
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <button
          onClick={() => setAdding(true)}
          className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-400 py-3.5 text-sm font-extrabold text-stone-950 transition-all hover:bg-emerald-300 active:scale-[0.98]"
        >
          <Camera className="h-4 w-4" /> הוספת תמונות
        </button>
        <button
          onClick={onScan}
          className="flex items-center justify-center gap-2 rounded-2xl border border-stone-700 py-3.5 text-sm font-semibold text-stone-200 transition-all hover:border-stone-500 active:scale-[0.98]"
        >
          <ScanLine className="h-4 w-4" /> סריקה ושמירה
        </button>
      </div>

      {entries.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-stone-800 p-8 text-center">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-amber-400/10 text-amber-300">
            <Images className="h-7 w-7" />
          </div>
          <p className="mt-4 font-extrabold text-white">הפרק הראשון שלך מתחיל כאן</p>
          <p className="mt-1 text-sm text-stone-400">כדאי לשמור צ'ק-אין כל 2 עד 4 שבועות, באותה תאורה ובאותן תנוחות, כדי לקבל את ההשוואה הברורה ביותר.</p>
        </div>
      ) : (
        <ol className="relative space-y-4 border-s border-stone-800 ps-5">
          {entries.map((entry, i) => (
            <li key={entry.id} className="relative">
              <span
                className={`absolute -start-[27px] top-5 h-3 w-3 rounded-full ring-4 ring-stone-950 ${
                  i === 0 ? 'bg-emerald-400' : 'bg-stone-700'
                }`}
              />
              <button
                onClick={() => setSelected(entry)}
                className="group w-full rounded-2xl border border-stone-800 bg-stone-900 p-3 text-start transition-all hover:border-stone-700 active:scale-[0.99]"
              >
                <div className="mb-3 flex items-center gap-2 px-1">
                  <CalendarDays className="h-4 w-4 text-stone-500" />
                  <span className="flex-1 text-sm font-semibold text-white">{formatDate(entry.date)}</span>
                  <span className="num text-xs font-semibold text-stone-400">{formatWeight(entry.weightKg, units)}</span>
                  <ChevronLeft className="h-4 w-4 text-stone-600 transition-transform group-hover:-translate-x-0.5" />
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['front', 'side', 'back'] as Pose[]).map((pose) => (
                    <img
                      key={pose}
                      src={entry.photos[pose]}
                      alt={`${POSE_LABELS[pose]} בתאריך ${formatDate(entry.date)}`}
                      loading="lazy"
                      className="aspect-[3/4] w-full rounded-xl object-cover"
                    />
                  ))}
                </div>
                {entry.summary && <p className="mt-3 line-clamp-2 px-1 text-xs text-stone-400">{entry.summary}</p>}
              </button>
            </li>
          ))}
        </ol>
      )}

      <div className="flex items-start gap-3 rounded-2xl bg-stone-900/60 p-4 text-xs text-stone-400">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-stone-500" />
        <p>תמונות ה-Legacy נשמרות רק במכשיר ובדפדפן הזה. הן אף פעם לא מועלות לשום מקום, וניקוי נתוני הדפדפן ימחק אותן.</p>
      </div>

      <LegacyDetail
        entry={selected}
        first={first && selected && first.id !== selected.id ? first : null}
        units={units}
        onClose={() => setSelected(null)}
        onDelete={async (id) => {
          await onDelete(id);
          setSelected(null);
        }}
      />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-stone-800 bg-stone-900 p-3">
      <p className="num text-lg font-extrabold text-white">{value}</p>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">{label}</p>
    </div>
  );
}
