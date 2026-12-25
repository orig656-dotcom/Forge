import { useId } from 'react';
import { formatDate } from '@/lib/format';

type Point = { date: string; value: number };

export function LineChart({
  points,
  format,
  emptyText = 'תעדו לפחות שתי שקילות כדי לראות את המגמה',
}: {
  points: Point[];
  format: (v: number) => string;
  emptyText?: string;
}) {
  const gradientId = `fill${useId().replace(/:/g, '')}`;
  const W = 320;
  const H = 140;
  const PAD = { top: 16, right: 12, bottom: 24, left: 12 };

  if (points.length < 2) {
    return (
      <div className="grid h-36 place-items-center rounded-2xl border border-dashed border-stone-800 text-center text-sm text-stone-500">
        {emptyText}
      </div>
    );
  }

  const values = points.map((p) => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const x = (i: number) => PAD.left + (i / (points.length - 1)) * (W - PAD.left - PAD.right);
  const y = (v: number) => PAD.top + (1 - (v - min) / span) * (H - PAD.top - PAD.bottom);
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
  const area = `${line} L${x(points.length - 1)},${H - PAD.bottom} L${x(0)},${H - PAD.bottom} Z`;
  const last = points[points.length - 1];

  return (
    <svg style={{ direction: 'ltr' }} viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="גרף מגמה">
      <defs>
        <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#34d399" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#34d399" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0, 0.5, 1].map((t) => (
        <line key={t} x1={PAD.left} x2={W - PAD.right} y1={PAD.top + t * (H - PAD.top - PAD.bottom)} y2={PAD.top + t * (H - PAD.top - PAD.bottom)} stroke="#292524" strokeDasharray="3 4" />
      ))}
      <path d={area} fill={`url(#${gradientId})`} />
      <path d={line} fill="none" stroke="#34d399" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      {points.map((p, i) => (
        <circle key={i} cx={x(i)} cy={y(p.value)} r={i === points.length - 1 ? 4.5 : 2.5} fill={i === points.length - 1 ? '#34d399' : '#0c0a09'} stroke="#34d399" strokeWidth="2" />
      ))}
      <text x={PAD.left} y={H - 6} fill="#78716c" fontSize="10" style={{ unicodeBidi: 'isolate' }}>{formatDate(points[0].date, { day: 'numeric', month: 'short' })}</text>
      <text x={W - PAD.right} y={H - 6} fill="#78716c" fontSize="10" textAnchor="end" style={{ unicodeBidi: 'isolate' }}>{formatDate(last.date, { day: 'numeric', month: 'short' })}</text>
      <text x={W - PAD.right} y={Math.max(12, y(last.value) - 10)} fill="#ecfdf5" fontSize="11" fontWeight="700" textAnchor="end" className="num" style={{ direction: 'ltr', unicodeBidi: 'isolate' }}>{format(last.value)}</text>
    </svg>
  );
}

export function BarChart({ bars }: { bars: { label: string; value: number; current?: boolean }[] }) {
  const max = Math.max(1, ...bars.map((b) => b.value));
  return (
    <div dir="ltr" className="flex h-36 items-end gap-2" role="img" aria-label="גרף אימונים בשבוע">
      {bars.map((b, i) => (
        <div key={i} className="flex flex-1 flex-col items-center gap-1.5">
          <span className="num text-[10px] font-extrabold text-stone-400">{b.value || ''}</span>
          <div className="flex h-24 w-full items-end">
            <div
              className={`w-full rounded-t-lg transition-all duration-700 ${b.current ? 'bg-amber-400' : 'bg-emerald-400/70'}`}
              style={{ height: b.value ? `${(b.value / max) * 100}%` : '4px', opacity: b.value ? 1 : 0.25 }}
            />
          </div>
          <span className={`num text-[10px] ${b.current ? 'font-extrabold text-amber-300' : 'text-stone-500'}`}>{b.label}</span>
        </div>
      ))}
    </div>
  );
}
