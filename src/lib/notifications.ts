import { useEffect } from 'react';
import { getReminders } from '@/lib/retention';

/**
 * Notifications — client side only.
 *
 * What this module DOES:
 * - Asks for notification permission (Notification.requestPermission) and
 *   keeps a user toggle in localStorage (`forge.notificationsEnabled`).
 * - Uses the existing Workbox service worker (registered by vite-plugin-pwa
 *   as `sw.js`) via `navigator.serviceWorker.ready` to read an existing push
 *   subscription, and stores any subscription locally in localStorage
 *   (`forge.pushSubscription`) — nothing is ever sent to a server.
 * - Shows LOCAL reminders (workout day, weigh-in, streak at risk) as a
 *   Notification while the app is open, reusing the existing
 *   getReminders() logic from retention.ts (the same strings HomeHero /
 *   RetentionHome show in-app). At most one notification per day.
 *
 * What it does NOT do — server push is NOT included:
 * Sending a push notification from a server still needs a server endpoint
 * that holds the subscription and sends with VAPID keys, plus an
 * `applicationServerKey` passed to `pushManager.subscribe()`. No VAPID keys
 * are generated here and no subscription is sent anywhere, so
 * `registerForPush()` honestly reports "local reminders only" until a server
 * endpoint + VAPID keys are added. The stored local subscription is exactly
 * what that future endpoint will need — push is ready to plug in.
 * Nothing here fakes a successful server push.
 */

const ENABLED_KEY = 'forge.notificationsEnabled';
const SUBSCRIPTION_KEY = 'forge.pushSubscription';
const LAST_REMINDER_KEY = 'forge.lastReminderShown';
const REMINDER_TAG = 'forge-daily-reminder';

export type PushSetupResult =
  | { ok: true; mode: 'push' | 'local-only' }
  | { ok: false; error: string };

export function isNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window && 'serviceWorker' in navigator;
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!isNotificationSupported()) return 'unsupported';
  return Notification.permission;
}

/** The user's own toggle (default off). Independent of the browser permission. */
export function isNotificationsEnabled(): boolean {
  try {
    return localStorage.getItem(ENABLED_KEY) === '1';
  } catch {
    return false;
  }
}

export function setNotificationsEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(ENABLED_KEY, enabled ? '1' : '0');
  } catch {
    /* preference is best-effort */
  }
}

/** The push subscription stored locally (if any) — never sent anywhere by this app. */
export function getStoredPushSubscription(): PushSubscriptionJSON | null {
  try {
    const raw = localStorage.getItem(SUBSCRIPTION_KEY);
    return raw ? (JSON.parse(raw) as PushSubscriptionJSON) : null;
  } catch {
    return null;
  }
}

function storePushSubscription(sub: PushSubscription | null): void {
  try {
    if (sub) localStorage.setItem(SUBSCRIPTION_KEY, JSON.stringify(sub.toJSON()));
    else localStorage.removeItem(SUBSCRIPTION_KEY);
  } catch {
    /* subscription cache is best-effort */
  }
}

async function getRegistration(): Promise<ServiceWorkerRegistration | null> {
  try {
    if (!('serviceWorker' in navigator)) return null;
    return await navigator.serviceWorker.ready;
  } catch {
    return null;
  }
}

/**
 * Enable notifications: request permission, then try to read the push
 * subscription from the existing service worker. Without a VAPID
 * applicationServerKey (server-side, not included) a NEW push subscription
 * cannot be created — in that case local reminders are enabled and the
 * result says so honestly (`mode: 'local-only'`).
 */
export async function registerForPush(): Promise<PushSetupResult> {
  if (!isNotificationSupported()) {
    return { ok: false, error: 'הדפדפן הזה לא תומך בהתראות.' };
  }
  let permission: NotificationPermission;
  try {
    permission = await Notification.requestPermission();
  } catch {
    return { ok: false, error: 'לא הצלחנו לבקש הרשאת התראות.' };
  }
  if (permission !== 'granted') {
    return {
      ok: false,
      error:
        permission === 'denied'
          ? 'הרשאת ההתראות נדחתה. אפשר לאפשר אותה מחדש בהגדרות הדפדפן.'
          : 'הרשאת ההתראות לא אושרה.',
    };
  }
  setNotificationsEnabled(true);
  const registration = await getRegistration();
  if (!registration || !('pushManager' in registration)) {
    return { ok: true, mode: 'local-only' };
  }
  try {
    const existing = await registration.pushManager.getSubscription();
    if (existing) {
      storePushSubscription(existing);
      return { ok: true, mode: 'push' };
    }
  } catch {
    /* reading the subscription failed — local reminders still work */
  }
  // No existing subscription and no VAPID key is configured in this build,
  // so pushManager.subscribe() cannot create one. Local reminders work now;
  // server push needs a VAPID key + server endpoint (see the header comment).
  return { ok: true, mode: 'local-only' };
}

/** Turn local reminders off. The browser permission itself can only be revoked in browser settings. */
export function disableNotifications(): void {
  setNotificationsEnabled(false);
}

/** Show a local notification (works while the app is open). No-op when disabled or not permitted. */
export function showLocalNotification(title: string, body: string): boolean {
  if (!isNotificationsEnabled() || getNotificationPermission() !== 'granted') return false;
  try {
    new Notification(title, { body, tag: REMINDER_TAG });
    return true;
  } catch {
    // Some browsers only allow notifications from the service worker.
    void getRegistration().then((reg) => {
      try {
        void reg?.showNotification(title, { body, tag: REMINDER_TAG });
      } catch {
        /* notification is best-effort */
      }
    });
    return true;
  }
}

// ------------------------------------------------------- daily local reminders

export type DailyReminderInput = {
  isTrainingDay: boolean;
  hasWeighedToday: boolean;
  daysSinceLastActive: number | null;
  lastLegacyDate: string | null;
};

function todayKeyLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Show today's reminders (from getReminders) as one local notification, at
 * most once per day. Returns the reminder strings that were shown, or [].
 * Pure except for the once-a-day localStorage marker and the Notification.
 */
export function maybeShowDailyReminders(input: DailyReminderInput): string[] {
  if (!isNotificationsEnabled() || getNotificationPermission() !== 'granted') return [];
  const today = todayKeyLocal();
  try {
    if (localStorage.getItem(LAST_REMINDER_KEY) === today) return [];
  } catch {
    return [];
  }
  const reminders = getReminders({ ...input, now: new Date() });
  if (!reminders.length) return [];
  const shown = showLocalNotification('Forge — תזכורת יומית', reminders[0]);
  if (!shown) return [];
  try {
    localStorage.setItem(LAST_REMINDER_KEY, today);
  } catch {
    /* marker is best-effort */
  }
  return reminders;
}

/**
 * Mount in App: once per session, if local reminders are enabled, show
 * today's reminders (at most one notification per day — see above).
 */
export function useDailyLocalReminders(input: DailyReminderInput): void {
  const { isTrainingDay, hasWeighedToday, daysSinceLastActive, lastLegacyDate } = input;
  useEffect(() => {
    // Small delay so the notification doesn't fire before the first paint.
    const timer = window.setTimeout(() => {
      maybeShowDailyReminders({ isTrainingDay, hasWeighedToday, daysSinceLastActive, lastLegacyDate });
    }, 5000);
    return () => window.clearTimeout(timer);
    // Run once per mount with the values available at mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
