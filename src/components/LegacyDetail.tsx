import { useEffect, useState } from 'react';
import { Columns2, Trash2 } from 'lucide-react';
import Sheet from '@/components/Sheet';
import { daysBetween, formatDate, formatWeight } from '@/lib/format';
import type { LegacyEntry, Pose, Units } from '@/types';

type Props = {
  entry: LegacyEntry | null;
  first: LegacyEntry | null;
  units: Units;
  onClose: () => void;
  onDelete: (id: string) => Promise<void>;
};

const POSES: Pose[] = ['front', 'side', 'back'];
const POSE_LABELS: Record<Pose, string> = { front: 'חזית', side: 'צד', back: 'גב' };

export default function LegacyDetail({ entry, first, units, onClose, onDelete }: Props) {
  const [pose, setPose] = useState<Pose>('front');
  const [compare, setCompare] = useState(false);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    setPose('front');
    setCompare(false);
    setConfirming(false);
  }, [entry?.id]);

  if (!entry) return null;

  return (
    <Sheet open onClose={onClose} title={formatDate(entry.date, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}>
      <div className="space-y-5">
        <div className="flex rounded-2xl bg-stone-900 p-1">
          {POSES.map((p) => (
            <button
              key={p}
              onClick={() => setPose(p)}
              className={`flex-1 rounded-xl py-2 text-sm font-semibold transition-all ${
                pose === p ? 'bg-stone-800 text-white' : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              {POSE_LABELS[p]}
            </button>
          ))}
        </div>

        {compare && first ? (
          <div className="grid grid-cols-2 gap-2">
            <Figure src={first.photos[pose]} label={formatDate(first.date)} />
            <Figure src={entry.photos[pose]} label={formatDate(entry.date)} highlight />
          </div>
        ) : (
          <img src={entry.photos[pose]} alt={`מבט ${POSE_LABELS[pose]}`} className="aspect-[3/4] w-full rounded-2xl object-cover" />
        )}

        {first && (
          <button
            onClick={() => setCompare((c) => !c)}
            className={`flex w-full items-center justify-center gap-2 rounded-2xl border py-3 text-sm font-semibold transition-all ${
              compare ? 'border-emerald-400 bg-emerald-400/10 text-emerald-200' : 'border-stone-700 text-stone-200 hover:border-stone-500'
            }`}
          >
            <Columns2 className="h-4 w-4" />
            {compare ? (
              'הסתרת ההשוואה'
            ) : (
              <span>
                השוואה להיום הראשון (לפני <span className="num">{daysBetween(first.date, entry.date)}</span> ימים)
              </span>
            )}
          </button>
        )}

        <div className="rounded-2xl border border-stone-800 bg-stone-900 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">המשקל באותו יום</p>
          <p className="num mt-1 text-lg font-extrabold text-white">{formatWeight(entry.weightKg, units)}</p>
          {entry.summary && <p className="mt-3 text-sm text-stone-300">{entry.summary}</p>}
        </div>

        {confirming ? (
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => setConfirming(false)}
              className="rounded-2xl border border-stone-700 py-3 text-sm font-semibold text-stone-200"
            >
              להשאיר
            </button>
            <button
              onClick={() => onDelete(entry.id)}
              className="rounded-2xl bg-red-500 py-3 text-sm font-extrabold text-white transition-colors hover:bg-red-400"
            >
              מחיקה לצמיתות
            </button>
          </div>
        ) : (
          <button
            onClick={() => setConfirming(true)}
            className="flex w-full items-center justify-center gap-2 py-2 text-sm font-semibold text-stone-500 transition-colors hover:text-red-300"
          >
            <Trash2 className="h-4 w-4" /> מחיקת הצ'ק-אין הזה
          </button>
        )}
      </div>
    </Sheet>
  );
}

function Figure({ src, label, highlight }: { src: string; label: string; highlight?: boolean }) {
  return (
    <figure className="space-y-1.5">
      <img src={src} alt={label} className={`aspect-[3/4] w-full rounded-xl object-cover ${highlight ? 'ring-2 ring-emerald-400' : ''}`} />
      <figcaption className="text-center text-xs font-semibold text-stone-400">{label}</figcaption>
    </figure>
  );
}
