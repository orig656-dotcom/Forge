import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Dumbbell, Share2, Trash2, Users, WifiOff } from 'lucide-react';
import PhotoStep from '@/components/PhotoStep';
import ProfileStep from '@/components/ProfileStep';
import GuestPlan from '@/components/GuestPlan';
import { BTN_PRIMARY } from '@/components/Section';
import AnalyzingView from '@/components/AnalyzingView';
import ResultsStep from '@/components/ResultsStep';
import { analyzePhysique, isAbortError } from '@/lib/api';
import { buildGuestShareText } from '@/lib/guestScan';
import { shareResultLabel, shareText } from '@/lib/share';
import type { Analysis, CapturedPhoto, Pose, Profile } from '@/types';

type Props = {
  /** Back to the user's own scan. Unmounting this component drops all guest data. */
  onExit: () => void;
  /**
   * 'scan' (default): details → photos → analysis → result, with a plan
   * button on the result. 'plan': details → plan preferences → plan,
   * skipping photos and analysis entirely.
   */
  startMode?: 'scan' | 'plan';
};

type Step = 'details' | 'photos' | 'loading' | 'error' | 'results' | 'plan';

const POSES: Pose[] = ['front', 'side', 'back'];

/**
 * One-time scan of a friend's body.
 *
 * Everything here lives ONLY in useState: the friend's details, the three
 * photos and the result. Nothing is written to localStorage or sessionStorage,
 * nothing is synced, and nothing touches the user's profile, plan, check-ins,
 * Legacy or program history. Leaving this screen (or deleting the result)
 * discards everything. The only thing that leaves the device is the analysis
 * request itself, via the existing analyzePhysique call.
 */
