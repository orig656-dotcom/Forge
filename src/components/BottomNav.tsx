import { Dumbbell, Images, LineChart, ScanLine, Salad, Users } from 'lucide-react';

export type Tab = 'scan' | 'legacy' | 'train' | 'fuel' | 'community' | 'progress';

export const TABS: { id: Tab; label: string; icon: typeof ScanLine }[] = [
  { id: 'scan', label: 'סריקה', icon: ScanLine },
  { id: 'legacy', label: 'צ׳ק-אין', icon: Images },
  { id: 'train', label: 'אימונים', icon: Dumbbell },
  { id: 'fuel', label: 'תזונה', icon: Salad },
  { id: 'community', label: 'קהילה', icon: Users },
  { id: 'progress', label: 'התקדמות', icon: LineChart },
];

type Props = {
  active: Tab;
  onChange: (tab: Tab) => void;
};

export default function BottomNav({ active, onChange }: Props) {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-stone-900 bg-stone-950/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg">
      <div className="mx-auto grid max-w-lg grid-cols-6">
        {TABS.map(({ id, label, icon: Icon }) => {
          const isActive = id === active;
          return (
            <button
              key={id}
              onClick={() => onChange(id)}
              aria-current={isActive ? 'page' : undefined}
              className="group relative flex flex-col items-center gap-1 py-2.5"
            >
              <span
                className={`grid h-8 w-12 place-items-center rounded-full transition-all duration-300 ${
                  isActive ? 'bg-emerald-400/15 text-emerald-300' : 'text-stone-500 group-hover:text-stone-300'
                }`}
              >
                <Icon className={`h-5 w-5 transition-transform duration-300 ${isActive ? 'scale-110' : ''}`} />
              </span>
              <span className={`whitespace-nowrap text-[11px] font-semibold ${isActive ? 'text-white' : 'text-stone-500'}`}>{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
