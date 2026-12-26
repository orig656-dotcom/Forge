import { useState } from 'react';
import { Bell, BellOff, Loader2 } from 'lucide-react';
import {
  disableNotifications,
  getNotificationPermission,
  getStoredPushSubscription,
  isNotificationSupported,
  isNotificationsEnabled,
  registerForPush,
  setNotificationsEnabled,
} from '@/lib/notifications';

/**
 * Notification settings (profile/settings sheet, next to ThemeSettings).
 *
 * Toggle flow: request browser permission → try to read a push subscription
 * from the existing service worker. Local reminders (workout day, weigh-in,
 * streak at risk) work as soon as permission is granted. Server push is NOT
 * claimed: sending push from a server still needs a server endpoint + VAPID
 * keys, which are not part of this build — the UI says so explicitly.
 */
export default function NotificationSettings() {
  const [enabled, setEnabled] = useState(() => isNotificationsEnabled());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [hasPushSub] = useState(() => getStoredPushSubscription() !== null);
  const supported = isNotificationSupported();
  const permission = getNotificationPermission();

  const handleEnable = async () => {
    setBusy(true);
    setMessage(null);
    const result = await registerForPush();
    setBusy(false);
    if (!result.ok) {
      setMessage(result.error);
      return;
    }
    setEnabled(true);
    setMessage(
      result.mode === 'push'
        ? 'ההתראות הופעלו — מנוי ה־push נשמר במכשיר.'
        : 'התזכורות המקומיות הופעלו. שימו לב: שליחת push מהשרת דורשת עדיין שרת ומפתחות VAPID, שעדיין לא הוגדרו — אז כרגע התזכורות יופיעו כשהאפליקציה פתוחה.',
    );
  };

  const handleDisable = () => {
    disableNotifications();
    setNotificationsEnabled(false);
    setEnabled(false);
    setMessage('התזכורות המקומיות כובו. כדי לבטל גם את הרשאת הדפדפן, עשו זאת בהגדרות הדפדפן.');
  };

  return (
    <section className="animate-fade-up space-y-3 rounded-3xl border border-stone-800 bg-stone-900 p-5">
      <div className="flex items-start gap-3">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-amber-400/15 text-amber-300">
          <Bell className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-lg font-extrabold text-white">תזכורות והתראות</h2>
          <p className="mt-1 text-sm text-stone-400">
            תזכורת יומית מקומית: יום אימון, שקילה, ורצף בסכנה — לפי אותן תזכורות חכמות שמופיעות במסך הבית.
          </p>
        </div>
      </div>

      {!supported ? (
        <p className="rounded-xl bg-stone-800/60 px-4 py-3 text-sm font-semibold text-stone-400">
          הדפדפן הזה לא תומך בהתראות. התזכורות ימשיכו להופיע בתוך האפליקציה.
        </p>
      ) : enabled ? (
        <div className="space-y-2">
          <p className="flex items-center gap-2 rounded-xl bg-emerald-400/10 px-4 py-3 text-sm font-bold text-emerald-300">
            <Bell className="h-4 w-4" />
            התזכורות פעילות{hasPushSub ? ' · מנוי push שמור במכשיר' : ' · תזכורות מקומיות בלבד'}
          </p>
          <button
            onClick={handleDisable}
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-stone-700 px-6 py-3 text-sm font-bold text-stone-200 transition-all hover:border-stone-500 disabled:opacity-50"
          >
            <BellOff className="h-4 w-4" />
            כיבוי התזכורות
          </button>
        </div>
      ) : (
        <button
          onClick={handleEnable}
          disabled={busy}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-400 px-6 py-3.5 text-sm font-extrabold text-stone-950 transition-all hover:bg-amber-300 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-stone-800 disabled:text-stone-500"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bell className="h-4 w-4" />}
          הפעלת תזכורות
        </button>
      )}

      {permission === 'denied' && !enabled && (
        <p className="rounded-xl bg-stone-800/60 px-4 py-3 text-sm font-semibold text-stone-400">
          הרשאת ההתראות נדחתה בדפדפן. כדי להפעיל, אפשרו התראות עבור האתר בהגדרות הדפדפן.
        </p>
      )}

      {message && (
        <p role="status" className="rounded-xl bg-stone-800/60 px-4 py-3 text-sm font-semibold text-stone-300">
          {message}
        </p>
      )}

      <p className="text-xs text-stone-500">
        התראות push מהשרת (כשהאפליקציה סגורה) דורשות שרת ומפתחות VAPID — זה עדיין לא הוגדר, ולכן כרגע התזכורות פועלות
        כשהאפליקציה פתוחה. מנוי ה־push, אם ייווצר בעתיד, יישמר במכשיר ויהיה מוכן לחיבור לשרת.
      </p>
    </section>
  );
}
