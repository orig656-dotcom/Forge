import { useState } from 'react';
import { Search } from 'lucide-react';
import ExerciseCard from '@/components/ExerciseCard';
import { CATEGORY_LABELS, EXERCISES, type MuscleCategory } from '@/data/exercises';

type Filter = 'all' | MuscleCategory;

const FILTERS: Filter[] = ['all', 'chest', 'back', 'shoulders', 'arms', 'legs', 'core'];

type Props = {
  /** The user's current level (from XP). Exercises with unlockLevel above it render as locked cards. */
  currentLevel?: number;
};

export default function ExerciseLibrary({ currentLevel = 1 }: Props) {
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');

  const q = query.trim().toLowerCase();
  const list = EXERCISES.filter(
    (e) =>
      (filter === 'all' || e.category === filter) &&
      (!q || e.he.includes(q) || e.en.toLowerCase().includes(q) || e.target.includes(q)),
  );

  return (
    <div className="animate-fade-up space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold text-white">ספריית תרגילים</h1>
        <p className="mt-2 text-stone-400">
          <span className="num">{EXERCISES.length}</span> תרגילי מפתח עם הסבר טכני מלא: הכנה, ביצוע, נשימה וטעויות נפוצות.
        </p>
        <p className="mt-1 text-sm text-stone-500">
          הרמה הנוכחית שלך: <span className="font-extrabold text-emerald-300">רמה {currentLevel}</span> — חלק מהתרגילים נפתחים ככל שעולים
          רמה.
        </p>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute start-4 top-1/2 h-5 w-5 -translate-y-1/2 text-stone-500" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="חיפוש תרגיל או שריר..."
          className="field py-3.5 ps-12 text-base"
        />
      </div>

      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {FILTERS.map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition-all active:scale-95 ${
              filter === f ? 'bg-white text-stone-950' : 'bg-stone-900 text-stone-400 hover:text-white'
            }`}
          >
            {f === 'all' ? 'הכל' : CATEGORY_LABELS[f]}
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-stone-800 p-8 text-center text-sm text-stone-500">לא נמצאו תרגילים. נסו חיפוש אחר.</p>
      ) : (
        <div className="space-y-4">
          {list.map((e) => (
            <ExerciseCard key={e.id} exercise={e} locked={(e.unlockLevel ?? 1) > currentLevel} currentLevel={currentLevel} />
          ))}
        </div>
      )}
    </div>
  );
}
