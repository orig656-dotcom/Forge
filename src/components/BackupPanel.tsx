import { useEffect, useRef, useState } from 'react';
import { DatabaseBackup, Download, Trash2, Upload } from 'lucide-react';
import { backupSummary, exportBackup, importBackup, resetAppData } from '@/lib/backup';

type Status = { kind: 'ok' | 'error'; text: string } | null;

/**
 * Self-contained backup / import / reset panel. Reads and writes storage itself;
 * takes no props. Intended to be mounted wherever the app exposes its settings.
 */
export default function BackupPanel() {
  const [status, setStatus] = useState<Status>(null);
  const [busy, setBusy] = useState(false);
  const [counts, setCounts] = useState<{ localStorageKeys: number; legacyEntries: number } | null>(null);
  const [resetArmed, setResetArmed] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const armTimer = useRef<number | null>(null);

  useEffect(() => {
    let alive = true;
    backupSummary()
      .then((c) => {
        if (alive) setCounts(c);
      })
      .catch(() => {
        /* counts are informational only */
      });
    return () => {
      alive = false;
      if (armTimer.current !== null) window.clearTimeout(armTimer.current);
    };
  }, []);

  const disarmReset = () => {
    setResetArmed(false);
    if (armTimer.current !== null) {
      window.clearTimeout(armTimer.current);
      armTimer.current = null;
    }
  };

  const handleExport = async () => {
    setBusy(true);
    setStatus(null);
    try {
      const fileName = await exportBackup();
      setStatus({ kind: 'ok', text: `הגיבוי הורד: ${fileName}` });
    } catch {
      setStatus({ kind: 'error', text: 'לא הצלחנו ליצור את הגיבוי. נסו שוב.' });
    } finally {
      setBusy(false);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    setStatus(null);
    try {
      await importBackup(file);
      // importBackup reloads the page on success; anything below runs only on failure paths.
    } catch (err) {
      setStatus({ kind: 'error', text: err instanceof Error ? err.message : 'לא הצלחנו לייבא את הגיבוי.' });
    } finally {
      setBusy(false);
    }
  };

  const handleResetClick = async () => {
    if (!resetArmed) {
      setResetArmed(true);
      setStatus({ kind: 'error', text: 'האיפוס ימחק את כל הנתונים לצמיתות. לחצו שוב על הכפתור כדי לאשר.' });
      armTimer.current = window.setTimeout(disarmReset, 8000);
      return;
    }
    disarmReset();
    setBusy(true);
    try {
      await resetAppData();
      // resetAppData reloads the page on success.
    } catch {
      setStatus({ kind: 'error', text: 'לא הצלחנו לאפס את הנתונים. נסו שוב.' });
      setBusy(false);
    }
  };

  return (
    <section className="space-y-4 rounded-3xl border border-stone-800 bg-stone-900 p-5">
      <div className="flex items-start gap-3">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-emerald-400/15 text-emerald-300">
          <DatabaseBackup className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-lg font-extrabold text-white">גיבוי ושחזור</h2>
          <p className="mt-1 text-sm text-stone-400">
            כל הנתונים נשמרים רק במכשיר הזה. ייצאו גיבוי מדי פעם כדי שלא יאבדו.
            {counts && (
              <>
                {' '}
                כרגע נשמרים <span className="num">{counts.localStorageKeys}</span> פריטי הגדרות ונתונים ו-
                <span className="num">{counts.legacyEntries}</span> צ׳ק-אינים קודמים.
              </>
            )}
          </p>
        </div>
      </div>

      <div className="space-y-2">
        <button
          onClick={handleExport}
          disabled={busy}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-400 px-6 py-3.5 text-sm font-extrabold text-stone-950 transition-all hover:bg-emerald-300 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-stone-800 disabled:text-stone-500"
        >
          <Download className="h-4 w-4" />
          ייצוא גיבוי (קובץ JSON)
        </button>
        <button
          onClick={() => fileRef.current?.click()}
          disabled={busy}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border border-stone-700 px-6 py-3.5 text-sm font-bold text-stone-200 transition-all hover:border-stone-500 active:scale-[0.98] disabled:cursor-not-allowed disabled:text-stone-500"
        >
          <Upload className="h-4 w-4" />
          ייבוא גיבוי מקובץ
        </button>
        <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={handleImportFile} />
      </div>

      {status && (
        <p role="status" className={`rounded-xl px-4 py-3 text-sm font-semibold ${status.kind === 'ok' ? 'bg-emerald-400/10 text-emerald-300' : 'bg-red-500/10 text-red-300'}`}>
          {status.text}
        </p>
      )}

      <div className="border-t border-stone-800 pt-4">
        <button
          onClick={handleResetClick}
          disabled={busy}
          className={`flex w-full items-center justify-center gap-2 rounded-2xl border px-6 py-3.5 text-sm font-bold transition-all active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 ${
            resetArmed
              ? 'border-red-500 bg-red-500 text-white hover:bg-red-400'
              : 'border-red-500/40 bg-red-500/10 text-red-300 hover:bg-red-500/20'
          }`}
        >
          <Trash2 className="h-4 w-4" />
          {resetArmed ? 'לחצו שוב לאישור מחיקת כל הנתונים' : 'איפוס האפליקציה ומחיקת כל הנתונים'}
        </button>
        {resetArmed && (
          <button onClick={disarmReset} className="mt-2 w-full py-2 text-sm font-semibold text-stone-400 transition-colors hover:text-white">
            ביטול
          </button>
        )}
        <p className="mt-2 text-xs text-stone-500">האיפוס מוחק את כל ההגדרות, התוכניות, היומנים והצ׳ק-אינים מהמכשיר הזה.</p>
      </div>
    </section>
  );
}
