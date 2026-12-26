import { Dumbbell, UserRound } from 'lucide-react';
import InstallButton from '@/components/InstallButton';

type Props = {
  title: string;
  onProfile: () => void;
};

export default function AppHeader({ title, onProfile }: Props) {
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
        <button
          onClick={onProfile}
          aria-label="עריכת פרופיל"
          className="grid h-10 w-10 place-items-center rounded-full border border-stone-800 bg-stone-900 text-stone-300 transition-all hover:border-emerald-400/60 hover:text-white active:scale-95"
        >
          <UserRound className="h-5 w-5" />
        </button>
      </div>
    </header>
  );
}
