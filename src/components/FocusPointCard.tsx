import { Crosshair, Zap } from 'lucide-react';
import type { Analysis } from '@/types';

export default function FocusPointCard({ focus }: { focus: NonNullable<Analysis['focus_point']> }) {
  return (
    <section className="keep-dark animate-fade-up relative overflow-hidden rounded-3xl border border-orange-400/30 bg-gradient-to-br from-orange-400/15 via-stone-900 to-stone-900 p-5 [animation-delay:50ms]">
      <div className="pointer-events-none absolute -end-10 -top-10 h-32 w-32 rounded-full bg-orange-400/10 blur-2xl" />
      <p className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-orange-300">
        <Crosshair className="h-4 w-4" /> נקודת המיקוד שלכם עכשיו
      </p>
      <p className="mt-2 text-xl font-extrabold text-white">{focus.title}</p>
      {focus.why && <p className="mt-1.5 text-sm text-stone-300">{focus.why}</p>}
      {focus.action && (
        <div className="mt-4 flex gap-3 rounded-2xl bg-stone-950/60 p-3.5">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-orange-400 text-stone-950">
            <Zap className="h-4 w-4" />
          </span>
          <div>
            <p className="text-[11px] font-bold text-stone-400">הצעד הבא</p>
            <p className="text-sm font-semibold text-white">{focus.action}</p>
          </div>
        </div>
      )}
    </section>
  );
}
