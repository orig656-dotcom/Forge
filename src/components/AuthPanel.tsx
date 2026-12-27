import { useEffect, useState } from 'react';
import { Cloud, CloudOff, LogOut, Mail, RefreshCw, UserRound } from 'lucide-react';
import { getLastSyncAt,
  getSession,
  isSupabaseConfigured,
  signIn,
  signInWithMagicLink,
  signOut,
  signUp,
  subscribeAuth,
  syncDown,
  syncUp,
} from '@/lib/authSync';
import { markManualSyncDone } from '@/lib/autoSync';
import SyncStatus from '@/components/SyncStatus';
import type { User } from '@supabase/supabase-js';

type Status = { kind: 'ok' | 'error' | 'info'; text: string } | null;

type Props = {
  /** Called after a successful password sign-in (not sign-up, so the email-confirmation message stays visible). Used to close the auth sheet. */
  onSignedIn?: () => void;
  /**
   * Compact mode for the standalone auth sheet: no card chrome (the sheet
   * already provides it), no "חשבון וסנכרון" heading or sync-status pill —
   * just the benefit line and the form. Behaviour is identical.
   */
  compact?: boolean;
};

function formatSyncTime(iso: string | null): string {
  if (!iso) return 'עדיין לא סונכרן במכשיר הזה';
  try {
    return new Date(iso).toLocaleString('he-IL', { dateStyle: 'short', timeStyle: 'short' });
  } catch {
    return 'עדיין לא סונכרן במכשיר הזה';
  }
}

/**
 * Self-contained account + sync panel. Reads and writes nothing outside
 * authSync; takes no props. Intended to be mounted wherever the app exposes
 * its settings (e.g. the profile-edit sheet next to BackupPanel).
 * Works fully in local mode when Supabase is not configured — it just shows
 * that sync is unavailable and never blocks anything.
 */
