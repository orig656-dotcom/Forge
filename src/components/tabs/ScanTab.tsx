import { useState } from 'react';
import { AlertCircle } from 'lucide-react';
import PhotoStep from '@/components/PhotoStep';
import AnalyzingView from '@/components/AnalyzingView';
import ResultsStep from '@/components/ResultsStep';
import CheckInHeader from '@/components/CheckInHeader';
import { analyzePhysique } from '@/lib/api';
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

function previousPayload(entry: LegacyEntry | undefined) {
  if (!entry) return undefined;
  const photos = POSES.map((pose) => {
    const match = /^data:image\/jpe?g;base64,(.+)$/.exec(entry.photos?.[pose] ?? '');
    return match && match[1].length <= MAX_BASE64 ? { pose, mediaType: 'image/jpeg' as const, data: match[1] } : null;
  });
  if (photos.some((p) => !p)) return undefined;
  return { date: entry.date, photos: photos as NonNullable<(typeof photos)[number]>[] };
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
  const [photos, setPhotos] = useState<Partial<Record<Pose, CapturedPhoto>>>({});
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [compared, setCompared] = useState<LegacyEntry | undefined>(undefined);
  const [error, setError] = useState('');

  const run = async () => {
    if (!photos.front || !photos.side || !photos.back) return;
    const prev = previousPayload(previousCheckIn) ? previousCheckIn : undefined;
    setCompared(prev);
    setPhase('loading');
    setError('');
    window.scrollTo({ top: 0 });
    try {
      const result = await analyzePhysique(profile, [photos.front, photos.side, photos.back], previousPayload(prev));
      setAnalysis(result);
      onAnalyzed(result);
      setPhase('results');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'משהו השתבש. נסו שוב.');
      setPhase('error');
    }
  };

  const restart = () => {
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

  if (phase === 'loading') return <AnalyzingView />;

  if (phase === 'error') {
    return (
      <div className="animate-fade-up space-y-6 py-8 text-center">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-red-500/10">
          <AlertCircle className="h-7 w-7 text-red-300" />
        </div>
        <div>
          <h2 className="text-2xl font-extrabold text-white">בואו ננסה שוב</h2>
          <p className="mt-2 text-stone-400">{error}</p>
        </div>
        <div className="space-y-3">
          <button onClick={run} className="btn-primary">ניסיון חוזר לניתוח</button>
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
      />
    );
  }

  return (
    <div className="space-y-4">
      <CheckInHeader {...headerProps} previousDate={previousCheckIn?.date} compact />
      <PhotoStep
        photos={photos}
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
    </div>
  );
}
