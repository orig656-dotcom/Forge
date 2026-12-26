import { useCallback, useEffect, useRef, useState } from 'react';
import { Undo2, X } from 'lucide-react';

/** How long the undo toast stays on screen (task requirement: at least 5 seconds). */
export const UNDO_TOAST_MS = 6000;

export type UndoToastState = { message: string } | null;

/**
 * Reusable undo-toast state. Call `showUndo(message, restore)` right after a
 * delete: the toast appears for UNDO_TOAST_MS and tapping "ביטול" runs
 * `restore`, which must put the deleted item back exactly as it was
 * (snapshot the item — and its position — before deleting it).
 */
export function useUndoToast(durationMs: number = UNDO_TOAST_MS) {
  const [undo, setUndo] = useState<UndoToastState>(null);
  const restoreRef = useRef<(() => void | Promise<void>) | null>(null);
  const timerRef = useRef<number | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => clearTimer, [clearTimer]);

  const showUndo = useCallback(
    (message: string, restore: () => void | Promise<void>) => {
      clearTimer();
      restoreRef.current = restore;
      setUndo({ message });
      timerRef.current = window.setTimeout(() => {
        restoreRef.current = null;
        setUndo(null);
      }, durationMs);
    },
    [clearTimer, durationMs],
  );

  const handleUndo = useCallback(() => {
    clearTimer();
    const restore = restoreRef.current;
    restoreRef.current = null;
    setUndo(null);
    void restore?.();
  }, [clearTimer]);

  const dismiss = useCallback(() => {
    clearTimer();
    restoreRef.current = null;
    setUndo(null);
  }, [clearTimer]);

  return { undo, showUndo, handleUndo, dismiss };
}

type Props = {
  undo: UndoToastState;
  onUndo: () => void;
  onDismiss: () => void;
  durationMs?: number;
};

/** Fixed toast shown above the bottom nav with a "ביטול" (Undo) action. */
export default function UndoToast({ undo, onUndo, onDismiss, durationMs = UNDO_TOAST_MS }: Props) {
  if (!undo) return null;
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-24 z-50 mx-auto flex max-w-lg justify-center px-4">
      <div className="pointer-events-auto w-full animate-fade-up overflow-hidden rounded-2xl border border-stone-700 bg-stone-900/95 shadow-2xl backdrop-blur">
        <div className="flex items-center gap-3 px-4 py-3">
          <p className="min-w-0 flex-1 text-sm font-semibold text-stone-200">{undo.message}</p>
          <button
            onClick={onUndo}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-400 px-4 py-2 text-sm font-extrabold text-stone-950 transition-colors hover:bg-emerald-300 active:scale-95"
          >
            <Undo2 className="h-4 w-4" /> ביטול
          </button>
          <button onClick={onDismiss} aria-label="סגירת ההודעה" className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-stone-400 transition-colors hover:bg-stone-800 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div
          key={undo.message}
          className="undo-countdown-bar h-0.5 bg-emerald-400"
          style={{ animationDuration: `${durationMs}ms` }}
        />
      </div>
    </div>
  );
}
