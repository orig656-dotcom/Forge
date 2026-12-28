import { useState } from 'react';
import { CalendarClock, Equal, GitCompareArrows, Share2, SunMedium, TrendingUp } from 'lucide-react';
import { daysBetween, formatDate } from '@/lib/format';
import { shareResultLabel, shareText } from '@/lib/share';
import type { Analysis, LegacyEntry, Pose } from '@/types';

type Props = {
  comparison?: Analysis['comparison'];
  previous?: LegacyEntry;
  currentPhotos: Record<Pose, string>;
  /** Current body weight in kg, when known — enables the weight-change line in the shared text. */
  currentWeightKg?: number;
};

const POSE_LABELS: Record<Pose, string> = { front: 'חזית', side: 'צד', back: 'גב' };

const SECTIONS = [
  { key: 'changed', title: 'מה באמת השתנה', icon: TrendingUp, tone: 'text-emerald-300', dot: 'bg-emerald-400', box: 'border-emerald-400/20 bg-emerald-400/5' },
  { key: 'context_effects', title: 'כנראה תאורה, זווית, פאמפ או נוזלים', icon: SunMedium, tone: 'text-amber-300', dot: 'bg-amber-400', box: 'border-amber-400/20 bg-amber-400/5' },
  { key: 'unchanged', title: 'מה נשאר דומה', icon: Equal, tone: 'text-sky-300', dot: 'bg-sky-400', box: 'border-sky-400/20 bg-sky-400/5' },
] as const;

export default function ComparisonCard({ comparison, previous, currentPhotos, currentWeightKg }: Props) {
  const [feedback, setFeedback] = useState<string | null>(null);

  if (!previous) {
    return (
      <section className="animate-fade-up flex gap-3 rounded-2xl border border-stone-800 bg-stone-900 p-4 [animation-delay:150ms]">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sky-400/10 text-sky-300">
          <CalendarClock className="h-5 w-5" />
        </span>
        <div>
          <p className="font-bold text-white">זה הצ'ק-אין הראשון שלכם</p>
          <p className="mt-0.5 text-sm text-stone-400">שמרו אותו בצ׳ק-אינים, והצ׳ק-אין הבא יושווה אליו כדי לראות מה באמת השתנה.</p>
        </div>
      </section>
    );
  }

  const days = daysBetween(previous.date, new Date().toISOString());
  const hasItems = !!comparison && SECTIONS.some((s) => comparison[s.key].length > 0);

  const share = async () => {
    const parts = [`השוואה ב-Forge: צ'ק-אין מ-${formatDate(previous.date)} (לפני ${days} ימים)`];
    if (currentWeightKg !== undefined) {
      const delta = currentWeightKg - previous.weightKg;
      const sign = delta >= 0 ? '+' : '−';
      parts.push(`משקל: ${previous.weightKg.toFixed(1)} → ${currentWeightKg.toFixed(1)} ק"ג (${sign}${Math.abs(delta).toFixed(1)} ק"ג)`);
    }
    const changed = comparison?.changed ?? [];
    if (changed.length) parts.push(`מה השתנה: ${changed.slice(0, 3).join(' · ')}`);
    setFeedback(shareResultLabel(await shareText({ title: 'ההשוואה שלי ב-Forge', text: parts.join(' · ') })));
  };

  return (
    <section className="animate-fade-up space-y-3 rounded-3xl border border-stone-800 bg-stone-900 p-5 [animation-delay:150ms]">
      <div>
        <h2 className="flex items-center gap-2 text-base font-extrabold text-white">
          <GitCompareArrows className="h-5 w-5 text-sky-300" /> השוואה לצ'ק-אין הקודם
        </h2>
        <p className="mt-1 text-xs text-stone-400">
          {formatDate(previous.date)} · לפני <span className="num">{days}</span> ימים
        </p>
      </div>

      <BeforeAfter previous={previous.photos} current={currentPhotos} />

      {hasItems ? (
        SECTIONS.map(({ key, title, icon: Icon, tone, dot, box }) => {
          const items = comparison![key];
          if (!items.length) return null;
          return (
            <div key={key} className={`rounded-2xl border p-4 ${box}`}>
              <p className={`flex items-center gap-2 text-sm font-extrabold ${tone}`}>
                <Icon className="h-4 w-4" /> {title}
              </p>
              <ul className="mt-2 space-y-1.5">
                {items.map((item) => (
                  <li key={item} className="flex gap-2.5 text-sm text-stone-200">
                    <span className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          );
        })
      ) : (
        <p className="text-sm text-stone-400">הפעם לא זוהו הבדלים ברורים. זה טבעי בפרקי זמן קצרים, והשינויים מצטברים.</p>
      )}

      <div>
        <button
          type="button"
          onClick={share}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-400 px-4 py-2.5 text-sm font-extrabold text-stone-950 transition-colors hover:bg-emerald-300 active:scale-95"
        >
          <Share2 className="h-4 w-4" />
          שיתוף ההשוואה
        </button>
        {feedback && <p className="mt-2 text-xs font-semibold text-emerald-300">{feedback}</p>}
      </div>
    </section>
  );
}

function BeforeAfter({ previous, current }: { previous: Record<Pose, string>; current: Record<Pose, string> }) {
  const poses = (['front', 'side', 'back'] as Pose[]).filter((p) => previous[p] && current[p]);
  const [pose, setPose] = useState<Pose>(poses[0] ?? 'front');
  const [pos, setPos] = useState(50);
  if (!poses.length) return null;

  return (
    <div className="space-y-2">
      <div dir="ltr" className="relative mx-auto aspect-[3/4] w-full max-w-sm select-none overflow-hidden rounded-2xl bg-stone-950">
        <img src={previous[pose]} alt="תמונה קודמת" className="absolute inset-0 h-full w-full object-cover" />
        <img
          src={current[pose]}
          alt="תמונה נוכחית"
          className="absolute inset-0 h-full w-full object-cover"
          style={{ clipPath: `inset(0 0 0 ${pos}%)` }}
        />
        <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-white/80 shadow" style={{ left: `${pos}%` }}>
          <span className="absolute left-1/2 top-1/2 grid h-8 w-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-stone-950 shadow-lg">
            <GitCompareArrows className="h-4 w-4" />
          </span>
        </div>
        <span className="absolute left-2 top-2 rounded-md bg-stone-950/80 px-2 py-0.5 text-[11px] font-bold text-stone-300">קודם</span>
        <span className="absolute right-2 top-2 rounded-md bg-emerald-400/90 px-2 py-0.5 text-[11px] font-bold text-stone-950">עכשיו</span>
        <input
          type="range"
          min={0}
          max={100}
          value={pos}
          onChange={(e) => setPos(Number(e.target.value))}
          aria-label="השוואה בין התמונות"
          className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
        />
      </div>
      {poses.length > 1 && (
        <div className="flex justify-center gap-1.5">
          {poses.map((p) => (
            <button
              key={p}
              onClick={() => setPose(p)}
              className={`rounded-full px-3 py-1 text-xs font-bold transition-colors ${
                pose === p ? 'bg-stone-700 text-white' : 'bg-stone-800/60 text-stone-400 hover:text-stone-200'
              }`}
            >
              {POSE_LABELS[p]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
