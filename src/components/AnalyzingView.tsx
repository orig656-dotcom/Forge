import { useEffect, useState } from 'react';
import { ScanLine } from 'lucide-react';
import PoseGuide from '@/components/PoseGuide';

const MESSAGES = [
  'בוחנים את מבט החזית',
  'בודקים את הפרופורציות מהצד',
  'מסתכלים על התפתחות הגב',
  'בונים את מיקוד האימונים שלכם',
];

type Props = {
  /** Called when the user cancels the in-flight analysis. */
  onCancel?: () => void;
};

export default function AnalyzingView({ onCancel }: Props) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setIndex((i) => Math.min(i + 1, MESSAGES.length - 1)), 3500);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="flex animate-fade-up flex-col items-center py-12 text-center">
      <div className="relative h-64 w-40 overflow-hidden rounded-3xl border border-stone-800 bg-stone-900">
        <PoseGuide pose="front" className="absolute inset-0 m-auto h-[85%] text-emerald-400/60" />
        <div className="absolute inset-x-0 top-0 h-full animate-scan">
          <div className="h-0.5 w-full bg-emerald-400 shadow-[0_0_24px_6px_rgba(52,211,153,0.45)]" />
        </div>
      </div>
      <div className="mt-8 flex items-center gap-2 text-emerald-300">
        <ScanLine className="h-5 w-5" />
        <span className="text-sm font-semibold uppercase tracking-wider">מנתחים</span>
      </div>
      <p key={index} className="mt-3 animate-fade-up text-xl font-semibold text-white">
        {MESSAGES[index]}
      </p>
      <p className="mt-2 max-w-xs text-sm text-stone-400">
        זה לוקח בדרך כלל <span className="num">15–30</span> שניות. השאירו את המסך פתוח.
      </p>
      {onCancel && (
        <button
          onClick={onCancel}
          className="mt-8 rounded-2xl border border-stone-700 px-6 py-3 text-sm font-bold text-stone-200 transition-all hover:border-stone-500 hover:text-white active:scale-[0.98]"
        >
          ביטול
        </button>
      )}
    </div>
  );
}
