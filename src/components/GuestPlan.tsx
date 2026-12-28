import { useRef, useState } from 'react';
import { AlertCircle, Loader2, Share2, Trash2, WifiOff } from 'lucide-react';
import GuestPlanPrefs from '@/components/GuestPlanPrefs';
import WorkoutPlanView from '@/components/WorkoutPlanView';
import { BTN_PRIMARY } from '@/components/Section';
import { generateWorkoutPlan, isAbortError } from '@/lib/api';
import { buildGuestPlanShareText, suggestedFocusFromAnalysis } from '@/lib/guestPlan';
import { shareResultLabel, shareText } from '@/lib/share';
import type { Analysis, Profile, WorkoutPlan, WorkoutPrefs } from '@/types';

type Props = {
  /** The friend's details — in-memory only, never stored. */
  profile: Profile;
  /** The friend's scan result, when the plan follows a scan (null for the standalone entry). */
  analysis: Analysis | null;
  /** Back to the previous screen (scan result, or the details form). */
  onBack: () => void;
  /** Leave the guest flow entirely (back to the user's own scan). */
  onExit: () => void;
};

type Step = 'prefs' | 'loading' | 'error' | 'plan';

/**
 * One-time workout plan for a friend.
 *
 * Everything here lives ONLY in useState: the friend's details (passed in),
 * the prefs and the built plan. Nothing is written to localStorage or
 * sessionStorage, nothing is synced, and nothing touches the user's
 * profile, plan, check-ins, Legacy or program history. Leaving this
 * screen (or deleting the plan) discards everything. The only thing that
 * leaves the device is the plan request itself, via the existing
 * generateWorkoutPlan call — the same one the own-plan builder uses.
 */
export default function GuestPlan({ profile, analysis, onBack, onExit }: Props) {
  const [step, setStep] = useState<Step>('prefs');
  const [plan, setPlan] = useState<WorkoutPlan | null>(null);
  const [error, setError] = useState('');
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [online, setOnline] = useState(() => navigator.onLine);
  const abortRef = useRef<AbortController | null>(null);

  const run = async (guestProfile: Profile, prefs: WorkoutPrefs) => {
    if (!navigator.onLine) {
      setError('אין חיבור לאינטרנט — בניית תוכנית דורשת רשת. נסו שוב כשהחיבור יחזור.');
      setStep('error');
      return;
    }
    setStep('loading');
    setError('');
    setShareFeedback(null);
    window.scrollTo({ top: 0 });
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const variationSeed = Math.floor(Math.random() * 1_000_000);
      const built = await generateWorkoutPlan(guestProfile, prefs, {
        variationSeed,
        signal: controller.signal,
      });
      setPlan(built);
      setStep('plan');
    } catch (e) {
      if (isAbortError(e)) {
        // User cancelled — back to the prefs, which are still in state.
        setStep('prefs');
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

  const share = async () => {
    if (!plan) return;
    setShareFeedback(shareResultLabel(await shareText({ title: 'תוכנית אימון חד-פעמית ב-Forge', text: buildGuestPlanShareText(plan) })));
  };

  const discard = () => {
    setPlan(null);
    setShareFeedback(null);
    onBack();
  };

  if (step === 'loading') {
    return (
      <div className="flex animate-fade-up flex-col items-center py-20 text-center">
        <Loader2 className="h-10 w-10 animate-spin text-sky-400" />
        <p className="mt-6 text-xl font-semibold text-white">בונים את התוכנית של החבר</p>
        <p className="mt-2 max-w-xs text-sm text-stone-400">מאזנים נפח, התאוששות והמטרה שלו. זה לוקח עד חצי דקה.</p>
        <button onClick={cancel} className="mt-6 py-3 text-sm font-semibold text-stone-400 transition-colors hover:text-white">
          ביטול
        </button>
      </div>
    );
  }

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
          <button onClick={() => setStep('prefs')} disabled={!online} className={BTN_PRIMARY}>
            חזרה להעדפות
          </button>
          {!online && (
            <p className="flex items-center justify-center gap-1.5 text-sm font-semibold text-stone-400">
              <WifiOff className="h-4 w-4" />
              אין חיבור לאינטרנט — בניית תוכנית דורשת רשת
            </p>
          )}
        </div>
      </div>
    );
  }

  if (step === 'plan' && plan) {
    return (
      <div className="space-y-4">
        <p className="rounded-2xl border border-sky-400/30 bg-sky-400/5 px-4 py-3 text-sm font-semibold text-sky-200">
          תוכנית חד-פעמית של החבר — היא לא נשמרה אצלכם, והפרטים שלו לא נשמרו.
        </p>
        <WorkoutPlanView plan={plan} log={[]} exerciseLogs={[]} units={profile.units ?? 'metric'} guest />
        <div className="space-y-3">
          <button
            onClick={share}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-sky-400 px-6 py-3.5 text-sm font-extrabold text-stone-950 transition-all hover:bg-sky-300 active:scale-[0.98]"
          >
            <Share2 className="h-5 w-5" /> שתפו את התוכנית עם החבר
          </button>
          {shareFeedback && <p className="text-center text-sm font-semibold text-emerald-300">{shareFeedback}</p>}
          <button
            onClick={discard}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-red-500/40 bg-red-500/10 px-6 py-3.5 text-sm font-extrabold text-red-300 transition-all hover:bg-red-500/20 active:scale-[0.98]"
          >
            <Trash2 className="h-5 w-5" /> מחיקת התוכנית
          </button>
          <p className="text-center text-xs text-stone-500">התוכנית קיימת רק במסך הזה. יציאה מהמסך מוחקת אותה.</p>
          <button
            onClick={onExit}
            className="flex w-full items-center justify-center gap-2 py-3 text-sm font-semibold text-stone-400 transition-colors hover:text-white"
          >
            חזרה לסריקה שלי
          </button>
        </div>
      </div>
    );
  }

  return (
    <GuestPlanPrefs
      profile={profile}
      suggestedFocus={suggestedFocusFromAnalysis(analysis)}
      onGenerate={run}
      onBack={onBack}
    />
  );
}
