import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Dumbbell, Users, WifiOff } from 'lucide-react';
import PhotoStep from '@/components/PhotoStep';
import GuestScan from '@/components/GuestScan';
import { BTN_PRIMARY } from '@/components/Section';
import AnalyzingView from '@/components/AnalyzingView';
import ResultsStep from '@/components/ResultsStep';
import CheckInHeader from '@/components/CheckInHeader';
import { analyzePhysique, isAbortError } from '@/lib/api';
import type {
  ActivityLog,
  Analysis,
  CapturedPhoto,
  ExerciseLog,
  LegacyEntry,
  Pose,
  PoseAnnotations,
  Profile,
  WeightEntry,
  WorkoutLogEntry,
} from '@/types';

type Props = {
  profile: Profile;
  weights: WeightEntry[];
  workoutLog: WorkoutLogEntry[];
  exerciseLogs: ExerciseLog[];
  activities: ActivityLog[];
  previousCheckIn: LegacyEntry | undefined;
  onAnalyzed: (a: Analysis) => void;
  onSaveLegacy: (photos: Record<Pose, string>, summary: string, annotations?: PoseAnnotations[]) => Promise<void>;
  onBuildPlan: () => void;
};

type Phase = 'photos' | 'loading' | 'error' | 'results';

const POSES: Pose[] = ['front', 'side', 'back'];
const MAX_BASE64 = 2_000_000;
/** sessionStorage key holding the 3 compressed photos while an analysis is running. */
const SESSION_PHOTOS_KEY = 'forge.session-photos';

function previousPayload(entry: LegacyEntry | undefined) {
  if (!entry) return undefined;
  const photos = POSES.map((pose) => {
    const match = /^data:image\/jpe?g;base64,(.+)$/.exec(entry.photos?.[pose] ?? '');
    return match && match[1].length <= MAX_BASE64 ? { pose, mediaType: 'image/jpeg' as const, data: match[1] } : null;
  });
  if (photos.some((p) => !p)) return undefined;
  return { date: entry.date, photos: photos as NonNullable<(typeof photos)[number]>[] };
}

/** True when a previous check-in exists but at least one of its photos is too large to send. */
function previousTooLarge(entry: LegacyEntry | undefined): boolean {
  if (!entry) return false;
  return POSES.some((pose) => {
    const match = /^data:image\/jpe?g;base64,(.+)$/.exec(entry.photos?.[pose] ?? '');
    return !match || match[1].length > MAX_BASE64;
  });
}

type StoredPhoto = Pick<CapturedPhoto, 'pose' | 'mediaType' | 'data'>;

function persistSessionPhotos(photos: Partial<Record<Pose, CapturedPhoto>>): void {
  try {
    const stored: Partial<Record<Pose, StoredPhoto>> = {};
    for (const pose of POSES) {
      const p = photos[pose];
      if (p) stored[pose] = { pose: p.pose, mediaType: p.mediaType, data: p.data };
    }
    sessionStorage.setItem(SESSION_PHOTOS_KEY, JSON.stringify(stored));
  } catch {
    // sessionStorage full or unavailable — the in-memory photos still work for this run.
  }
}

