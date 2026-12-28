import { Dumbbell, LogIn, UserRound } from 'lucide-react';
import InstallButton from '@/components/InstallButton';

type Props = {
  title: string;
  /** True when an account session exists — the header then shows the sign-in pill instead of nothing extra. The profile icon is always shown. */
  signedIn: boolean;
  onProfile: () => void;
  /** Opens the sign-in sheet directly (one tap, no profile panel in between). */
  onSignIn: () => void;
};

export default function AppHeader({ title, signedIn, onProfile, onSignIn }: Props) {
  return (
    <header className="sticky top-0 z-30 border-b border-stone-900 bg-stone-950/90 backdrop-blur-lg">
      <div className="mx-auto flex max-w-lg items-center gap-3 px-4 py-3">
        <div className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-400 text-stone-950">
          <Dumbbell className="h-5 w-5" />
        </div>
        <div className="flex-1">
          <p className="text-sm font-extrabold tracking-wide text-white">FORGE</p>
          <p className="text-xs text-stone-400">{title}</p>
        </div>
        <InstallButton />
        {/* The profile button is always visible: a signed-out user must still
            be able to open the profile edit panel (age/height/weight/goal,
            settings, backup) without signing in first. */}
        <button
          onClick={onProfile}
          aria-label="עריכת פרופיל"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-stone-800 bg-stone-900 text-stone-300 transition-all hover:border-emerald-400/60 hover:text-white active:scale-95"
        >
          <UserRound className="h-5 w-5" />
        </button>
        {!signedIn && (
          <button
            onClick={onSignIn}
            className="flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-emerald-400 px-4 text-sm font-extrabold text-stone-950 transition-all hover:bg-emerald-300 active:scale-95"
          >
            <LogIn className="h-4 w-4" />
            התחברות
          </button>
        )}
      </div>
    </header>
  );
}
