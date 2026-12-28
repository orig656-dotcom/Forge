import { useState } from 'react';
import { Award, Dumbbell, Flame, Footprints, Layers, Lock, Share2, Shield, Shuffle, Trophy, type LucideIcon } from 'lucide-react';
import NumText from '@/components/NumText';
import { Section } from '@/components/Section';
import type { Badge, PR } from '@/lib/achievements';
import { formatDate } from '@/lib/format';
import { shareResultLabel, shareText } from '@/lib/share';
import { formatLoad } from '@/lib/strength';
import type { Units } from '@/types';

const SHINE_CSS = `@keyframes badge-shine{0%{transform:translateX(-120%) skewX(-20deg)}60%,100%{transform:translateX(320%) skewX(-20deg)}}
.badge-shine{position:absolute;inset-block:0;left:0;width:40%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.14),transparent);animation:badge-shine 4.5s ease-in-out infinite;pointer-events:none}
@media (prefers-reduced-motion: reduce){.badge-shine{animation:none;display:none}}`;

const ICONS: Record<string, LucideIcon> = {
  'first-pr': Trophy,
  'working-up': Dumbbell,
  'cut-strength': Shield,
  block: Layers,
  variety: Shuffle,
  'ten-workouts': Flame,
  'first-run': Footprints,
};

const TONES: Record<Badge['tone'], { icon: string; ring: string; bar: string }> = {
  emerald: { icon: 'bg-emerald-400/15 text-emerald-300', ring: 'border-emerald-400/30', bar: 'bg-emerald-400' },
  amber: { icon: 'bg-amber-400/15 text-amber-300', ring: 'border-amber-400/30', bar: 'bg-amber-400' },
  sky: { icon: 'bg-sky-400/15 text-sky-300', ring: 'border-sky-400/30', bar: 'bg-sky-400' },
  rose: { icon: 'bg-rose-400/15 text-rose-300', ring: 'border-rose-400/30', bar: 'bg-rose-400' },
};

export function prLabel(pr: PR, units: Units) {
  return pr.loaded && pr.best.weightKg > 0 ? `${formatLoad(pr.best.weightKg, units)} × ${pr.best.reps}` : `${Math.round(pr.score)} חזרות`;
}

export function LatestPR({ prs, units }: { prs: PR[]; units: Units }) {
  const pr = prs[0];
  if (!pr) {
    return (
      <section className="rounded-2xl border border-dashed border-stone-800 p-4">
        <div className="flex items-center gap-3">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-amber-400/10 text-amber-300">
            <Trophy className="h-5 w-5" />
          </div>
          <div>
            <p className="font-extrabold text-white">השיא הבא מחכה</p>
            <p className="text-xs text-stone-400">כשתשפרו תרגיל לעומת כל האימונים הקודמים בו, השיא יופיע כאן.</p>
          </div>
        </div>
      </section>
    );
  }
  const gain = pr.previous > 0 ? Math.round(((pr.score - pr.previous) / pr.previous) * 100) : null;
  return (
    <section className="keep-dark relative overflow-hidden rounded-3xl border border-amber-400/30 bg-gradient-to-br from-amber-400/15 via-stone-900 to-stone-900 p-5">
      <style>{SHINE_CSS}</style>
      <span className="badge-shine" />
      <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
        <Trophy className="h-4 w-4" />
        שיא אישי אחרון
      </div>
      <p className="mt-3 truncate text-lg font-extrabold text-white">{pr.exercise}</p>
      <div className="mt-1 flex items-baseline justify-between gap-3">
        <p className="num text-3xl font-extrabold text-amber-100">{prLabel(pr, units)}</p>
        <span className="shrink-0 text-xs text-stone-400" style={{ unicodeBidi: 'isolate' }}>
          {formatDate(pr.date, { day: 'numeric', month: 'short' })}
        </span>
      </div>
      {gain !== null && gain > 0 && (
        <p className="mt-2 text-xs text-stone-400">
          <span className="num font-bold text-emerald-300">+{gain}%</span> לעומת השיא הקודם {pr.loaded ? '(הערכת 1RM)' : '(סך חזרות)'}
        </p>
      )}
    </section>
  );
}

