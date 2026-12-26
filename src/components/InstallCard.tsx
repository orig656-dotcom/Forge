import { useState } from 'react';
import { Download, Dumbbell, Share, Smartphone, X } from 'lucide-react';
import { BTN_PRIMARY } from '@/components/Section';
import { usePWAInstall } from '@/hooks/usePWAInstall';
import { isNativePlatform } from '@/lib/capacitor';

/** localStorage key (with the `forge.` prefix) holding the dismiss-until timestamp. */
export const INSTALL_CARD_DISMISSED_KEY = 'installCardDismissedUntil';
const DISMISS_DAYS = 7;

function isIOS(): boolean {
  if (typeof navigator === 'undefined') return false;
  // iPadOS 13+ reports as MacIntel, so touch support is the tell there.
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true ||
    window.matchMedia('(display-mode: standalone)').matches
  );
}

function dismissedUntil(): number {
  try {
    return Number(localStorage.getItem(`forge.${INSTALL_CARD_DISMISSED_KEY}`) ?? 0) || 0;
  } catch {
    return 0;
  }
}

/**
 * Dismissible install card on the home area.
 * - iOS Safari (not installed as a PWA): step-by-step Share → "הוספה למסך הבית" → "הוספה".
 * - Android / Chrome (beforeinstallprompt available): a matching hint that reuses
 *   the existing install prompt via usePWAInstall — no second InstallButton.
 * Hidden everywhere else, when already installed, and for 7 days after dismissing.
 */
export default function InstallCard() {
  const { canInstall, install } = usePWAInstall();
  const [dismissed, setDismissed] = useState(() => dismissedUntil() > Date.now());

  if (dismissed) return null;
  // Inside the native app there is nothing to install.
  if (isNativePlatform()) return null;
  if (isStandalone()) return null;

  const ios = isIOS();
  // iOS Safari never fires beforeinstallprompt, so it needs the manual steps.
  // Android/Chrome shows the hint only when the browser actually offers install.
  if (!ios && !canInstall) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(`forge.${INSTALL_CARD_DISMISSED_KEY}`, String(Date.now() + DISMISS_DAYS * 86_400_000));
    } catch {
      // Dismiss still hides the card for this session even if storage fails.
    }
    setDismissed(true);
  };

  return (
    <section className="animate-fade-up rounded-3xl border border-emerald-400/30 bg-emerald-400/5 p-5" aria-label="התקנת האפליקציה">
      <div className="flex items-start gap-3">
        <img src="/pwa-192x192.png" alt="סמל Forge" className="h-12 w-12 shrink-0 rounded-2xl" />
        <div className="min-w-0 flex-1">
          <p className="font-extrabold text-white">התקינו את Forge כאפליקציה</p>
          <p className="mt-0.5 text-sm text-stone-400">
            {ios ? 'כך Forge תהיה על מסך הבית, תיפתח במסך מלא ותעבוד גם בלי חיבור.' : 'התקנה אחת — Forge על מסך הבית, במסך מלא וגם בלי חיבור.'}
          </p>
        </div>
        <button onClick={dismiss} aria-label="סגירת כרטיס ההתקנה" className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-stone-400 transition-colors hover:bg-stone-800 hover:text-white">
          <X className="h-4 w-4" />
        </button>
      </div>

      {ios ? (
        <ol className="mt-4 space-y-2.5">
          <li className="flex items-center gap-3 text-sm text-stone-200">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-stone-800 text-xs font-extrabold text-white">
              <span className="num">1</span>
            </span>
            <span>
              לחצו על כפתור <strong className="text-white">השיתוף</strong>{' '}
              <Share className="inline h-4 w-4 -translate-y-0.5 text-sky-300" /> בתחתית ספארי
            </span>
          </li>
          <li className="flex items-center gap-3 text-sm text-stone-200">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-stone-800 text-xs font-extrabold text-white">
              <span className="num">2</span>
            </span>
            <span>
              גללו למטה ובחרו <strong className="text-white">״הוספה למסך הבית״</strong>{' '}
              <Smartphone className="inline h-4 w-4 -translate-y-0.5 text-sky-300" />
            </span>
          </li>
          <li className="flex items-center gap-3 text-sm text-stone-200">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-stone-800 text-xs font-extrabold text-white">
              <span className="num">3</span>
            </span>
            <span>
              לחצו <strong className="text-white">״הוספה״</strong> — וסמל Forge{' '}
              <Dumbbell className="inline h-4 w-4 -translate-y-0.5 text-emerald-300" /> יופיע על מסך הבית
            </span>
          </li>
        </ol>
      ) : (
        <button
          onClick={install}
          className={`mt-4 ${BTN_PRIMARY}`}
        >
          <Download className="h-5 w-5" /> התקנת האפליקציה
        </button>
      )}

      <button onClick={dismiss} className="mt-3 w-full py-1 text-center text-xs font-semibold text-stone-500 transition-colors hover:text-stone-300">
        לא עכשיו
      </button>
    </section>
  );
}