export default function AuthPanel({ onSignedIn, compact = false }: Props) {
  const [user, setUser] = useState<User | null>(null);
  const [checked, setChecked] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'password' | 'magic'>('password');
  const [isSignUp, setIsSignUp] = useState(false);
  const [busy, setBusy] = useState(false);
  const [syncBusy, setSyncBusy] = useState(false);
  const [status, setStatus] = useState<Status>(null);
  const [lastSync, setLastSync] = useState<string | null>(() => getLastSyncAt());

  useEffect(() => {
    let alive = true;
    getSession()
      .then((u) => {
        if (alive) setUser(u);
      })
      .catch(() => {
        /* local mode */
      })
      .finally(() => {
        if (alive) setChecked(true);
      });
    const unsubscribe = subscribeAuth((u) => {
      if (alive) setUser(u);
    });
    return () => {
      alive = false;
      unsubscribe();
    };
  }, []);

  const configured = isSupabaseConfigured();

  const handlePasswordAuth = async () => {
    if (!email.trim() || !password) {
      setStatus({ kind: 'error', text: 'מלאו אימייל וסיסמה.' });
      return;
    }
    if (password.length < 6) {
      setStatus({ kind: 'error', text: 'הסיסמה חייבת להכיל לפחות 6 תווים.' });
      return;
    }
    setBusy(true);
    setStatus(null);
    const result = isSignUp ? await signUp(email, password) : await signIn(email, password);
    if (result.ok) {
      setUser(result.user);
      setPassword('');
      setStatus({
        kind: 'ok',
        text: isSignUp
          ? 'החשבון נוצר. אם נדרש אימות, בדקו את תיבת הדואר ולחצו על הקישור.'
          : 'התחברתם בהצלחה.',
      });
      // Sign-in (not sign-up) closes the auth sheet when one is listening.
      if (!isSignUp) onSignedIn?.();
    } else {
      setStatus({ kind: 'error', text: result.error });
    }
    setBusy(false);
  };

  const handleMagicLink = async () => {
    if (!email.trim()) {
      setStatus({ kind: 'error', text: 'מלאו כתובת אימייל.' });
      return;
    }
    setBusy(true);
    setStatus(null);
    const result = await signInWithMagicLink(email);
    setStatus(
      result.ok
        ? { kind: 'ok', text: 'שלחנו קישור התחברות לאימייל. לחצו עליו כדי להיכנס.' }
        : { kind: 'error', text: result.error },
    );
    setBusy(false);
  };

  const handleSignOut = async () => {
    setBusy(true);
    setStatus(null);
    const result = await signOut();
    if (result.ok) {
      setUser(null);
      setStatus({ kind: 'info', text: 'התנתקתם. כל הנתונים נשארים במכשיר הזה.' });
    } else {
      setStatus({ kind: 'error', text: result.error });
    }
    setBusy(false);
  };

  const handleSyncUp = async () => {
    setSyncBusy(true);
    setStatus(null);
    const result = await syncUp();
    if (result.ok) {
      setLastSync(result.syncedAt);
      markManualSyncDone(result.syncedAt);
      setStatus({ kind: 'ok', text: 'הנתונים סונכרנו לענן בהצלחה.' });
    } else {
      setStatus({ kind: 'error', text: result.error });
    }
    setSyncBusy(false);
  };

  const handleSyncDown = async () => {
    if (!window.confirm('הורדת הנתונים מהענן תחליף את הנתונים במכשיר הזה. להמשיך?')) return;
    setSyncBusy(true);
    setStatus(null);
    const result = await syncDown();
    if (result.ok) {
      setLastSync(result.syncedAt);
      markManualSyncDone(result.syncedAt);
      setStatus({ kind: 'ok', text: 'הנתונים הורדו מהענן. הדף ייטען מחדש.' });
      window.setTimeout(() => window.location.reload(), 1200);
    } else {
      setStatus({ kind: 'error', text: result.error });
    }
    setSyncBusy(false);
  };

  return (
    <section className={compact ? 'space-y-4' : 'space-y-4 rounded-3xl border border-stone-800 bg-stone-900 p-5'}>
      <div className="flex items-start gap-3">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-emerald-400/15 text-emerald-300">
          {configured ? <Cloud className="h-5 w-5" /> : <CloudOff className="h-5 w-5" />}
        </div>
        <div>
          {!compact && <h2 className="text-lg font-extrabold text-white">חשבון וסנכרון</h2>}
          <p className="mt-1 text-sm text-stone-400">
            {configured
              ? 'התחברו כדי לגבות את הנתונים בענן ולסנכרן אותם בין מכשירים. בלי חשבון, הכול נשמר רק במכשיר הזה.'
              : 'הסנכרון לענן עדיין לא הוגדר באפליקציה זו. בינתיים הכול נשמר רק במכשיר הזה.'}
          </p>
          {!compact && (
            <div className="mt-2">
              <SyncStatus />
            </div>
          )}
        </div>
      </div>

      {!configured || !checked ? (
        !configured ? (
          <p className="rounded-xl bg-stone-800/60 px-4 py-3 text-sm font-semibold text-stone-400">
            סנכרון יופעל לאחר הגדרת Supabase. האפליקציה עובדת כרגיל במצב מקומי.
          </p>
        ) : (
          <p className="text-sm text-stone-400">בודק חיבור…</p>
        )
      ) : user ? (
        <div className="space-y-3">
          <div className="flex items-center gap-3 rounded-2xl bg-stone-800/60 px-4 py-3">
            <UserRound className="h-5 w-5 shrink-0 text-emerald-300" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-white">מחוברים כ־</p>
              <p className="truncate text-sm text-stone-300" dir="ltr">
                {user.email ?? '—'}
              </p>
            </div>
            <button
              onClick={handleSignOut}
              disabled={busy}
              className="flex shrink-0 items-center gap-1.5 rounded-xl border border-stone-700 px-3 py-2 text-xs font-bold text-stone-200 transition-all hover:border-stone-500 disabled:opacity-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              התנתקות
            </button>
          </div>

          <p className="text-xs text-stone-500">סנכרון אחרון: {formatSyncTime(lastSync)}</p>

          <div className="space-y-2">
            <button
              onClick={handleSyncUp}
              disabled={syncBusy}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-400 px-6 py-3.5 text-sm font-extrabold text-stone-950 transition-all hover:bg-emerald-300 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-stone-800 disabled:text-stone-500"
            >
              <RefreshCw className={`h-4 w-4 ${syncBusy ? 'animate-spin' : ''}`} />
              סנכרון עכשיו (העלאה לענן)
            </button>
            <button
              onClick={handleSyncDown}
              disabled={syncBusy}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-stone-700 px-6 py-3.5 text-sm font-bold text-stone-200 transition-all hover:border-stone-500 active:scale-[0.98] disabled:cursor-not-allowed disabled:text-stone-500"
            >
              <Cloud className="h-4 w-4" />
              הורדת נתונים מהענן
            </button>
          </div>
          <p className="text-xs text-stone-500">
            ההורדה מחליפה את הנתונים במכשיר בנתונים מהענן. מומלץ להעלות קודם אם יש נתונים חדשים במכשיר.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex gap-2">
            <button
              onClick={() => setMode('password')}
              className={`flex-1 rounded-xl px-3 py-2.5 text-sm font-bold transition-all ${
                mode === 'password' ? 'bg-stone-700 text-white' : 'bg-stone-800/60 text-stone-400 hover:text-stone-200'
              }`}
            >
              סיסמה
            </button>
            <button
              onClick={() => setMode('magic')}
              className={`flex-1 rounded-xl px-3 py-2.5 text-sm font-bold transition-all ${
                mode === 'magic' ? 'bg-stone-700 text-white' : 'bg-stone-800/60 text-stone-400 hover:text-stone-200'
              }`}
            >
              קישור לאימייל
            </button>
          </div>

          <label className="block">
            <span className="mb-1.5 block text-sm font-bold text-stone-300">אימייל</span>
            <input
              type="email"
              dir="ltr"
              inputMode="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-2xl border border-stone-700 bg-stone-800 px-4 py-3 text-sm text-white placeholder:text-stone-500 focus:border-emerald-400 focus:outline-none"
            />
          </label>

          {mode === 'password' ? (
            <>
              <label className="block">
                <span className="mb-1.5 block text-sm font-bold text-stone-300">סיסמה</span>
                <input
                  type="password"
                  dir="ltr"
                  autoComplete={isSignUp ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="לפחות 6 תווים"
                  className="w-full rounded-2xl border border-stone-700 bg-stone-800 px-4 py-3 text-sm text-white placeholder:text-stone-500 focus:border-emerald-400 focus:outline-none"
                />
              </label>
              <button
                onClick={handlePasswordAuth}
                disabled={busy}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-400 px-6 py-3.5 text-sm font-extrabold text-stone-950 transition-all hover:bg-emerald-300 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-stone-800 disabled:text-stone-500"
              >
                {isSignUp ? 'יצירת חשבון' : 'התחברות'}
              </button>
              <button
                onClick={() => setIsSignUp((v) => !v)}
                className="w-full py-1 text-sm font-semibold text-stone-400 transition-colors hover:text-white"
              >
                {isSignUp ? 'כבר יש חשבון? התחברות' : 'אין חשבון? הרשמה'}
              </button>
            </>
          ) : (
            <>
              <button
                onClick={handleMagicLink}
                disabled={busy}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-400 px-6 py-3.5 text-sm font-extrabold text-stone-950 transition-all hover:bg-emerald-300 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-stone-800 disabled:text-stone-500"
              >
                <Mail className="h-4 w-4" />
                שליחת קישור התחברות
              </button>
              <p className="text-xs text-stone-500">נשלח אליכם קישור חד־פעמי לאימייל — לחצו עליו כדי להיכנס, בלי סיסמה.</p>
            </>
          )}
        </div>
      )}

      {status && (
        <p
          role="status"
          className={`rounded-xl px-4 py-3 text-sm font-semibold ${
            status.kind === 'ok'
              ? 'bg-emerald-400/10 text-emerald-300'
              : status.kind === 'info'
                ? 'bg-stone-800/60 text-stone-300'
                : 'bg-red-500/10 text-red-300'
          }`}
        >
          {status.text}
        </p>
      )}
    </section>
  );
}