export default function GuestScan({ onExit, startMode = 'scan' }: Props) {
  const [step, setStep] = useState<Step>('details');
  const [guestProfile, setGuestProfile] = useState<Profile | null>(null);
  const [photos, setPhotos] = useState<Partial<Record<Pose, CapturedPhoto>>>({});
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [error, setError] = useState('');
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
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
    if (step !== 'loading') return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [step]);

  const run = async () => {
    if (!guestProfile || !photos.front || !photos.side || !photos.back) return;
    if (!navigator.onLine) {
      setError('אין חיבור לאינטרנט — הניתוח דורש רשת. נסו שוב כשהחיבור יחזור.');
      setStep('error');
      return;
    }
    setStep('loading');
    setError('');
    window.scrollTo({ top: 0 });
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const result = await analyzePhysique(guestProfile, [photos.front, photos.side, photos.back], undefined, {
        signal: controller.signal,
      });
      setAnalysis(result);
      setStep('results');
    } catch (e) {
      if (isAbortError(e)) {
        // User cancelled — back to the photos, which are still in state.
        setStep('photos');
        return;
      }
      setError(e instanceof Error ? e.message : 'משהו השתבש. נסו שוב.');
      setStep('error');
    } finally {
      abortRef.current = null;
    }
  };

  const cancel = () => {
    abortRef.current?.abort();
  };

  const restart = () => {
    setGuestProfile(null);
    setPhotos({});
    setAnalysis(null);
    setShareFeedback(null);
    setStep('details');
    window.scrollTo({ top: 0 });
  };

  const share = async () => {
    if (!analysis) return;
    setShareFeedback(shareResultLabel(await shareText({ title: 'ניתוח גוף חד-פעמי ב-Forge', text: buildGuestShareText(analysis) })));
  };

  const currentUrls =
    photos.front && photos.side && photos.back
      ? { front: photos.front.previewUrl, side: photos.side.previewUrl, back: photos.back.previewUrl }
      : null;

  if (step === 'loading') return <AnalyzingView onCancel={cancel} />;

  if (step === 'error') {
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
            onClick={() => setStep('photos')}
            className="w-full py-3 text-sm font-semibold text-stone-400 transition-colors hover:text-white"
          >
            החלפת תמונות
          </button>
        </div>
      </div>
    );
  }

  if (step === 'plan' && guestProfile) {
    return (
      <GuestPlan
        profile={guestProfile}
        analysis={analysis}
        onBack={() => setStep(startMode === 'plan' ? 'details' : 'results')}
        onExit={onExit}
      />
    );
  }

  if (step === 'results' && analysis) {
    return (
      <div className="space-y-4">
        <p className="rounded-2xl border border-sky-400/30 bg-sky-400/5 px-4 py-3 text-sm font-semibold text-sky-200">
          תוצאה חד-פעמית של החבר — היא לא נשמרה אצלכם, והתמונות שלו לא נשמרו.
        </p>
        <ResultsStep
          analysis={analysis}
          photos={currentUrls}
          canSave={false}
          onSave={async () => {}}
          guest
          onRestart={restart}
          restartLabel="סריקת חבר חדשה"
        />
        <div className="space-y-3">
          <button
            onClick={() => setStep('plan')}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-sky-400 px-6 py-3.5 text-sm font-extrabold text-stone-950 transition-all hover:bg-sky-300 active:scale-[0.98]"
          >
            <Dumbbell className="h-5 w-5" /> בניית תוכנית אימון לחבר
          </button>
          <button onClick={share} className={BTN_PRIMARY}>
            <Share2 className="h-5 w-5" /> שתפו את התוצאה עם החבר
          </button>
          {shareFeedback && <p className="text-center text-sm font-semibold text-emerald-300">{shareFeedback}</p>}
          <button
            onClick={onExit}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-red-500/40 bg-red-500/10 px-6 py-3.5 text-sm font-extrabold text-red-300 transition-all hover:bg-red-500/20 active:scale-[0.98]"
          >
            <Trash2 className="h-5 w-5" /> מחיקת התוצאה
          </button>
          <p className="text-center text-xs text-stone-500">התוצאה והתמונות קיימות רק במסך הזה. יציאה מהמסך מוחקת אותן.</p>
        </div>
      </div>
    );
  }

  if (step === 'photos') {
    return (
      <div className="space-y-4">
        <p className="rounded-2xl border border-sky-400/30 bg-sky-400/5 px-4 py-3 text-sm font-semibold text-sky-200">
          אלו תמונות של החבר — הן נשלחות לניתוח ולא יישמרו אחר כך.
        </p>
        {!online && (
          <p className="flex items-center gap-2 rounded-2xl border border-stone-700 bg-stone-900 px-4 py-3 text-sm font-semibold text-stone-300">
            <WifiOff className="h-4 w-4 shrink-0" />
            אין חיבור לאינטרנט — הניתוח דורש רשת
          </p>
        )}
        <PhotoStep
          photos={photos}
          disabled={!online}
          title="צילומי החבר"
          submitLabel="נתחו את גוף החבר"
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
        <button
          onClick={() => setStep('details')}
          className="w-full py-3 text-sm font-semibold text-stone-400 transition-colors hover:text-white"
        >
          חזרה לפרטי החבר
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {startMode === 'plan' ? (
        <div className="rounded-2xl border border-sky-400/40 bg-sky-400/10 px-4 py-3 text-sm font-semibold text-sky-200">
          תוכנית אימון חד-פעמית לחבר — בלי סריקה. הפרטים והתוכנית לא נשמרים: לא במכשיר, לא בענן, ולא בתוכנית שלכם.
        </div>
      ) : (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm font-semibold text-amber-200">
          סריקה חד-פעמית של חבר — ודאו שהחבר מסכים. שלוש התמונות נשלחות לניתוח בינה מלאכותית ונמחקות מיד אחר כך: לא נשמרות במכשיר, לא בענן, ולא בתוכנית שלכם.
        </div>
      )}
      <ProfileStep
        initial={guestProfile}
        title={startMode === 'plan' ? 'תוכנית אימון לחבר' : 'סריקה חד-פעמית של חבר'}
        subtitle={
          startMode === 'plan'
            ? 'כמה פרטים של החבר, רק כדי שהתוכנית תתאים לו. הפרטים לא נשמרים.'
            : 'כמה פרטים של החבר, רק כדי שהניתוח יתאים לו. הפרטים לא נשמרים.'
        }
        submitLabel={startMode === 'plan' ? 'המשך להעדפות אימון' : 'המשך לצילום'}
        onSubmit={(p) => {
          setGuestProfile(p);
          setStep(startMode === 'plan' ? 'plan' : 'photos');
          window.scrollTo({ top: 0 });
        }}
      />
      <button
        onClick={onExit}
        className="flex w-full items-center justify-center gap-2 py-3 text-sm font-semibold text-stone-400 transition-colors hover:text-white"
      >
        <Users className="h-4 w-4" /> חזרה לסריקה שלי
      </button>
    </div>
  );
}
