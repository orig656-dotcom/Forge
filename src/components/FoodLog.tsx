import { useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Flame, Pencil, Plus, ScanBarcode, Search, Trash2, UtensilsCrossed, Zap } from 'lucide-react';
import { searchFoods, type Food } from '@/data/foods';
import BarcodeScanner from '@/components/BarcodeScanner';
import EditFoodEntrySheet from '@/components/EditFoodEntrySheet';
import QuickAddFood, { type QuickAddInput } from '@/components/QuickAddFood';
import type { OffProduct } from '@/lib/barcode';
import UndoToast, { useUndoToast } from '@/components/UndoToast';
import {
  FOOD_LOG_KEY,
  MEAL_LABELS,
  MEAL_ORDER,
  bankFoodQuest,
  buildCustomEntry,
  buildEntry,
  buildQuickEntry,
  dayLabel,
  entriesForDay,
  entryDisplayName,
  macrosForFood,
  shiftDayKey,
  totalsVsTargets,
  type FoodEntry,
  type Macros,
  type MealId,
} from '@/lib/food';
import type { Targets } from '@/lib/nutrition';
import { formatDate } from '@/lib/format';
import { todayKey, type RetentionState } from '@/lib/retention';
import { useStoredState } from '@/lib/storage';

type Props = {
  /** Daily calorie/macro targets from computeTargets (the user's plan). */
  targets: Targets;
  /** Retention state — when provided, logging food banks the "log-extra" quest for the day. */
  retention?: RetentionState;
  onRetentionChange?: (next: RetentionState | ((prev: RetentionState) => RetentionState)) => void;
};

const GRAM_CHIPS = [50, 100, 150, 200];

const MACRO_BARS = [
  { key: 'protein', label: 'חלבון', bar: 'bg-emerald-400', text: 'text-emerald-300' },
  { key: 'carbs', label: 'פחמימות', bar: 'bg-amber-400', text: 'text-amber-300' },
  { key: 'fat', label: 'שומן', bar: 'bg-sky-400', text: 'text-sky-300' },
] as const;

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

