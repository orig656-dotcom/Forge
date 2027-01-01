import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import Sheet from '@/components/Sheet';
import { updateFoodEntry, type FoodEntry } from '@/lib/food';

type Props = {
  /** Null = closed. */
  entry: FoodEntry | null;
  onClose: () => void;
  onSave: (updated: FoodEntry) => void;
  onDelete: (id: string) => void;
};

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 10) / 10));

/**
 * Edit a logged food entry in place: grams, calories, protein, carbs and fat.
 * The stored totals are edited directly — nothing is rescaled, and for an
 * entry built from a library food the override applies to this entry only.
 */
export default function EditFoodEntrySheet({ entry, onClose, onSave, onDelete }: Props) {
  return (
    <Sheet open={!!entry} onClose={onClose} title="עריכת מאכל">
      {entry && <EditForm key={entry.id} entry={entry} onClose={onClose} onSave={onSave} onDelete={onDelete} />}
    </Sheet>
  );
}

function EditForm({ entry, onClose, onSave, onDelete }: { entry: FoodEntry; onClose: () => void; onSave: (u: FoodEntry) => void; onDelete: (id: string) => void }) {
  const [grams, setGrams] = useState(fmt(entry.grams));
  const [kcal, setKcal] = useState(fmt(entry.kcal));
  const [protein, setProtein] = useState(fmt(entry.protein));
  const [carbs, setCarbs] = useState(fmt(entry.carbs));
  const [fat, setFat] = useState(fmt(entry.fat));
  const [error, setError] = useState<string | null>(null);

  const nums = {
    grams: Number(grams),
    kcal: Number(kcal),
    protein: Number(protein),
    carbs: Number(carbs),
    fat: Number(fat),
  };
  const anyInvalid = Object.values(nums).some((n) => !Number.isFinite(n) || n < 0);
  const anyValue = [nums.kcal, nums.protein, nums.carbs, nums.fat].some((n) => Number.isFinite(n) && n > 0);
  const canSave = anyValue && !anyInvalid;

  const save = () => {
    if (anyInvalid) return setError('הערכים צריכים להיות מספרים חיוביים.');
    if (!anyValue) return setError('הזינו לפחות קלוריות, חלבון, פחמימות או שומן.');
    setError(null);
    onSave(
      updateFoodEntry(entry, {
        grams: nums.grams,
        kcal: nums.kcal,
        protein: nums.protein,
        carbs: nums.carbs,
        fat: nums.fat,
      }),
    );
    onClose();
  };

  return (
    <div className="space-y-3">
      <p className="text-sm font-bold text-white">{entry.name}</p>
      {entry.foodId && (
        <p className="text-xs text-stone-400">העריכה משפיעה רק על הרשומה הזו — הערכים בספריית המאכלים לא משתנים.</p>
      )}
      <div className="grid grid-cols-2 gap-2">
        {[
          { label: 'קלוריות', value: kcal, set: setKcal, ph: 'קק"ל' },
          { label: 'חלבון (ג׳)', value: protein, set: setProtein, ph: 'גרם' },
          { label: 'פחמימות (ג׳)', value: carbs, set: setCarbs, ph: 'גרם' },
          { label: 'שומן (ג׳)', value: fat, set: setFat, ph: 'גרם' },
        ].map((f) => (
          <label key={f.label} className="block">
            <span className="mb-1 block text-xs font-semibold text-stone-400">{f.label}</span>
            <input
              type="number"
              inputMode="decimal"
              min={0}
              value={f.value}
              onChange={(e) => f.set(e.target.value)}
              placeholder={f.ph}
              className="num w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-sm text-white placeholder:text-stone-500 focus:border-emerald-400/60 focus:outline-none"
            />
          </label>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <label htmlFor="edit-grams" className="text-sm font-semibold text-stone-400">
          כמות (גרם)
        </label>
        <input
          id="edit-grams"
          type="number"
          inputMode="decimal"
          min={0}
          value={grams}
          onChange={(e) => setGrams(e.target.value)}
          className="num w-24 rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-sm font-bold text-white focus:border-emerald-400/60 focus:outline-none"
        />
      </div>
      {error && (
        <p role="alert" className="text-xs font-bold text-red-300">
          {error}
        </p>
      )}
      <button
        onClick={save}
        disabled={!canSave}
        className="w-full rounded-2xl bg-emerald-400 px-4 py-2.5 text-sm font-extrabold text-stone-950 transition-colors hover:bg-emerald-300 disabled:cursor-not-allowed disabled:bg-stone-800 disabled:text-stone-600"
      >
        שמירת שינויים
      </button>
      <button
        onClick={() => {
          onDelete(entry.id);
          onClose();
        }}
        className="flex w-full items-center justify-center gap-2 rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-sm font-extrabold text-red-300 transition-colors hover:bg-red-500/20"
      >
        <Trash2 className="h-4 w-4" /> מחיקת הרשומה
      </button>
    </div>
  );
}
