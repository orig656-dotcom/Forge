import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

/**
 * The one shared section style for tabs: rounded-2xl card, p-4, section
 * titles text-base font-extrabold. The single hero/primary card per tab
 * may keep rounded-3xl p-5 instead.
 *
 * Light mode keeps working because every colour here is a stone/emerald
 * utility that index.css remaps under `html.light` — no dark-only colours.
 */
export function Section({
  title,
  icon: Icon,
  subtitle,
  action,
  children,
  className = '',
}: {
  title?: string;
  icon?: LucideIcon;
  subtitle?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-2xl border border-stone-800 bg-stone-900 p-4 ${className}`}>
      {(title || action) && (
        <div className="mb-3 flex items-center gap-2">
          {Icon && <Icon className="h-5 w-5 shrink-0 text-emerald-300" />}
          {title && <h2 className="min-w-0 flex-1 text-base font-extrabold text-white">{title}</h2>}
          {action}
        </div>
      )}
      {subtitle && <p className="mb-3 text-xs leading-snug text-stone-400">{subtitle}</p>}
      {children}
    </section>
  );
}

/** Primary button: emerald, rounded-full, px-4 py-2.5, text-sm font-extrabold. */
export const BTN_PRIMARY =
  'inline-flex w-full items-center justify-center gap-2 rounded-full bg-emerald-400 px-4 py-2.5 text-sm font-extrabold text-stone-950 transition-all hover:bg-emerald-300 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-stone-800 disabled:text-stone-500';

/** Primary button, inline (not full width) — for buttons inside a row. */
export const BTN_PRIMARY_INLINE =
  'inline-flex items-center justify-center gap-2 rounded-full bg-emerald-400 px-4 py-2.5 text-sm font-extrabold text-stone-950 transition-all hover:bg-emerald-300 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-stone-800 disabled:text-stone-500';

/** Secondary button: bordered, rounded-full, px-4 py-2.5, text-sm font-bold. */
export const BTN_SECONDARY =
  'inline-flex w-full items-center justify-center gap-2 rounded-full border border-stone-700 px-4 py-2.5 text-sm font-bold text-stone-200 transition-all hover:border-stone-500 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50';

/** Secondary button, inline (not full width). */
export const BTN_SECONDARY_INLINE =
  'inline-flex items-center justify-center gap-2 rounded-full border border-stone-700 px-4 py-2.5 text-sm font-bold text-stone-200 transition-all hover:border-stone-500 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50';

/** Small primary button for inline actions inside cards (join/share/add). */
export const BTN_PRIMARY_SM =
  'inline-flex items-center justify-center gap-1.5 rounded-full bg-emerald-400 px-4 py-2.5 text-sm font-extrabold text-stone-950 transition-colors hover:bg-emerald-300 active:scale-95 disabled:cursor-not-allowed disabled:bg-stone-800 disabled:text-stone-500';

/** Small secondary button (white on dark, e.g. import/add friend). */
export const BTN_SECONDARY_SM =
  'inline-flex items-center justify-center gap-1.5 rounded-full bg-white px-4 py-2.5 text-sm font-extrabold text-stone-950 transition-colors hover:bg-stone-200 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50';

/** Quiet text button (tertiary): no background, stone text. */
export const BTN_GHOST =
  'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-stone-400 transition-colors hover:bg-stone-800 hover:text-stone-200';