function restoreSessionPhotos(): Partial<Record<Pose, CapturedPhoto>> {
  try {
    const raw = sessionStorage.getItem(SESSION_PHOTOS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Partial<Record<Pose, StoredPhoto>>;
    const out: Partial<Record<Pose, CapturedPhoto>> = {};
    for (const pose of POSES) {
      const p = parsed[pose];
      if (p && typeof p.data === 'string' && p.data) {
        out[pose] = { pose, mediaType: 'image/jpeg', data: p.data, previewUrl: `data:image/jpeg;base64,${p.data}` };
      }
    }
    return out;
  } catch {
    return {};
  }
}

function clearSessionPhotos(): void {
  try {
    sessionStorage.removeItem(SESSION_PHOTOS_KEY);
  } catch {
    // Nothing to do — the key is best-effort.
  }
}

export default function ScanTab({
  profile,
  weights,
  workoutLog,
  exerciseLogs,
  activities,
  previousCheckIn,
  onAnalyzed,
  onSaveLegacy,
  onBuildPlan,
}: Props) {
  const [phase, setPhase] = useState<Phase>('photos');
  /** 'guest' opens the one-time friend scan, 'guest-plan' the one-time friend plan — separate flows that never touch the user's own data. */
  const [mode, setMode] = useState<'own' | 'guest' | 'guest-plan'>('own');
  // Restore photos captured before a refresh interrupted an analysis.
  const [photos, setPhotos] = useState<Partial<Record<Pose, CapturedPhoto>>>(() => restoreSessionPhotos());
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [compared, setCompared] = useState<LegacyEntry | undefined>(undefined);
  const [error, setError] = useState('');
  const [online, setOnline] = useState(() => navigator.onLine);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Warn before leaving while an analysis is in flight.
  useEffect(() => {
    if (phase !== 'loading') return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [phase]);

  const run = async () => {
    if (!photos.front || !photos.side || !photos.back) return;
    if (!navigator.onLine) {
      setError('אין חיבור לאינטרנט — הניתוח דורש רשת. נסו שוב כשהחיבור יחזור.');
      setPhase('error');
      return;
    }
    const prev = previousPayload(previousCheckIn) ? previousCheckIn : undefined;
    setCompared(prev);
    setPhase('loading');
    setError('');
    persistSessionPhotos(photos);
    window.scrollTo({ top: 0 });
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const result = await analyzePhysique(
        profile,
        [photos.front, photos.side, photos.back],
        previousPayload(prev),
        { signal: controller.signal },
      );
      clearSessionPhotos();
      setAnalysis(result);
      onAnalyzed(result);
      setPhase('results');
    } catch (e) {
      if (isAbortError(e)) {
        // User cancelled — back to the photos, which are still in state.
        setPhase('photos');
        return;
      }
      setError(e instanceof Error ? e.message : 'משהו השתבש. נסו שוב.');
      setPhase('error');
    } finally {
      abortRef.current = null;
    }
  };

  const cancel = () => {
    abortRef.current?.abort();
  };

  const restart = () => {
    clearSessionPhotos();
    setPhotos({});
    setAnalysis(null);
    setCompared(undefined);
    setPhase('photos');
    window.scrollTo({ top: 0 });
  };

  const currentUrls =
    photos.front && photos.side && photos.back
      ? { front: photos.front.previewUrl, side: photos.side.previewUrl, back: photos.back.previewUrl }
      : null;

  const save = async () => {
    if (!currentUrls || !analysis) return;
    await onSaveLegacy(currentUrls, analysis.summary, analysis.annotations);
  };

  const headerProps = { profile, weights, workoutLog, exerciseLogs, activities };
  const prevUnavailable = previousTooLarge(previousCheckIn);

  // One-time friend scan: its own screen, its own state — nothing of it
  // reaches the user's profile, plan, check-ins or history.
  if (mode === 'guest') return <GuestScan onExit={() => setMode('own')} />;
  // One-time friend plan, without a scan first: same privacy model.
  if (mode === 'guest-plan') return <GuestScan startMode="plan" onExit={() => setMode('own')} />;

  if (phase === 'loading') return <AnalyzingView onCancel={cancel} />;

  if (phase === 'error') {
    return (
      <div className="animate-fade-up space-y-4 py-8 text-center">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-red-500/10">
          <AlertCircle className="h-7 w-7 text-red-300" />
        </div>
        <div>
          <h2 className="text-2xl font-extrabold text-white">בואו ננסה שוב</h2>
          <p className="mt-2 text-stone-400">{error}</p>
        </div>
        <div className="space-y-3">
          <button onClick={run} disabled={!online} className={BTN_PRIMARY}>
            ניסיון חוזר לניתוח
          </button>
          {!online && (
            <p className="flex items-center justify-center gap-1.5 text-sm font-semibold text-stone-400">
              <WifiOff className="h-4 w-4" />
              אין חיבור לאינטרנט — הניתוח דורש רשת
            </p>
          )}
          <button
            onClick={() => setPhase('photos')}
            className="w-full py-3 text-sm font-semibold text-stone-400 transition-colors hover:text-white"
          >
            החלפת תמונות
          </button>
        </div>
      </div>
    );
  }

  if (phase === 'results' && analysis) {
    return (
      <ResultsStep
        analysis={analysis}
        header={<CheckInHeader {...headerProps} previousDate={compared?.date} />}
        photos={currentUrls}
        previous={compared}
        canSave={!!currentUrls}
        onSave={save}
        onBuildPlan={onBuildPlan}
        onRestart={restart}
        currentWeightKg={profile.weightKg}
      />
    );
  }

  return (
    <div className="space-y-4">
      <CheckInHeader {...headerProps} previousDate={previousCheckIn?.date} compact />
      {!online && (
        <p className="flex items-center gap-2 rounded-2xl border border-stone-700 bg-stone-900 px-4 py-3 text-sm font-semibold text-stone-300">
          <WifiOff className="h-4 w-4 shrink-0" />
          אין חיבור לאינטרנט — הניתוח דורש רשת
        </p>
      )}
      {prevUnavailable && (
        <p className="rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm font-semibold text-amber-200">
          לא הצלחנו לטעון את הצ׳ק-אין הקודם להשוואה
        </p>
      )}
      <PhotoStep
        photos={photos}
        disabled={!online}
        onChange={(pose, photo) =>
          setPhotos((prev) => {
            const next = { ...prev };
            if (photo) next[pose] = photo;
            else delete next[pose];
            return next;
          })
        }
        onSubmit={run}
      />
      <div className="rounded-3xl border border-sky-400/30 bg-sky-400/5 p-5">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-sky-400/15 text-sky-300">
            <Users className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-extrabold text-white">סריקה חד-פעמית של חבר</p>
            <p className="mt-0.5 text-sm text-stone-400">סורקים חבר פעם אחת — התוצאה לא נשמרת אצלכם, והתמונות שלו לא נשמרות.</p>
          </div>
        </div>
        <button
          onClick={() => setMode('guest')}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-sky-400 px-6 py-3 text-sm font-extrabold text-stone-950 transition-all hover:bg-sky-300 active:scale-[0.98]"
        >
          <Users className="h-5 w-5" /> סריקת חבר חד-פעמית
        </button>
        <button
          onClick={() => setMode('guest-plan')}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl border border-sky-400/50 bg-sky-400/10 px-6 py-3 text-sm font-extrabold text-sky-200 transition-all hover:bg-sky-400/20 active:scale-[0.98]"
        >
          <Dumbbell className="h-5 w-5" /> תוכנית אימון לחבר — בלי סריקה
        </button>
        <p className="mt-3 text-center text-xs text-stone-500">גם התוכנית חד-פעמית: הפרטים והתוכנית לא נשמרים אצלכם.</p>
      </div>
    </div>
  );
}
