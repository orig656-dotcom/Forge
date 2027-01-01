import { useEffect } from 'react';
import { X } from 'lucide-react';

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
};

export default function Sheet({ open, onClose, title, children }: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <button aria-label="סגירה" onClick={onClose} className="absolute inset-0 animate-fade-in bg-black/70 backdrop-blur-sm" />
      {/*
        dvh (not vh): on iOS Safari the visible viewport shrinks while the
        browser toolbars are shown, so 92vh can push the sheet's top —
        with its header — above the visible area. dvh tracks the area the
        user actually sees, so the sheet always fits.
      */}
      <div className="relative max-h-[92dvh] w-full max-w-lg animate-sheet-up overflow-y-auto rounded-t-3xl border border-stone-800 bg-stone-950 sm:rounded-3xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-stone-900 bg-stone-950/95 px-5 py-4 backdrop-blur">
          <p className="font-extrabold text-white">{title}</p>
          <button
            onClick={onClose}
            aria-label="סגירה"
            className="grid h-9 w-9 place-items-center rounded-xl text-stone-400 transition-colors hover:bg-stone-900 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-5 pb-8">{children}</div>
      </div>
    </div>
  );
}
