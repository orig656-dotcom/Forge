import { Info } from 'lucide-react';

export default function Disclaimer() {
  return (
    <div className="flex gap-3 rounded-2xl border border-stone-800 bg-stone-900/60 p-4 text-xs text-stone-400">
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-stone-500" />
      <p>
        המשוב מבוסס על תמונות. זוהי הכוונה כללית בלבד ואינה ייעוץ רפואי. לפני תחילת תוכנית אימונים חדשה מומלץ
        להתייעץ עם רופא או איש מקצוע מוסמך, במיוחד אם יש פציעה או מצב רפואי.
      </p>
    </div>
  );
}
