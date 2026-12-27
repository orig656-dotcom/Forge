import { Cloud, LogIn } from 'lucide-react';

type Props = {
  /** Opens the sign-in sheet (same sheet as the header button). */
  onSignIn: () => void;
};

/**
 * Compact sign-in card on the home screen, shown only while signed out.
 * One line with the benefit in plain Hebrew + one button. It says nothing
 * about sync internals — just what the user gets: cloud backup, sync
 * between devices, and live groups.
 */
export default function SignInCard({ onSignIn }: Props) {
  return (
    <section className="flex items-center gap-3 rounded-3xl border border-emerald-400/25 bg-emerald-400/10 p-4">
      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-emerald-400/15 text-emerald-300">
        <Cloud className="h-5 w-5" />
      </div>
      <p className="min-w-0 flex-1 text-sm font-semibold leading-snug text-stone-200">
        התחברו כדי לגבות את הנתונים בענן, לסנכרן בין מכשירים ולהצטרף לקבוצות חיות.
      </p>
      <button
        onClick={onSignIn}
        className="flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-400 px-4 py-2.5 text-sm font-extrabold text-stone-950 transition-all hover:bg-emerald-300 active:scale-95"
      >
        <LogIn className="h-4 w-4" />
        התחברות / הרשמה
      </button>
    </section>
  );
}
