import { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Ruler, ScanSearch } from 'lucide-react';
import type { AlignmentLine, MarkKind, Pose, PoseAnnotations } from '@/types';

type Props = {
  photos: Record<Pose, string>;
  annotations: PoseAnnotations[];
  alignmentNote?: string;
};

const POSE_LABELS: Record<Pose, string> = { front: 'חזית', side: 'צד', back: 'גב' };
const PART_LABELS: Record<AlignmentLine['part'], string> = { shoulders: 'כתפיים', hips: 'אגן', knees: 'ברכיים' };

const MARK_STYLES: Record<MarkKind, { color: string; label: string; hint: string; dot: string }> = {
  focus: { color: '#fb923c', label: 'לחיזוק', hint: 'אזור שכדאי לבנות ולחזק', dot: 'bg-orange-400' },
  improved: { color: '#38bdf8', label: 'השתפר', hint: 'שיפור שנראה לעומת התמונה הקודמת', dot: 'bg-sky-400' },
  recheck: { color: '#facc15', label: 'לבדיקה חוזרת', hint: 'תאורה, זווית, פאמפ או נוזלים עלולים להטעות', dot: 'bg-yellow-400' },
};

function tiltDegrees(line: AlignmentLine, ratio: number) {
  const dx = (line.b.x - line.a.x) * ratio;
  const dy = line.b.y - line.a.y;
  const deg = Math.abs((Math.atan2(dy, dx) * 180) / Math.PI);
  return deg > 90 ? 180 - deg : deg;
}