function ProgressRow({ label, value, target, unit, bar, text }: { label: string; value: number; target: number; unit: string; bar: string; text: string }) {
  const pct = target > 0 ? Math.min(100, Math.round((value / target) * 100)) : 0;
  const over = target > 0 && value > target;
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <p className={`font-bold ${text}`}>{label}</p>
        <p className="text-stone-300">
          <span className="num font-extrabold text-white">{fmt(value)}</span>
          <span className="text-stone-500"> / </span>
          <span className="num">{fmt(target)}</span> {unit}
          {over && <span className="ms-2 text-xs font-bold text-red-300">חריגה</span>}
        </p>
      </div>
      <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-stone-800" dir="ltr">
        <div className={`${bar} h-full rounded-full transition-[width] duration-500 ${over ? 'bg-red-400' : ''}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export default function FoodLog({ targets, retention, onRetentionChange }: Props) {
  const [entries, setEntries] = useStoredState<FoodEntry[]>(FOOD_LOG_KEY, []);
  const { undo, showUndo, handleUndo, dismiss: dismissUndo } = useUndoToast();
  const [meal, setMeal] = useState<MealId>('breakfast');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Food | null>(null);
  const [grams, setGrams] = useState('100');
  /** Which add form is open: search (default), manual per-100g food, or quick totals. */
  const [addMode, setAddMode] = useState<'search' | 'custom' | 'quick'>('search');
  const [editing, setEditing] = useState<FoodEntry | null>(null);
  const [showScanner, setShowScanner] = useState(false);
  const [scannedNote, setScannedNote] = useState<string | null>(null);
  const [customName, setCustomName] = useState('');
  const [customKcal, setCustomKcal] = useState('');
  const [customProtein, setCustomProtein] = useState('');
  const [customCarbs, setCustomCarbs] = useState('');
  const [customFat, setCustomFat] = useState('');

  const today = todayKey();
  /** The day being viewed — today by default; entries are stored per-date (see lib/food). */
  const [selectedDay, setSelectedDay] = useState(today);
  const isToday = selectedDay === today;
  const dayEntries = useMemo(() => entriesForDay(entries, selectedDay), [entries, selectedDay]);
  const vs = useMemo(() => totalsVsTargets(dayEntries, targets), [dayEntries, targets]);
  const results = useMemo(() => searchFoods(query).slice(0, 8), [query]);
  const gramsNum = Math.max(0, Number(grams) || 0);
  const preview: Macros | null = selected && gramsNum > 0 ? macrosForFood(selected, gramsNum) : null;
  const questBanked = retention?.questDays[today]?.includes('log-extra') ?? false;
  /** Noon local time on the viewed day — toDateKey() reads it back as that day. */
  const selectedDayIso = `${selectedDay}T12:00:00`;

  /**
   * XP: only logging for TODAY banks the daily "log-extra" quest (+30 XP).
   * Adding or editing entries on a past day never touches the quest — past
   * days' quests are already closed.
   */
  const bankQuest = () => {
    if (!isToday) return;
    if (retention && onRetentionChange) onRetentionChange((prev) => bankFoodQuest(prev, today));
  };

  /**
   * Barcode found (camera scan or manual number, via Open Food Facts): fill
   * the manual-entry form with the product's name and per-100g macros — the
   * user can still adjust the grams and the values before confirming.
   */
  const handleBarcodeFound = (product: OffProduct) => {
    setCustomName(product.name);
    setCustomKcal(String(product.per100.kcal));
    setCustomProtein(String(product.per100.protein));
    setCustomCarbs(String(product.per100.carbs));
    setCustomFat(String(product.per100.fat));
    setGrams('100');
    setAddMode('custom');
    setShowScanner(false);
    setScannedNote(`נמצא ב־Open Food Facts: ${product.name}${product.brand ? ` (${product.brand})` : ''} — בדקו את הערכים ואשרו.`);
  };

  const addSelected = () => {
    if (!selected || gramsNum <= 0) return;
    setEntries((prev) => [...prev, buildEntry({ meal, food: selected, grams: gramsNum, date: selectedDayIso })]);
    bankQuest();
    setSelected(null);
    setGrams('100');
    setQuery('');
  };

  const addCustom = () => {
    const name = customName.trim();
    const kcal = Number(customKcal);
    if (!name || gramsNum <= 0 || !Number.isFinite(kcal) || kcal < 0) return;
    const per100: Macros = {
      kcal,
      protein: Math.max(0, Number(customProtein) || 0),
      carbs: Math.max(0, Number(customCarbs) || 0),
      fat: Math.max(0, Number(customFat) || 0),
    };
    setEntries((prev) => [...prev, buildCustomEntry({ meal, name, grams: gramsNum, per100, date: selectedDayIso })]);
    bankQuest();
    setAddMode('search');
    setScannedNote(null);
    setCustomName('');
    setCustomKcal('');
    setCustomProtein('');
    setCustomCarbs('');
    setCustomFat('');
    setGrams('100');
  };

  /**
   * Quick Add: totals actually eaten, stored directly — counts in the meal
   * total and the daily totals exactly like any other entry.
   */
  const addQuick = (input: QuickAddInput) => {
    setEntries((prev) => [
      ...prev,
      buildQuickEntry({ meal, name: input.name, totals: input.totals, grams: input.grams, date: selectedDayIso }),
    ]);
    bankQuest();
    setAddMode('search');
  };

  const removeEntry = (id: string) => {
    const index = entries.findIndex((e) => e.id === id);
    if (index === -1) return;
    const removed = entries[index];
    setEntries((prev) => prev.filter((e) => e.id !== id));
    showUndo(`״${entryDisplayName(removed)}״ נמחק מהיומן`, () => {
      setEntries((prev) => {
        const next = [...prev];
        next.splice(Math.min(index, next.length), 0, removed);
        return next;
      });
    });
  };

  const kcalPct = Math.min(100, Math.round(vs.progress.kcal * 100));

  return (
    <div className="space-y-4">
      <div className="animate-fade-up">
        <div className="flex items-center gap-3">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-400/15 text-emerald-300">
            <UtensilsCrossed className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-white">יומן אוכל</h1>
            <p className="text-sm text-stone-400">
              {isToday ? 'תעדו מה אכלתם היום ועקבו אחרי היעד' : 'צפייה ועריכה של יום קודם ביומן'}
            </p>
          </div>
        </div>
        {retention && isToday && questBanked && (
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-400/10 px-2.5 py-1 text-xs font-bold text-emerald-300">
            <Check className="h-3.5 w-3.5" /> תיעוד נוסף נרשם היום · +30 XP
          </p>
        )}
      </div>

      {/* Date navigation — entries are stored per-date, so any past day can be viewed and edited */}
      <div className="animate-fade-up flex items-center gap-2 rounded-2xl border border-stone-800 bg-stone-900 px-2 py-2">
        <button
          onClick={() => setSelectedDay((d) => shiftDayKey(d, -1))}
          aria-label="היום הקודם"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-stone-300 transition-colors hover:bg-stone-800"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
        <div className="min-w-0 flex-1 text-center">
          <p className="truncate text-sm font-extrabold text-white">{dayLabel(selectedDay)}</p>
          {!isToday && <p className="text-[11px] text-stone-500">הוספה לימים קודמים לא מזכה ב-XP של המשימה היומית</p>}
        </div>
        <input
          type="date"
          value={selectedDay}
          max={today}
          onChange={(e) => {
            if (e.target.value) setSelectedDay(e.target.value);
          }}
          aria-label="בחירת תאריך"
          className="w-[8.5rem] shrink-0 rounded-xl border border-stone-700 bg-stone-950 px-2 py-2 text-center text-sm font-bold text-white focus:border-emerald-400/60 focus:outline-none"
        />
        <button
          onClick={() => setSelectedDay((d) => shiftDayKey(d, 1))}
          disabled={isToday}
          aria-label="היום הבא"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-stone-300 transition-colors hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-30"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        {!isToday && (
          <button
            onClick={() => setSelectedDay(today)}
            className="shrink-0 rounded-xl bg-emerald-400 px-3 py-2 text-xs font-extrabold text-stone-950 transition-colors hover:bg-emerald-300"
          >
            חזרה להיום
          </button>
        )}
      </div>

      {/* Daily totals vs plan targets */}
      <section className="animate-fade-up rounded-3xl border border-stone-800 bg-stone-900 p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/10 px-2.5 py-1 text-xs font-bold text-emerald-300">
              <Flame className="h-3.5 w-3.5" /> {isToday ? 'היום עד כה' : dayLabel(selectedDay)}
            </p>
            <p className="mt-3 flex items-baseline gap-2">
              <span className="num text-4xl font-extrabold tracking-tight text-white">{vs.totals.kcal.toLocaleString('en-US')}</span>
              <span className="text-base font-bold text-stone-400">/ {targets.kcal.toLocaleString('en-US')} קק"ל</span>
            </p>
            <p className="mt-1 text-sm font-semibold text-stone-400">
              {vs.remainingKcal >= 0 ? (
                <>
                  נשארו <span className="num font-extrabold text-emerald-300">{vs.remainingKcal.toLocaleString('en-US')}</span> קק"ל{' '}
                  {isToday ? 'להיום' : 'ליום הזה'}
                </>
              ) : (
                <>
                  חרגתם ב-<span className="num font-extrabold text-red-300">{Math.abs(vs.remainingKcal).toLocaleString('en-US')}</span> קק"ל מהיעד
                </>
              )}
            </p>
          </div>
        </div>
        <div className="mt-4 h-3 overflow-hidden rounded-full bg-stone-800" dir="ltr">
          <div
            className={`h-full rounded-full transition-[width] duration-500 ${vs.remainingKcal < 0 ? 'bg-red-400' : 'bg-emerald-400'}`}
            style={{ width: `${kcalPct}%` }}
          />
        </div>
        <div className="mt-4 space-y-3">
          {MACRO_BARS.map((m) => (
            <ProgressRow
              key={m.key}
              label={m.label}
              value={vs.totals[m.key]}
              target={vs.targets[m.key]}
              unit="ג׳"
              bar={m.bar}
              text={m.text}
            />
          ))}
        </div>
      </section>

      {/* Add food */}
      <section className="animate-fade-up space-y-3 rounded-3xl border border-stone-800 bg-stone-900 p-5">
        <p className="text-sm font-bold text-white">הוספת אוכל</p>

        <button
          onClick={() => {
            setScannedNote(null);
            setShowScanner((v) => !v);
          }}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border border-emerald-400/40 bg-emerald-400/10 px-4 py-2.5 text-sm font-extrabold text-emerald-300 transition-colors hover:bg-emerald-400/20"
        >
          <ScanBarcode className="h-4 w-4" />
          סריקת ברקוד של מוצר
        </button>

        {showScanner && <BarcodeScanner onFound={handleBarcodeFound} onClose={() => setShowScanner(false)} />}

        {scannedNote && (
          <p role="status" className="rounded-xl bg-emerald-400/10 px-3 py-2.5 text-sm font-semibold text-emerald-300">
            {scannedNote}
          </p>
        )}

        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="ארוחה">
          {MEAL_ORDER.map((m) => (
            <button
              key={m}
              role="tab"
              aria-selected={meal === m}
              onClick={() => setMeal(m)}
              className={`rounded-full px-3 py-1.5 text-xs font-bold transition-colors ${
                meal === m ? 'bg-emerald-400 text-stone-950' : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
              }`}
            >
              {MEAL_LABELS[m]}
            </button>
          ))}
        </div>

        {addMode === 'search' && (
          <>
            <div className="relative">
              <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500" />
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSelected(null);
                }}
                placeholder="חיפוש מאכל — חזה עוף, אורז, קוטג׳..."
                className="w-full rounded-2xl border border-stone-700 bg-stone-950 py-2.5 pe-3 ps-9 text-sm text-white placeholder:text-stone-500 focus:border-emerald-400/60 focus:outline-none"
              />
            </div>

            {query.trim() && !selected && (
              <ul className="divide-y divide-stone-800 overflow-hidden rounded-2xl border border-stone-800">
                {results.length === 0 && <li className="p-4 text-sm text-stone-400">לא נמצא מאכל — אפשר להוסיף אותו עם ״מאכל חדש״ או ״הוספה מהירה״ למטה.</li>}
                {results.map((f) => (
                  <li key={f.id}>
                    <button
                      onClick={() => {
                        setSelected(f);
                        setGrams(String(f.serving?.grams ?? 100));
                      }}
                      className="flex w-full items-center justify-between gap-3 p-3 text-start transition-colors hover:bg-stone-800/60"
                    >
                      <span>
                        <span className="block text-sm font-bold text-white">{f.he}</span>
                        <span className="text-xs text-stone-500">
                          <span className="num">{f.kcal}</span> קק"ל · <span className="num">{f.protein}</span> ח׳ ·{' '}
                          <span className="num">{f.carbs}</span> פ׳ · <span className="num">{f.fat}</span> ש׳ / 100 ג׳
                        </span>
                      </span>
                      <Plus className="h-4 w-4 shrink-0 text-emerald-300" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {selected && (
              <div className="space-y-3 rounded-2xl border border-emerald-400/30 bg-emerald-400/5 p-4">
                <p className="text-sm font-bold text-white">{selected.he}</p>
                {selected.serving && <p className="text-xs text-stone-400">{selected.serving.label}</p>}
                <div className="flex items-center gap-2">
                  <label htmlFor="food-grams" className="text-sm font-semibold text-stone-400">
                    כמות (גרם)
                  </label>
                  <input
                    id="food-grams"
                    type="number"
                    inputMode="decimal"
                    min={1}
                    value={grams}
                    onChange={(e) => setGrams(e.target.value)}
                    className="num w-24 rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-sm font-bold text-white focus:border-emerald-400/60 focus:outline-none"
                  />
                  <div className="flex gap-1">
                    {GRAM_CHIPS.map((g) => (
                      <button
                        key={g}
                        onClick={() => setGrams(String(g))}
                        className={`num rounded-full px-2.5 py-1 text-xs font-bold transition-colors ${
                          gramsNum === g ? 'bg-emerald-400 text-stone-950' : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
                        }`}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </div>
                {preview && (
                  <p className="text-sm text-stone-300">
                    <span className="num font-extrabold text-white">{preview.kcal}</span> קק"ל · חלבון{' '}
                    <span className="num font-bold text-emerald-300">{fmt(preview.protein)}</span> ג׳ · פחמימות{' '}
                    <span className="num font-bold text-amber-300">{fmt(preview.carbs)}</span> ג׳ · שומן{' '}
                    <span className="num font-bold text-sky-300">{fmt(preview.fat)}</span> ג׳
                  </p>
                )}
                <div className="flex gap-2">
                  <button
                    onClick={addSelected}
                    disabled={gramsNum <= 0}
                    className="flex-1 rounded-2xl bg-emerald-400 px-4 py-2.5 text-sm font-extrabold text-stone-950 transition-colors hover:bg-emerald-300 disabled:cursor-not-allowed disabled:bg-stone-800 disabled:text-stone-600"
                  >
                    הוספה ל{MEAL_LABELS[meal]}
                  </button>
                  <button
                    onClick={() => setSelected(null)}
                    className="rounded-2xl border border-stone-700 px-4 py-2.5 text-sm font-bold text-stone-300 transition-colors hover:bg-stone-800"
                  >
                    ביטול
                  </button>
                </div>
              </div>
            )}

            <div className="flex gap-2">
              <button
                onClick={() => setAddMode('quick')}
                className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-emerald-400 px-4 py-2.5 text-sm font-extrabold text-stone-950 transition-colors hover:bg-emerald-300"
              >
                <Zap className="h-4 w-4" /> הוספה מהירה
              </button>
              <button
                onClick={() => setAddMode('custom')}
                className="flex flex-1 items-center justify-center gap-2 rounded-2xl border border-stone-700 px-4 py-2.5 text-sm font-extrabold text-stone-200 transition-colors hover:bg-stone-800"
              >
                <Plus className="h-4 w-4" /> מאכל חדש
              </button>
            </div>
          </>
        )}
        {addMode === 'quick' && <QuickAddFood meal={meal} onAdd={addQuick} onCancel={() => setAddMode('search')} />}
        {addMode === 'custom' && (
          <div className="space-y-3 rounded-2xl border border-stone-700 bg-stone-950/60 p-4">
            <p className="text-sm font-bold text-white">מאכל ידני — ערכים ל-100 גרם</p>
            <input
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="שם המאכל"
              className="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2.5 text-sm text-white placeholder:text-stone-500 focus:border-emerald-400/60 focus:outline-none"
            />
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: 'קלוריות', value: customKcal, set: setCustomKcal, ph: 'קק"ל' },
                { label: 'חלבון (ג׳)', value: customProtein, set: setCustomProtein, ph: 'גרם' },
                { label: 'פחמימות (ג׳)', value: customCarbs, set: setCustomCarbs, ph: 'גרם' },
                { label: 'שומן (ג׳)', value: customFat, set: setCustomFat, ph: 'גרם' },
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
              <label htmlFor="custom-grams" className="text-sm font-semibold text-stone-400">
                כמות (גרם)
              </label>
              <input
                id="custom-grams"
                type="number"
                inputMode="decimal"
                min={1}
                value={grams}
                onChange={(e) => setGrams(e.target.value)}
                className="num w-24 rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-sm font-bold text-white focus:border-emerald-400/60 focus:outline-none"
              />
            </div>
            <div className="flex gap-2">
              <button
                onClick={addCustom}
                disabled={!customName.trim() || gramsNum <= 0 || !customKcal.trim()}
                className="flex-1 rounded-2xl bg-emerald-400 px-4 py-2.5 text-sm font-extrabold text-stone-950 transition-colors hover:bg-emerald-300 disabled:cursor-not-allowed disabled:bg-stone-800 disabled:text-stone-600"
              >
                הוספה ל{MEAL_LABELS[meal]}
              </button>
              <button
                onClick={() => setAddMode('search')}
                className="rounded-2xl border border-stone-700 px-4 py-2.5 text-sm font-bold text-stone-300 transition-colors hover:bg-stone-800"
              >
                ביטול
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Meals */}
      {dayEntries.length === 0 ? (
        <p className="animate-fade-up rounded-3xl border border-dashed border-stone-800 bg-stone-900/50 p-5 text-center text-sm text-stone-400">
          {isToday
            ? 'עוד לא תועד אוכל היום. חפשו מאכל למעלה והוסיפו אותו לארוחה.'
            : selectedDay === shiftDayKey(today, -1)
              ? 'אתמול לא תועד אוכל. אפשר להוסיף מאכלים למטה.'
              : `ביום ${formatDate(selectedDayIso, { day: 'numeric', month: 'long', year: 'numeric' })} לא תועד אוכל. אפשר להוסיף מאכלים למטה.`}
        </p>
      ) : (
        MEAL_ORDER.map((m) => {
          const mealEntries = dayEntries.filter((e) => e.meal === m);
          if (!mealEntries.length) return null;
          const mealTotals = mealEntries.reduce((s, e) => s + e.kcal, 0);
          return (
            <section key={m} className="animate-fade-up rounded-3xl border border-stone-800 bg-stone-900 p-5">
              <div className="flex items-baseline justify-between">
                <h2 className="font-extrabold text-white">{MEAL_LABELS[m]}</h2>
                <p className="text-sm text-stone-400">
                  <span className="num font-extrabold text-white">{mealTotals}</span> קק"ל
                </p>
              </div>
              <ul className="mt-3 divide-y divide-stone-800">
                {mealEntries.map((e) => (
                  <li key={e.id} className="flex items-center gap-2 py-3 first:pt-1 last:pb-0">
                    <button
                      onClick={() => setEditing(e)}
                      aria-label={`עריכת ${entryDisplayName(e)}`}
                      className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-1 py-1 text-start transition-colors hover:bg-stone-800/50"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-white">
                          {entryDisplayName(e)}
                          {e.custom && <span className="ms-2 rounded-full bg-stone-800 px-2 py-0.5 text-[10px] font-bold text-stone-400">ידני</span>}
                        </p>
                        <p className="text-xs text-stone-500">
                          <span className="num">{e.grams}</span> ג׳ · חלבון <span className="num">{fmt(e.protein)}</span> · פחמימות{' '}
                          <span className="num">{fmt(e.carbs)}</span> · שומן <span className="num">{fmt(e.fat)}</span>
                        </p>
                      </div>
                      <p className="num shrink-0 text-sm font-extrabold text-white">{e.kcal} קק"ל</p>
                      <Pencil className="h-4 w-4 shrink-0 text-stone-600" />
                    </button>
                    <button
                      onClick={() => removeEntry(e.id)}
                      aria-label={`מחיקת ${entryDisplayName(e)}`}
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-xl text-stone-500 transition-colors hover:bg-red-500/10 hover:text-red-300"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })
      )}

      <p className="text-xs text-stone-500">
        הערכים התזונתיים הם ממוצעים כלליים ל-100 גרם, לצורך מעקב יומי — לא תחליף לייעוץ תזונתי אישי.
      </p>
      <EditFoodEntrySheet
        entry={editing}
        onClose={() => setEditing(null)}
        onSave={(updated) => setEntries((prev) => prev.map((x) => (x.id === updated.id ? updated : x)))}
        onDelete={(id) => removeEntry(id)}
      />
      <UndoToast undo={undo} onUndo={handleUndo} onDismiss={dismissUndo} />
    </div>
  );
}
