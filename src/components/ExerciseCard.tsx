import { useState } from 'react';
import { AlertTriangle, ChevronDown, Dumbbell, ListOrdered, Play, Settings2, Target, Wind } from 'lucide-react';
import { CATEGORY_LABELS, DIFFICULTY_LABELS, type LibraryExercise } from '@/data/exercises';
import type { Experience } from '@/types';

type Section = 'setup' | 'execution' | 'breathing' | 'mistakes';

const SECTIONS: { id: Section; label: string; icon: typeof Play }[] = [
  { id: 'setup', label: 'הכנה', icon: Settings2 },
  { id: 'execution', label: 'ביצוע', icon: ListOrdered },
  { id: 'breathing', label: 'נשימה', icon: Wind },
  { id: 'mistakes', label: 'טעויות נפוצות', icon: AlertTriangle },
];

const DIFFICULTY_STYLES: Record<Experience, string> = {
  beginner: 'bg-emerald-400/10 text-emerald-300 ring-emerald-400/20',
  intermediate: 'bg-amber-400/10 text-amber-300 ring-amber-400/20',
  advanced: 'bg-rose-400/10 text-rose-300 ring-rose-400/20',
};

const DIFFICULTY_LEVEL: Record<Experience, number> = { beginner: 1, intermediate: 2, advanced: 3 };

type Props = {
  exercise: LibraryExercise;
  defaultOpen?: boolean;
};

export default function ExerciseCard({ exercise, defaultOpen = false }: Props) {
  const [open, setOpen] = useState(defaultOpen);
  const [section, setSection] = useState<Section>('setup');
  const items = exercise[section];
  const level = DIFFICULTY_LEVEL[exercise.difficulty];

  return (
    <article className="overflow-hidden rounded-3xl border border-stone-800 bg-stone-900 transition-colors hover:border-stone-700">
      <MediaSlot exercise={exercise} />

      <div className="p-5">
        <h3 className="text-xl font-extrabold text-white">{exercise.he}</h3>
        <p dir="ltr" lang="en" className="mt-0.5 text-end font-num text-sm font-semibold text-stone-500">
          {exercise.en}
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1 ${DIFFICULTY_STYLES[exercise.difficulty]}`}>
            <span className="flex gap-0.5" aria-hidden>
              {[1, 2, 3].map((n) => (
                <span key={n} className={`h-2.5 w-1 rounded-full ${n <= level ? 'bg-current' : 'bg-current opacity-25'}`} />
              ))}
            </span>
            {DIFFICULTY_LABELS[exercise.difficulty]}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-400/10 px-3 py-1 text-xs font-semibold text-sky-300 ring-1 ring-sky-400/20">
            <Target className="h-3.5 w-3.5" />
            {exercise.target}
          </span>
          <span className="inline-flex items-center rounded-full bg-stone-800 px-3 py-1 text-xs font-semibold text-stone-300">
            {CATEGORY_LABELS[exercise.category]}
          </span>
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-2xl bg-stone-950 p-3">
            <dt className="text-stone-500">טווח מומלץ</dt>
            <dd className="num mt-1 text-end text-base font-extrabold text-white">{exercise.prescription}</dd>
          </div>
          <div className="rounded-2xl bg-stone-950 p-3">
            <dt className="text-stone-500">ציוד</dt>
            <dd className="mt-1 font-semibold text-stone-200">{exercise.equipment}</dd>
          </div>
        </dl>
        {exercise.secondary.length > 0 && (
          <p className="mt-3 text-xs text-stone-500">
            שרירים משניים: <span className="text-stone-300">{exercise.secondary.join(' · ')}</span>
          </p>
        )}

        <button
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className={`mt-5 flex w-full items-center justify-between rounded-2xl px-4 py-3.5 text-sm font-extrabold transition-all active:scale-[0.99] ${
            open ? 'bg-emerald-400 text-stone-950' : 'bg-stone-800 text-white hover:bg-stone-700'
          }`}
        >
          הסבר טכני
          <ChevronDown className={`h-5 w-5 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
        </button>

        {open && (
          <div className="mt-3 animate-fade-up">
            <div role="tablist" className="grid grid-cols-4 gap-1 rounded-2xl bg-stone-950 p-1">
              {SECTIONS.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  role="tab"
                  aria-selected={section === id}
                  onClick={() => setSection(id)}
                  className={`flex flex-col items-center gap-1 rounded-xl px-1 py-2 text-[11px] font-semibold leading-tight transition-all ${
                    section === id
                      ? id === 'mistakes'
                        ? 'bg-rose-400/15 text-rose-200'
                        : 'bg-stone-800 text-white'
                      : 'text-stone-500 hover:text-stone-300'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </button>
              ))}
            </div>

            <ol key={section} role="tabpanel" className="mt-4 animate-fade-up space-y-3">
              {items.map((text, i) => (
                <li key={i} className="flex gap-3 text-sm leading-relaxed text-stone-300">
                  {section === 'mistakes' ? (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
                  ) : (
                    <span className="num grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-stone-800 text-xs font-extrabold text-emerald-300">
                      {i + 1}
                    </span>
                  )}
                  <span>{text}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </article>
  );
}

function MediaSlot({ exercise }: { exercise: LibraryExercise }) {
  const [playing, setPlaying] = useState(false);
  const media = exercise.media;

  if (media && playing) {
    return media.type === 'video' ? (
      <video src={media.url} className="aspect-video w-full bg-black object-cover" autoPlay loop muted playsInline controls />
    ) : (
      <img src={media.url} alt={`הדגמה: ${exercise.he}`} className="aspect-video w-full bg-black object-cover" />
    );
  }

  return (
    <div className="relative aspect-video w-full overflow-hidden bg-gradient-to-br from-stone-800 via-stone-900 to-emerald-950">
      <div className="absolute inset-0 opacity-[0.07] [background-image:radial-gradient(circle,white_1px,transparent_1px)] [background-size:16px_16px]" />
      <Dumbbell className="absolute -bottom-6 -start-6 h-40 w-40 -rotate-12 text-white/[0.04]" />
      <span className="absolute start-4 top-4 rounded-full bg-stone-950/70 px-2.5 py-1 text-[11px] font-semibold text-stone-300 backdrop-blur">
        סרטון / GIF
      </span>
      <button
        onClick={() => media && setPlaying(true)}
        disabled={!media}
        aria-label={media ? `ניגון הדגמה: ${exercise.he}` : 'סרטון הדגמה יתווסף בקרוב'}
        className="group absolute inset-0 flex flex-col items-center justify-center gap-3"
      >
        <span className="grid h-16 w-16 place-items-center rounded-full bg-white/10 ring-1 ring-white/20 backdrop-blur transition-all group-enabled:group-hover:scale-110 group-enabled:group-hover:bg-emerald-400 group-enabled:group-hover:text-stone-950">
          <Play className="h-7 w-7 translate-x-0.5 fill-current text-white group-enabled:group-hover:text-stone-950" />
        </span>
        <span className="text-xs font-semibold text-stone-400">{media ? 'צפייה בהדגמה' : 'סרטון הדגמה יתווסף בקרוב'}</span>
      </button>
    </div>
  );
}