function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setSize({ w: entry.contentRect.width, h: entry.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

export default function PhotoAnnotations({ photos, annotations, alignmentNote }: Props) {
  const poses = (['front', 'side', 'back'] as Pose[]).filter((p) => photos[p]);
  const [pose, setPose] = useState<Pose>(poses[0] ?? 'front');
  const [showMarks, setShowMarks] = useState(true);
  const [showLines, setShowLines] = useState(true);
  const [active, setActive] = useState<number | null>(null);
  const [ratios, setRatios] = useState<Partial<Record<Pose, number>>>({});
  const [boxRef, size] = useSize<HTMLDivElement>();

  const current = annotations.find((a) => a.pose === pose);
  const marks = current?.marks ?? [];
  const lines = current?.alignment ?? [];
  // Alignment lines are optional — the AI only emits them when the body is
  // clearly visible, so most scans have none. When no pose has lines, hide
  // the toggle entirely instead of showing a dead disabled button.
  const hasAnyLines = annotations.some((a) => (a.alignment?.length ?? 0) > 0);
  const ratio = ratios[pose] ?? 3 / 4;
  const { w: W, h: H } = size;
  const kinds = (Object.keys(MARK_STYLES) as MarkKind[]).filter((k) => marks.some((m) => m.kind === k));

  const switchPose = (p: Pose) => {
    setPose(p);
    setActive(null);
  };
  const toggleActive = (i: number) => setActive((prev) => (prev === i ? null : i));

  return (
    <section className="animate-fade-up space-y-3 [animation-delay:100ms]">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-extrabold text-white">
          <ScanSearch className="h-5 w-5 text-sky-300" /> מה ה-AI ראה בתמונות
        </h2>
        <div className="flex gap-1.5">
          <ToggleButton on={showMarks} onClick={() => setShowMarks((v) => !v)} label="סימונים">
            {showMarks ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
          </ToggleButton>
          {hasAnyLines && (
            <ToggleButton on={showLines} onClick={() => setShowLines((v) => !v)} label="קווי יישור">
              <Ruler className="h-4 w-4" />
            </ToggleButton>
          )}
        </div>
      </div>

      <div className="flex gap-1 rounded-2xl border border-stone-800 bg-stone-900 p-1">
        {poses.map((p) => {
          const count = annotations.find((a) => a.pose === p)?.marks.length ?? 0;
          return (
            <button
              key={p}
              onClick={() => switchPose(p)}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-sm font-bold transition-colors ${
                pose === p ? 'bg-stone-800 text-white' : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              {POSE_LABELS[p]}
              {count > 0 && <span className="num rounded-full bg-stone-950/70 px-1.5 text-[11px] text-stone-300">{count}</span>}
            </button>
          );
        })}
      </div>

      <div
        ref={boxRef}
        dir="ltr"
        className="relative mx-auto w-full max-w-sm overflow-hidden rounded-3xl border border-stone-800 bg-stone-950"
        style={{ aspectRatio: ratio }}
        onClick={() => setActive(null)}
      >
        <img
          key={pose}
          src={photos[pose]}
          alt={`תמונת ${POSE_LABELS[pose]}`}
          className="animate-fade-in absolute inset-0 h-full w-full object-fill"
          onLoad={(e) => {
            const { naturalWidth: nw, naturalHeight: nh } = e.currentTarget;
            if (nw && nh) setRatios((r) => ({ ...r, [pose]: nw / nh }));
          }}
        />

        {W > 0 && H > 0 && (
          <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
            {showLines &&
              lines.map((l) => {
                const ax = l.a.x * W, ay = l.a.y * H, bx = l.b.x * W, by = l.b.y * H;
                const deg = tiltDegrees(l, ratio);
                const tone = deg < 2 ? '#34d399' : deg < 4 ? '#e7e5e4' : '#fbbf24';
                const mx = (ax + bx) / 2, my = Math.min(ay, by) - 12;
                return (
                  <g key={l.part} className="animate-fade-in">
                    <line x1={ax} y1={ay} x2={bx} y2={by} stroke={tone} strokeWidth={1.5} strokeOpacity={0.9} vectorEffect="non-scaling-stroke" />
                    <circle cx={ax} cy={ay} r={3.5} fill={tone} stroke="#0c0a09" strokeWidth={1} vectorEffect="non-scaling-stroke" />
                    <circle cx={bx} cy={by} r={3.5} fill={tone} stroke="#0c0a09" strokeWidth={1} vectorEffect="non-scaling-stroke" />
                    <rect x={mx - 30} y={my - 9} width={60} height={17} rx={8.5} fill="#0c0a09" fillOpacity={0.8} />
                    <text x={mx} y={my + 3.5} textAnchor="middle" fontSize={10.5} fontWeight={700} fill={tone} style={{ fontFamily: 'Manrope, sans-serif' }}>
                      {`${deg.toFixed(1)}° ${PART_LABELS[l.part]}`}
                    </text>
                  </g>
                );
              })}
            {showMarks &&
              marks.map((m, i) => {
                const s = MARK_STYLES[m.kind];
                const x = m.box.x * W, y = m.box.y * H, w = m.box.w * W, h = m.box.h * H;
                const dim = active !== null && active !== i;
                const strokeWidth = active === i ? 3 : 2;
                const common = {
                  fill: s.color,
                  fillOpacity: active === i ? 0.16 : 0.06,
                  stroke: s.color,
                  strokeWidth,
                  vectorEffect: 'non-scaling-stroke' as const,
                };
                return (
                  <g key={i} style={{ opacity: dim ? 0.25 : 1, transition: 'opacity 200ms' }}>
                    {m.kind === 'focus' ? (
                      <ellipse cx={x + w / 2} cy={y + h / 2} rx={w / 2} ry={h / 2} {...common} />
                    ) : (
                      <rect x={x} y={y} width={w} height={h} rx={Math.min(12, w / 4, h / 4)} {...common} strokeDasharray={m.kind === 'recheck' ? '6 5' : undefined} />
                    )}
                  </g>
                );
              })}
          </svg>
        )}

        {showMarks &&
          marks.map((m, i) => {
            const s = MARK_STYLES[m.kind];
            const dim = active !== null && active !== i;
            const flip = m.box.x + m.box.w / 2 > 0.6;
            return (
              <button
                key={`${pose}-${i}`}
                onClick={(e) => {
                  e.stopPropagation();
                  toggleActive(i);
                }}
                className="absolute z-10 flex -translate-x-1/2 -translate-y-1/2 items-center gap-1 transition-opacity"
                style={{ left: `${Math.min(0.94, Math.max(0.06, m.box.x + m.box.w / 2)) * 100}%`, top: `${Math.max(m.box.y, 0.035) * 100}%`, opacity: dim ? 0.35 : 1 }}
                aria-label={m.label}
              >
                <span
                  className={`grid h-6 w-6 place-items-center rounded-full text-[11px] font-extrabold text-stone-950 shadow-lg ring-2 ring-stone-950/70 transition-transform ${
                    active === i ? 'scale-125' : 'hover:scale-110'
                  }`}
                  style={{ background: s.color }}
                >
                  <span className="num">{i + 1}</span>
                </span>
                {active === i && (
                  <span
                    dir="rtl"
                    className={`animate-fade-in absolute top-1/2 -translate-y-1/2 whitespace-nowrap rounded-lg bg-stone-950/90 px-2 py-1 text-xs font-bold text-white ${
                      flip ? 'right-8' : 'left-8'
                    }`}
                  >
                    {m.label}
                  </span>
                )}
              </button>
            );
          })}
      </div>

      {marks.length > 0 ? (
        <ol className="space-y-1.5">
          {marks.map((m, i) => {
            const s = MARK_STYLES[m.kind];
            return (
              <li key={`${pose}-${i}`}>
                <button
                  onClick={() => toggleActive(i)}
                  className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-start transition-colors ${
                    active === i ? 'border-stone-600 bg-stone-800' : 'border-stone-800 bg-stone-900 hover:border-stone-700'
                  }`}
                >
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-extrabold text-stone-950" style={{ background: s.color }}>
                    <span className="num">{i + 1}</span>
                  </span>
                  <span className="min-w-0 flex-1 text-sm font-semibold text-white">{m.label}</span>
                  <span className="shrink-0 text-[11px] font-semibold" style={{ color: s.color }}>{s.label}</span>
                </button>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="rounded-xl border border-stone-800 bg-stone-900 px-3 py-2.5 text-sm text-stone-400">אין סימונים לתמונה הזו.</p>
      )}

      {kinds.length > 0 && (
        <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] text-stone-400">
          {kinds.map((k) => (
            <span key={k} className="inline-flex items-center gap-1.5">
              <span className={`h-2.5 w-2.5 rounded-full ${MARK_STYLES[k].dot}`} />
              <span className="font-bold text-stone-300">{MARK_STYLES[k].label}</span> · {MARK_STYLES[k].hint}
            </span>
          ))}
        </div>
      )}

      {alignmentNote && lines.length > 0 && showLines && (
        <p className="flex gap-2 rounded-xl border border-sky-400/20 bg-sky-400/5 px-3 py-2.5 text-xs text-sky-100">
          <Ruler className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-300" />
          {alignmentNote}
        </p>
      )}
    </section>
  );
}

function ToggleButton({ on, onClick, label, children }: { on: boolean; onClick: () => void; label: string; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      title={label}
      aria-pressed={on}
      className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition-colors ${
        on ? 'border-sky-400/30 bg-sky-400/10 text-sky-200' : 'border-stone-800 bg-stone-900 text-stone-400 hover:text-stone-200'
      }`}
    >
      {children}
      {label}
    </button>
  );
}