export function RecentPRs({ prs, units }: { prs: PR[]; units: Units }) {
  if (prs.length < 2) return null;
  return (
    <Section
      title="שיאים אחרונים"
      action={
        <span className="text-xs text-stone-500">
          <span className="num">{prs.length}</span> סה"כ
        </span>
      }
    >
      <ul className="divide-y divide-stone-800">
        {prs.slice(0, 5).map((pr, i) => (
          <li key={pr.id} className="flex items-center gap-3 py-2.5 text-sm">
            <Award className={`h-4 w-4 shrink-0 ${i === 0 ? 'text-amber-300' : 'text-stone-600'}`} />
            <span className="min-w-0 flex-1 truncate font-semibold text-stone-200">{pr.exercise}</span>
            <span className="num shrink-0 font-bold text-white">{prLabel(pr, units)}</span>
            <span className="w-14 shrink-0 text-end text-xs text-stone-500" style={{ unicodeBidi: 'isolate' }}>
              {formatDate(pr.date, { day: 'numeric', month: 'short' })}
            </span>
          </li>
        ))}
      </ul>
    </Section>
  );
}

export default function Achievements({ badges }: { badges: Badge[] }) {
  const earned = badges.filter((b) => b.earned).length;
  const ordered = [...badges].sort((a, b) => Number(b.earned) - Number(a.earned) || b.progress - a.progress);
  const [shared, setShared] = useState<{ id: string; label: string } | null>(null);

  const shareBadge = async (badge: Badge) => {
    setShared({ id: badge.id, label: shareResultLabel(await shareText({ title: `הישג ב-Forge: ${badge.title}`, text: `הישג ב-Forge: ${badge.title} — ${badge.status}` })) });
  };
  return (
    <Section
      title="הישגים"
      action={
        <span className="text-xs text-stone-500">
          <span className="num">
            {earned}/{badges.length}
          </span>{' '}
          הושגו
        </span>
      }
    >
      <style>{SHINE_CSS}</style>
      <div className="grid grid-cols-2 gap-2.5">
        {ordered.map((b) => {
          const Icon = ICONS[b.id] ?? Award;
          const tone = TONES[b.tone];
          return (
            <div
              key={b.id}
              className={`relative overflow-hidden rounded-2xl border p-3.5 transition-all duration-300 ${
                b.earned ? `${tone.ring} bg-stone-950 hover:-translate-y-0.5` : 'border-stone-800 bg-stone-950/60 hover:border-stone-700'
              }`}
            >
              {b.earned && <span className="badge-shine" />}
              <div className="flex items-start justify-between">
                <div className={`grid h-9 w-9 place-items-center rounded-xl ${b.earned ? tone.icon : 'bg-stone-800 text-stone-500'}`}>
                  <Icon className="h-[18px] w-[18px]" />
                </div>
                {b.earned ? (
                  b.count ? <span className="num rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-extrabold text-white">×{b.count}</span> : null
                ) : (
                  <Lock className="h-3.5 w-3.5 text-stone-600" />
                )}
              </div>
              <p className={`mt-2.5 text-sm font-extrabold leading-tight ${b.earned ? 'text-white' : 'text-stone-300'}`}>{b.title}</p>
              <p className="mt-1 text-[11px] leading-snug text-stone-500">{b.earned ? <NumText text={b.status} /> : b.description}</p>
              {b.earned && (
                <div className="mt-2.5">
                  <button
                    type="button"
                    onClick={() => shareBadge(b)}
                    aria-label={`שיתוף ההישג ${b.title}`}
                    className="inline-flex items-center gap-1 rounded-full bg-stone-800 px-2.5 py-1 text-[11px] font-bold text-stone-300 transition-colors hover:bg-stone-700 hover:text-white"
                  >
                    <Share2 className="h-3 w-3" />
                    שיתוף
                  </button>
                  {shared?.id === b.id && <p className="mt-1 text-[11px] font-semibold text-emerald-300">{shared.label}</p>}
                </div>
              )}
              {!b.earned && (
                <>
                  <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-stone-800">
                    <div className={`h-full rounded-full transition-all duration-700 ${tone.bar}`} style={{ width: `${Math.max(3, b.progress * 100)}%` }} />
                  </div>
                  <p className="mt-1.5 text-[10px] text-stone-400">
                    <NumText text={b.status} />
                  </p>
                </>
              )}
            </div>
          );
        })}
      </div>
    </Section>
  );
}
