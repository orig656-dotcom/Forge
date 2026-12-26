import { useEffect, useState } from 'react';
import { AlertTriangle, WifiOff, X } from 'lucide-react';
import { STORAGE_ERROR_EVENT } from '@/lib/storage';

export default function StatusBanners() {
  const [storageError, setStorageError] = useState(false);
  const [offline, setOffline] = useState(() => !navigator.onLine);

  useEffect(() => {
    const onStorageError = () => setStorageError(true);
    const onOnline = () => setOffline(false);
    const onOffline = () => setOffline(true);
    window.addEventListener(STORAGE_ERROR_EVENT, onStorageError);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener(STORAGE_ERROR_EVENT, onStorageError);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  return (
    <div className="space-y-2 px-4 pt-3">
      {storageError && (
        <div role="alert" className="flex items-start gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
          <p className="flex-1 font-semibold text-amber-200">
            לא הצלחנו לשמור את הנתונים — ייצאו גיבוי בהקדם
            <span className="mt-0.5 block text-xs font-normal text-amber-200/70">
              אפשר לייצא גיבוי מלא מלוח הגיבוי בהגדרות, לפני שהנתונים הולכים לאיבוד.
            </span>
          </p>
          <button
            onClick={() => setStorageError(false)}
            aria-label="סגירת ההתראה"
            className="shrink-0 rounded-lg p-1 text-amber-200/70 transition-colors hover:text-amber-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
      {offline && (
        <div role="alert" className="flex items-start gap-3 rounded-2xl border border-stone-700 bg-stone-900 px-4 py-3 text-sm">
          <WifiOff className="mt-0.5 h-5 w-5 shrink-0 text-stone-300" />
          <p className="flex-1 font-semibold text-stone-200">אין חיבור לאינטרנט — הניתוח והמאמן דורשים רשת</p>
          <button
            onClick={() => setOffline(false)}
            aria-label="סגירת ההתראה"
            className="shrink-0 rounded-lg p-1 text-stone-400 transition-colors hover:text-stone-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
