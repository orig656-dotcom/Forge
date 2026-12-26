import { useEffect, useRef, useState } from 'react';
import { Trash2, UserX } from 'lucide-react';
import { resetAppData } from '@/lib/backup';
import { deleteCloudData, getSession, signOut } from '@/lib/authSync';

type Status = { kind: 'ok' | 'error'; text: string } | null;

/**
 * "Delete my account" panel for the profile/settings sheet.
 *
 * Flow (double confirmation):
 *  1. First tap arms the button and shows a warning (auto-disarms after 8s).
 *  2. Second tap shows a final native confirm dialog.
 *  3. On confirm: if signed in, the synced `user_data` row is deleted from
 *     Supabase (best-effort — a cloud failure is reported but never blocks
 *     the local delete), the user is signed out, and then ALL local Forge
 *     data is deleted via resetAppData() (same logic as BackupPanel's reset)
 *     and the page reloads.
 *
 * Works fully in local-only mode: when not signed in (or Supabase is not
 * configured) the cloud step is skipped and only the local delete runs.
 *
 * NOTE: the Supabase Auth identity itself cannot be deleted from the
 * client — that needs a server-side call (Edge Function with the
 * service-role key, or the Supabase dashboard). The data row is deleted
 * and the user is signed out, so no personal data remains in the cloud;
 * see deleteCloudData() in src/lib/authSync.ts.
 */
export default function DeleteAccount() {
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>(null);
  const armTimer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (armTimer.current !== null) window.clearTimeout(armTimer.current);
    },
    [],
  );

  const disarm = () => {
    setArmed(false);
    if (armTimer.current !== null) {
      window.clearTimeout(armTimer.current);
      armTimer.current = null;
    }
  };

  const handleClick = async () => {
    if (!armed) {
      setArmed(true);
      setStatus({
        kind: 'error',
        text: 'מחיקת החשבון תמחק לצמיתות את כל הנתונים במכשיר הזה, ואם אתם מחוברים — גם את הנתונים המסונכרנים בענן. לחצו שוב כדי להמשיך.',
      });
      armTimer.current = window.setTimeout(disarm, 8000);
      return;
    }
    disarm();
    if (!window.confirm('בטוחים? פעולה זו מוחקת את החשבון ואת כל הנתונים לצמיתות, ואי אפשר לבטל אותה. מומלץ לייצא גיבוי קודם (מסך "גיבוי ושחזור").')) {
      return;
    }
    setBusy(true);
    setStatus(null);
    try {
      // Cloud step first (best-effort): delete the synced row, then sign out.
      // A failure here must never block the local delete.
      let cloudNote = '';
      try {
        const user = await getSession();
        if (user) {
          const cloud = await deleteCloudData();
          if (!cloud.ok) {
            cloudNote = ' לא הצלחנו למחוק את הנתונים בענן (' + cloud.error + ') — הנתונים המקומיים יימחקו בכל זאת.';
          }
          await signOut().catch(() => {
            /* sign-out failure must not block the local delete */
          });
        }
      } catch {
        cloudNote = ' לא הצלחנו למחוק את הנתונים בענן — הנתונים המקומיים יימחקו בכל זאת.';
      }
      if (cloudNote) {
        // Shown only if the local delete below fails and the page does not
        // reload; otherwise the reload makes the message moot.
        setStatus({ kind: 'error', text: 'החשבון נמחק מקומית.' + cloudNote });
      }
      await resetAppData();
      // resetAppData reloads the page on success.
    } catch {
      setStatus({ kind: 'error', text: 'לא הצלחנו למחוק את החשבון. נסו שוב.' });
      setBusy(false);
    }
  };

  return (
    <section className="space-y-4 rounded-3xl border border-red-500/30 bg-red-500/5 p-5">
      <div className="flex items-start gap-3">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-red-500/15 text-red-300">
          <UserX className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-lg font-extrabold text-white">מחיקת החשבון</h2>
          <p className="mt-1 text-sm text-stone-400">
            מוחקת את כל הנתונים מהמכשיר הזה, ואם אתם מחוברים — גם את הנתונים המסונכרנים בענן. פעולה
            זו אינה הפיכה. מומלץ לייצא גיבוי קודם.
          </p>
        </div>
      </div>

      {status && (
        <p
          role="status"
          className={`rounded-xl px-4 py-3 text-sm font-semibold ${
            status.kind === 'ok' ? 'bg-emerald-400/10 text-emerald-300' : 'bg-red-500/10 text-red-300'
          }`}
        >
          {status.text}
        </p>
      )}

      <button
        onClick={handleClick}
        disabled={busy}
        className={`flex w-full items-center justify-center gap-2 rounded-2xl border px-6 py-3.5 text-sm font-bold transition-all active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 ${
          armed
            ? 'border-red-500 bg-red-500 text-white hover:bg-red-400'
            : 'border-red-500/40 bg-red-500/10 text-red-300 hover:bg-red-500/20'
        }`}
      >
        <Trash2 className="h-4 w-4" />
        {busy ? 'מוחק…' : armed ? 'לחצו שוב לאישור מחיקת החשבון' : 'מחיקת החשבון שלי'}
      </button>
      {armed && (
        <button onClick={disarm} className="w-full py-2 text-sm font-semibold text-stone-400 transition-colors hover:text-white">
          ביטול
        </button>
      )}
    </section>
  );
}
