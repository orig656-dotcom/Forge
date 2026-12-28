import { useEffect, useId, useState } from 'react';
import { AlertTriangle, ChevronDown, Dumbbell, ExternalLink, ListOrdered, Lock, Play, Settings2, Target, Wind } from 'lucide-react';
import { CATEGORY_LABELS, DIFFICULTY_LABELS, type LibraryExercise } from '@/data/exercises';
import { parseYouTubeUrl, youtubeEmbedUrl, youtubeThumbnailUrl, type YouTubeLink } from '@/lib/youtube';
import { announceVideoPlay, useStopVideoOnOtherPlay } from '@/lib/videoPlayback';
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
  /** When true (library only — never from a plan), the card is dimmed and the technique detail stays closed. */
  locked?: boolean;
  /** The user's current level, shown on a locked card. */
  currentLevel?: number;
};

export default function ExerciseCard({ exercise, defaultOpen = false, locked = false, currentLevel = 1 }: Props) {
  const [open, setOpen] = useState(defaultOpen);
  const [section, setSection] = useState<Section>('setup');
  const [showLockedMessage, setShowLockedMessage] = useState(false);
  const items = exercise[section];
  const level = DIFFICULTY_LEVEL[exercise.difficulty];
  const unlockLevel = exercise.unlockLevel ?? 1;
  /** Real video (embeddable) vs. a YouTube search link — labelled honestly below. */
  const ytLink: YouTubeLink | null = exercise.videoUrl ? parseYouTubeUrl(exercise.videoUrl) : null;

  return (
    <article className={`overflow-hidden rounded-3xl border border-stone-800 bg-stone-900 transition-colors hover:border-stone-700 ${locked ? 'opacity-60' : ''}`}>
      <MediaSlot exercise={exercise} ytLink={ytLink} locked={locked} unlockLevel={unlockLevel} />

      <div className="p-5">
        <h3 className="text-xl font-extrabold text-white">{exercise.he}</h3>
        <p dir="ltr" lang="en" className="mt-0.5 text-end font-num text-sm font-semibold text-stone-500">
          {exercise.en}
        </p>

        {locked && (
          <p className="mt-3 flex flex-wrap items-center gap-2 text-sm font-bold text-amber-300">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/10 px-3 py-1 text-xs font-extrabold ring-1 ring-amber-400/30">
              <Lock className="h-3.5 w-3.5" />
              נפתח ברמה {unlockLevel}
            </span>
            <span className="text-xs font-semibold text-stone-400">הרמה הנוכחית שלך: רמה {currentLevel}</span>
          </p>
        )}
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

        {!locked && exercise.videoUrl && (
          <a
            href={exercise.videoUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-stone-800 px-3 py-1.5 text-xs font-bold text-stone-200 transition-colors hover:bg-stone-700"
          >
            {ytLink?.kind === 'search' ? (
              <>
                <ExternalLink className="h-3.5 w-3.5" /> חיפוש הדגמה ביוטיוב
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" /> פתיחה ביוטיוב
              </>
            )}
          </a>
        )}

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
          onClick={() => (locked ? setShowLockedMessage((v) => !v) : setOpen((v) => !v))}
          aria-expanded={locked ? showLockedMessage : open}
          className={`mt-5 flex w-full items-center justify-between rounded-2xl px-4 py-3.5 text-sm font-extrabold transition-all active:scale-[0.99] ${
            locked
              ? 'bg-stone-800 text-stone-300 hover:bg-stone-700'
              : open
                ? 'bg-emerald-400 text-stone-950'
                : 'bg-stone-800 text-white hover:bg-stone-700'
          }`}
        >
          {locked ? (
            <>
              <span className="inline-flex items-center gap-2">
                <Lock className="h-4 w-4" />
                נעול — נפתח ברמה {unlockLevel}
              </span>
              <ChevronDown className={`h-5 w-5 transition-transform duration-300 ${showLockedMessage ? 'rotate-180' : ''}`} />
            </>
          ) : (
            <>
              הסבר טכני
              <ChevronDown className={`h-5 w-5 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
            </>
          )}
        </button>

        {locked && showLockedMessage && (
          <div className="mt-3 animate-fade-up rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4 text-sm leading-relaxed text-amber-200">
            <p className="font-extrabold">התרגיל הזה נפתח ברמה {unlockLevel}</p>
            <p className="mt-1">
              הרמה הנוכחית שלך היא רמה {currentLevel}. המשיכו להשלים את המשימות היומיות כדי לצבור XP ולעלות רמה — התרגיל ייפתח
              אוטומטית כשתגיעו לרמה {unlockLevel}.
            </p>
          </div>
        )}

        {!locked && open && (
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

function MediaSlot({
  exercise,
  ytLink,
  locked = false,
  unlockLevel = 1,
}: {
  exercise: LibraryExercise;
  ytLink: YouTubeLink | null;
  locked?: boolean;
  unlockLevel?: number;
}) {
  const [playing, setPlaying] = useState(false);
  const [thumbFailed, setThumbFailed] = useState(false);
  const media = exercise.media;
  // Unique per mounted card: two cards for the same exercise (library list +
  // detail sheet) must not silence each other by sharing an id.
  const instanceId = useId();
  // A video started anywhere else in the app stops this one, so only one
  // demo plays at a time — an iframe keeps its audio running while mounted.
  useStopVideoOnOtherPlay(instanceId, () => setPlaying(false));
  // A card instance reused for a different exercise must not keep playing.
  useEffect(() => {
    setPlaying(false);
  }, [exercise.id]);
  const startPlaying = () => {
    announceVideoPlay(instanceId);
    setPlaying(true);
  };

  if (!locked && media && playing) {
    return media.type === 'video' ? (
      <video src={media.url} className="aspect-video w-full bg-black object-cover" autoPlay loop muted playsInline controls />
    ) : (
      <img src={media.url} alt={`הדגמה: ${exercise.he}`} className="aspect-video w-full bg-black object-cover" />
    );
  }

  // Real YouTube video: the iframe is rendered only after the user taps play
  // (lazy, no autoplay). Before that, a thumbnail + play button is shown.
  if (!locked && !media && ytLink?.kind === 'video' && playing) {
    return (
      <iframe
        src={youtubeEmbedUrl(ytLink.id)}
        title={`הדגמת וידאו: ${exercise.he}`}
        className="aspect-video w-full bg-black"
        loading="lazy"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
      />
    );
  }

  return (
    <div className="keep-dark relative aspect-video w-full overflow-hidden bg-gradient-to-br from-stone-800 via-stone-900 to-emerald-950">
      <div className="absolute inset-0 opacity-[0.07] [background-image:radial-gradient(circle,white_1px,transparent_1px)] [background-size:16px_16px]" />
      <Dumbbell className="absolute -bottom-6 -start-6 h-40 w-40 -rotate-12 text-white/[0.04]" />
      {locked ? (
        <>
          <span className="absolute start-4 top-4 rounded-full bg-stone-950/70 px-2.5 py-1 text-[11px] font-semibold text-amber-300 backdrop-blur">
            נעול · נפתח ברמה {unlockLevel}
          </span>
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
            <span className="grid h-16 w-16 place-items-center rounded-full bg-white/10 ring-1 ring-white/20 backdrop-blur">
              <Lock className="h-7 w-7 text-amber-300" />
            </span>
            <span className="text-xs font-semibold text-stone-400">ההדגמה תיפתח עם התרגיל</span>
          </div>
        </>
      ) : (
        <>
          <span className="absolute start-4 top-4 z-10 rounded-full bg-stone-950/70 px-2.5 py-1 text-[11px] font-semibold text-stone-300 backdrop-blur">
            {media ? 'סרטון / GIF' : ytLink?.kind === 'video' ? 'סרטון הדגמה' : 'הדגמה ב-YouTube'}
          </span>
          {media ? (
            <button
              onClick={startPlaying}
              aria-label={`ניגון הדגמה: ${exercise.he}`}
              className="group absolute inset-0 flex flex-col items-center justify-center gap-3"
            >
              <span className="grid h-16 w-16 place-items-center rounded-full bg-white/10 ring-1 ring-white/20 backdrop-blur transition-all group-hover:scale-110 group-hover:bg-emerald-400 group-hover:text-stone-950">
                <Play className="h-7 w-7 translate-x-0.5 fill-current text-white group-hover:text-stone-950" />
              </span>
              <span className="text-xs font-semibold text-stone-400">צפייה בהדגמה</span>
            </button>
          ) : ytLink?.kind === 'video' && !thumbFailed ? (
            <button
              onClick={startPlaying}
              aria-label={`ניגון הדגמת וידאו: ${exercise.he}`}
              className="group absolute inset-0 flex flex-col items-center justify-center gap-3"
            >
              <img
                src={youtubeThumbnailUrl(ytLink.id)}
                alt=""
                loading="lazy"
                onError={() => setThumbFailed(true)}
                className="absolute inset-0 h-full w-full object-cover"
              />
              <span className="absolute inset-0 bg-black/20 transition-colors group-hover:bg-black/10" />
              <span className="relative grid h-16 w-16 place-items-center rounded-full bg-white/10 ring-1 ring-white/20 backdrop-blur transition-all group-hover:scale-110 group-hover:bg-emerald-400 group-hover:text-stone-950">
                <Play className="h-7 w-7 translate-x-0.5 fill-current text-white group-hover:text-stone-950" />
              </span>
              <span className="relative text-xs font-semibold text-white drop-shadow">צפייה בסרטון ההדגמה</span>
            </button>
          ) : ytLink?.kind === 'video' ? (
            // Thumbnail failed to load: fall back to the plain play button
            // instead of a broken-image icon.
            <button
              onClick={startPlaying}
              aria-label={`ניגון הדגמת וידאו: ${exercise.he}`}
              className="group absolute inset-0 flex flex-col items-center justify-center gap-3"
            >
              <span className="grid h-16 w-16 place-items-center rounded-full bg-white/10 ring-1 ring-white/20 backdrop-blur transition-all group-hover:scale-110 group-hover:bg-emerald-400 group-hover:text-stone-950">
                <Play className="h-7 w-7 translate-x-0.5 fill-current text-white group-hover:text-stone-950" />
              </span>
              <span className="text-xs font-semibold text-stone-400">צפייה בסרטון ההדגמה</span>
            </button>
          ) : exercise.videoUrl ? (
            <a
              href={exercise.videoUrl}
              target="_blank"
              rel="noreferrer"
              aria-label={`חיפוש הדגמה ביוטיוב: ${exercise.he}`}
              className="group absolute inset-0 flex flex-col items-center justify-center gap-3"
            >
              <span className="grid h-16 w-16 place-items-center rounded-full bg-white/10 ring-1 ring-white/20 backdrop-blur transition-all group-hover:scale-110 group-hover:bg-emerald-400 group-hover:text-stone-950">
                <Play className="h-7 w-7 translate-x-0.5 fill-current text-white group-hover:text-stone-950" />
              </span>
              <span className="text-xs font-semibold text-stone-400">חיפוש הדגמה ביוטיוב</span>
            </a>
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
              <span className="grid h-16 w-16 place-items-center rounded-full bg-white/10 ring-1 ring-white/20 backdrop-blur">
                <Play className="h-7 w-7 translate-x-0.5 fill-current text-white" />
              </span>
              <span className="text-xs font-semibold text-stone-400">אין הדגמה זמינה</span>
            </div>
          )}
        </>
      )}
    </div>
  );
}
