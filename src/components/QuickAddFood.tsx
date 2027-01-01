import { useState } from 'react';
import { MEAL_LABELS, type Macros, type MealId } from '@/lib/food';

export type QuickAddInput = {
  name: string;
  totals: Macros;
  grams: number;
};

type Props = {
  meal: MealId;
  onAdd: (input: QuickAddInput) => void;
  onCancel: () => void;
};

const num = (v: string) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : NaN;
};

/**
 * Quick Add (MyFitnessPal-style): the totals actually eaten for one portion —
 * calories, protein, carbs and fat — no per-100g math. Name and grams are
 * optional; at least one of the four values must be above 0.
 */
export default function QuickAddFood({ meal, onAdd, onCancel }: Props) {
  const [name, setName] = useState('');
  const [kcal, setKcal] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');
  const [grams, setGrams] = useState('');
  const [error, setError] = useState<string | null>(null);

  const values = { kcal: num(kcal), protein: num(protein), carbs: num(carbs), fat: num(fat) };
  const anyInvalid = [values.kcal, values.protein, values.carbs, values.fat, num(grams)].some((n) => !Number.isNaN(n) && n < 0);
  const anyValue = [values.kcal, values.protein, values.carbs, values.fat].some((n) => Number.isFinite(n) && n > 0);
  const canAdd = anyValue && !anyInvalid;

  const submit = () => {
    if (anyInvalid) return setError('הערכים צריכים להיות מספרים חיוביים.');
    if (!anyValue) return setError('הזינו לפחות קלוריות, חלבון, פחמימות או שומן.');
    setError(null);
    onAdd({
      name,
      totals: {
        kcal: Number.isFinite(values.kcal) ? values.kcal : 0,
        protein: Number.isFinite(values.protein) ? values.protein : 0,
        carbs: Number.isFinite(values.carbs) ? values.carbs : 0,
        fat: Number.isFinite(values.fat) ? values.fat : 0,
      },
      grams: Number.isFinite(num(grams)) ? Math.max(0, num(grams)) : 0,
    });
  };

  return (
    <div className="space-y-3 rounded-2xl border border-emerald-400/30 bg-emerald-400/5 p-4">
      <p className="text-sm font-bold text-white">הוספה מהירה — הערכים של המנה שאכלתם</p>
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="שם המאכל (אופציונלי)"
        className="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2.5 text-sm text-white placeholder:text-stone-500 focus:border-emerald-400/60 focus:outline-none"
      />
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
        <label htmlFor="quick-grams" className="text-sm font-semibold text-stone-400">
          משקל המנה (גרם, אופציונלי)
        </label>
        <input
          id="quick-grams"
          type="number"
          inputMode="decimal"
          min={0}
          value={grams}
          onChange={(e) => setGrams(e.target.value)}
          placeholder="גרם"
          className="num w-24 rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-sm font-bold text-white placeholder:text-stone-500 focus:border-emerald-400/60 focus:outline-none"
        />
      </div>
      {error && (
        <p role="alert" className="text-xs font-bold text-red-300">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button
          onClick={submit}
          disabled={!canAdd}
          className="flex-1 rounded-2xl bg-emerald-400 px-4 py-2.5 text-sm font-extrabold text-stone-950 transition-colors hover:bg-emerald-300 disabled:cursor-not-allowed disabled:bg-stone-800 disabled:text-stone-600"
        >
          הוספה ל{MEAL_LABELS[meal]}
        </button>
        <button
          onClick={onCancel}
          className="rounded-2xl border border-stone-700 px-4 py-2.5 text-sm font-bold text-stone-300 transition-colors hover:bg-stone-800"
        >
          ביטול
        </button>
      </div>
    </div>
  );
}
