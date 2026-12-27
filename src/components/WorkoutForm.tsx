import { useState } from 'react';
import { Check, ChevronDown, Minus, Plus, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { ENV_ICONS } from '@/components/envIcons';
import {
  ENVIRONMENTS,
  EXCLUSION_PRESETS,
  MAX_CUSTOM_EXCLUSIONS,
  MAX_EXCLUSION_LENGTH,
  SPLITS,
  SPLIT_META,
  equipmentPool,
  frequencyLabel,
  recommendedSplit,
} from '@/data/training';
import type { SplitType, TrainingEnv, TrainingScope, WorkoutPrefs } from '@/types';

type Props = {
  suggestedFocus: string[];
  initial?: WorkoutPrefs | null;
  onGenerate: (prefs: WorkoutPrefs) => void;
};

const COMMON_FOCUS = ['חזה', 'גב', 'כתפיים', 'ידיים', 'ישבן', 'רגליים', 'ליבה'];
const LOWER_FOCUS = ['רגליים', 'ישבן', 'ליבה'];
const SCOPE_OPTIONS: { id: TrainingScope; label: string; description: string }[] = [
  { id: 'full', label: 'כל הגוף', description: 'תוכנית מאוזנת: פלג גוף עליון ורגליים' },
  { id: 'upper', label: 'רק פלג גוף עליון', description: 'חזה, גב, כתפיים וידיים — בלי רגליים' },
  { id: 'lower', label: 'רק פלג גוף תחתון', description: 'רגליים וישבן — בלי פלג גוף עליון' },
];
/** Splits that mandate leg days, so they don't fit an upper-body-only plan. */
const LEG_MANDATING_SPLITS: SplitType[] = ['ab', 'ppl', 'upper_lower', 'full_body'];
const MINUTES = [30, 45, 60, 75, 90];
const MAX_FOCUS = 6;

export default function WorkoutForm({ suggestedFocus, initial, onGenerate }: Props) {
  const [environments, setEnvironments] = useState<TrainingEnv[]>(initial?.environments ?? ['gym']);
  const [days, setDays] = useState(initial?.daysPerWeek ?? 4);
  const [minutes, setMinutes] = useState(initial?.sessionMinutes ?? 60);
  const [split, setSplit] = useState<SplitType>(initial?.split ?? recommendedSplit(initial?.daysPerWeek ?? 4));
  const [scope, setScope] = useState<TrainingScope>(initial?.scope ?? 'full');
  const [focus, setFocus] = useState<string[]>(suggestedFocus.length ? suggestedFocus.slice(0, 3) : initial?.focus ?? []);
  const [exclusions, setExclusions] = useState<string[]>(initial?.exclusions ?? []);
  const [runDays, setRunDays] = useState(initial?.runDays ?? 0);
  const [combatDays, setCombatDays] = useState(initial?.combatDays ?? 0);
  const [customText, setCustomText] = useState('');
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [splitTouched, setSplitTouched] = useState(!!initial);

  const focusOptions = Array.from(new Set([...suggestedFocus, ...COMMON_FOCUS])).filter((f) =>
    scope === 'upper' ? f !== 'רגליים' && f !== 'ישבן' : scope === 'lower' ? LOWER_FOCUS.includes(f) : true,
  );
  const customExclusions = exclusions.filter((e) => !EXCLUSION_PRESETS.includes(e));
  const recommended = recommendedSplit(days);
  const pool = equipmentPool(environments);
  const adjustmentsCount = exclusions.length + (runDays > 0 ? 1 : 0) + (combatDays > 0 ? 1 : 0);

  const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

  const toggleEnv = (id: TrainingEnv) =>
    setEnvironments((prev) => (prev.includes(id) && prev.length === 1 ? prev : toggle(prev, id)));

  const toggleFocus = (f: string) =>
    setFocus((prev) => (prev.includes(f) ? prev.filter((x) => x !== f) : prev.length < MAX_FOCUS ? [...prev, f] : prev));

  const addCustom = () => {
    const text = customText.trim().slice(0, MAX_EXCLUSION_LENGTH);
    if (!text || customExclusions.length >= MAX_CUSTOM_EXCLUSIONS || exclusions.includes(text)) return;
    setExclusions((prev) => [...prev, text]);
    setCustomText('');
  };

  const changeScope = (next: TrainingScope) => {
    setScope(next);
    if (next === 'upper') {
      if (LEG_MANDATING_SPLITS.includes(split)) {
        setSplit('push_pull');
        setSplitTouched(true);
      }
      setFocus((prev) => prev.filter((f) => f !== 'רגליים' && f !== 'ישבן'));
    } else if (next === 'lower') {
      if ([...LEG_MANDATING_SPLITS, 'push_pull'].includes(split)) {
        setSplit('bro');
        setSplitTouched(true);
      }
      setFocus((prev) => prev.filter((f) => LOWER_FOCUS.includes(f)));
    } else {
      setSplit(recommendedSplit(days));
      setSplitTouched(true);
    }
  };

  const submit = () =>
    onGenerate({ environments, split, daysPerWeek: days, sessionMinutes: minutes, focus, exclusions, runDays, combatDays, scope });

  return (
    <div className="animate-fade-up space-y-9">
      <div>
        <h1 className="text-3xl font-extrabold text-white">בונים את התוכנית שלך</h1>
        <p className="mt-2 text-stone-400">תוכנית מתקדמת ל-4 שבועות, שנבנית סביב המקום, הציוד והלו״ז שלך.</p>
      </div>

      <section>
        <SectionTitle step={1} title="איפה מתאמנים?" hint="אפשר לבחור כמה מקומות. נאחד את כל הציוד למאגר אחד." />
        <div className="grid gap-2 sm:grid-cols-2">
          {ENVIRONMENTS.map(({ id, label, description }) => {
            const Icon = ENV_ICONS[id];
            const active = environments.includes(id);
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => toggleEnv(id)}
                className={`flex items-center gap-3 rounded-2xl border p-3 text-start transition-all active:scale-[0.98] ${
                  active ? 'border-emerald-400 bg-emerald-400/10' : 'border-stone-800 bg-stone-900 hover:border-stone-700'
                }`}
              >
                <span
                  className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl transition-colors ${
                    active ? 'bg-emerald-400 text-stone-950' : 'bg-stone-800 text-stone-300'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block text-sm font-extrabold ${active ? 'text-white' : 'text-stone-200'}`}>{label}</span>
                  <span className="block text-xs text-stone-400">{description}</span>
                </span>
                <span
                  className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border transition-colors ${
                    active ? 'border-emerald-400 bg-emerald-400 text-stone-950' : 'border-stone-700'
                  }`}
                >
                  {active && <Check className="h-3 w-3" strokeWidth={3.5} />}
                </span>
              </button>
            );
          })}
        </div>
        <div className="mt-3 rounded-2xl border border-stone-800 bg-stone-900/60 p-3">
          <p className="mb-2 text-xs font-semibold text-stone-400">מאגר הציוד שלכם</p>
          <div className="flex flex-wrap gap-1.5">
            {pool.map((item) => (
              <span key={item} className="rounded-full bg-stone-800 px-2.5 py-1 text-xs font-semibold text-stone-200">
                {item}
              </span>
            ))}
          </div>
        </div>
      </section>

      <section>
        <SectionTitle step={2} title="כמה ולכמה זמן?" />
        <Label>ימי אימון בשבוע</Label>
        <div className="grid grid-cols-5 gap-2">
          {[2, 3, 4, 5, 6].map((d) => (
            <Chip key={d} active={days === d} onClick={() => {
                setDays(d);
                if (!splitTouched) setSplit(recommendedSplit(d));
              }} className="py-3 text-lg">
              <span className="num">{d}</span>
            </Chip>
          ))}
        </div>
        <Label className="mt-5">משך אימון</Label>
        <div className="grid grid-cols-5 gap-2">
          {MINUTES.map((m) => (
            <Chip key={m} active={minutes === m} onClick={() => setMinutes(m)} className="py-3">
              <span className="num">{m}</span>
              <span className="ms-0.5 text-xs opacity-70">דק׳</span>
            </Chip>
          ))}
        </div>
      </section>

      <section>
        <SectionTitle step={3} title="מה לאמן?" hint="אפשר להתמקד רק בפלג גוף אחד — התוכנית תיבנה רק סביבו." />
        <div className="grid gap-2 sm:grid-cols-3">
          {SCOPE_OPTIONS.map(({ id, label, description }) => {
            const active = scope === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => changeScope(id)}
                className={`relative flex flex-col items-start gap-1 rounded-2xl border p-3 text-start transition-all active:scale-[0.98] ${
                  active ? 'border-emerald-400 bg-emerald-400/10' : 'border-stone-800 bg-stone-900 hover:border-stone-700'
                }`}
              >
                <span className={`text-sm font-extrabold ${active ? 'text-white' : 'text-stone-200'}`}>{label}</span>
                <span className="text-xs leading-relaxed text-stone-400">{description}</span>
                <span
                  className={`absolute end-3 top-3 grid h-5 w-5 place-items-center rounded-full border transition-colors ${
                    active ? 'border-emerald-400 bg-emerald-400 text-stone-950' : 'border-stone-700'
                  }`}
                >
                  {active && <Check className="h-3 w-3" strokeWidth={3.5} />}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section>
        <SectionTitle step={4} title="חלוקת אימונים" hint="איך מחלקים את הגוף בין ימי האימון." />
        <div className="grid grid-cols-2 gap-2">
          {SPLITS.map(({ id, label, description }) => {
            const active = split === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setSplit(id);
                  setSplitTouched(true);
                }}
                className={`relative flex flex-col items-start gap-1 rounded-2xl border p-3 text-start transition-all active:scale-[0.98] ${
                  active ? 'border-emerald-400 bg-emerald-400/10' : 'border-stone-800 bg-stone-900 hover:border-stone-700'
                }`}
              >
                <span className="flex w-full items-center justify-between gap-2">
                  <span dir="ltr" className={`text-sm font-extrabold ${active ? 'text-white' : 'text-stone-200'}`}>
                    {label}
                  </span>
                  {id === recommended && (
                    <span className="rounded-full bg-sky-400/15 px-2 py-0.5 text-[10px] font-bold text-sky-300">מומלץ</span>
                  )}
                </span>
                <span className="text-xs leading-relaxed text-stone-400">{description}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex items-center gap-3 rounded-2xl border border-emerald-400/20 bg-emerald-400/5 p-4">
          <Sparkles className="h-5 w-5 shrink-0 text-emerald-300" />
          <div className="min-w-0">
            <p className="text-lg font-extrabold text-white">
              <span className="num">{frequencyLabel(split, days)}</span>
            </p>
            <p className="text-xs text-stone-400">
              {SPLIT_META[split].label} · <span className="num">{days}</span> אימונים בשבוע · <span className="num">{minutes}</span> דק׳ לאימון
            </p>
          </div>
        </div>
      </section>

      <section>
        <SectionTitle
          step={5}
          title="שרירים בעדיפות"
          hint={suggestedFocus.length > 0 ? 'נבחרו מראש לפי הסריקה האחרונה שלך' : undefined}
          aside={
            <span className="num text-xs font-semibold text-stone-500">
              {focus.length}/{MAX_FOCUS}
            </span>
          }
        />
        <div className="flex flex-wrap gap-2">
          {focusOptions.map((f) => (
            <Pill key={f} active={focus.includes(f)} onClick={() => toggleFocus(f)}>
              {f}
            </Pill>
          ))}
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-stone-800 bg-stone-900">
        <button
          type="button"
          aria-expanded={advancedOpen}
          onClick={() => setAdvancedOpen((o) => !o)}
          className="flex w-full items-center gap-3 p-4 text-start transition-colors hover:bg-stone-800/40"
        >
          <SlidersHorizontal className="h-5 w-5 text-stone-400" />
          <span className="flex-1">
            <span className="block font-extrabold text-white">התאמות מתקדמות</span>
            <span className="block text-xs text-stone-400">החרגות תרגילים, ימי ריצה וימי קרב</span>
          </span>
          {adjustmentsCount > 0 && (
            <span className="num rounded-full bg-emerald-400/15 px-2 py-0.5 text-xs font-bold text-emerald-300">{adjustmentsCount}</span>
          )}
          <ChevronDown className={`h-5 w-5 text-stone-500 transition-transform ${advancedOpen ? 'rotate-180' : ''}`} />
        </button>
        {advancedOpen && (
          <div className="animate-fade-up space-y-6 border-t border-stone-800 p-4">
            <div>
              <Label>מה להשאיר בחוץ</Label>
              <div className="flex flex-wrap gap-2">
                {EXCLUSION_PRESETS.map((e) => (
                  <Pill key={e} active={exclusions.includes(e)} onClick={() => setExclusions((prev) => toggle(prev, e))} tone="amber">
                    {e}
                  </Pill>
                ))}
                {customExclusions.map((e) => (
                  <button
                    key={e}
                    type="button"
                    onClick={() => setExclusions((prev) => prev.filter((x) => x !== e))}
                    aria-label={`הסרת ${e}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/60 bg-amber-400/10 px-3.5 py-2 text-sm font-semibold text-amber-200 transition-all hover:bg-amber-400/15 active:scale-95"
                  >
                    {e}
                    <X className="h-3.5 w-3.5" />
                  </button>
                ))}
              </div>
              {customExclusions.length < MAX_CUSTOM_EXCLUSIONS && (
                <form
                  className="mt-3 flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    addCustom();
                  }}
                >
                  <input
                    value={customText}
                    onChange={(e) => setCustomText(e.target.value.slice(0, MAX_EXCLUSION_LENGTH))}
                    maxLength={MAX_EXCLUSION_LENGTH}
                    placeholder="החרגה משלכם, למשל: ללא לחיצת רגליים"
                    className="field !py-2.5 !text-sm"
                  />
                  <button
                    type="submit"
                    disabled={!customText.trim()}
                    className="shrink-0 rounded-2xl bg-stone-800 px-4 text-sm font-bold text-white transition-colors hover:bg-stone-700 disabled:opacity-40"
                  >
                    הוספה
                  </button>
                </form>
              )}
            </div>

            <div className="space-y-3">
              <Stepper
                label="ימי ריצה בשבוע"
                hint="נוריד נפח ועצימות ברגליים סביב ימי הריצה"
                value={runDays}
                onChange={setRunDays}
              />
              <Stepper
                label="ימי קרב / אגרוף בשבוע"
                hint="נוריד עומס על פלג גוף עליון, אחיזה וכתפיים סביב ימי הקרב"
                value={combatDays}
                onChange={setCombatDays}
              />
            </div>
          </div>
        )}
      </section>

      <button onClick={submit} disabled={!environments.length} className="btn-primary">
        <Sparkles className="h-5 w-5" /> יצירת תוכנית ל-4 שבועות
      </button>
    </div>
  );
}

function SectionTitle({ step, title, hint, aside }: { step: number; title: string; hint?: string; aside?: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-start gap-3">
      <span className="num grid h-7 w-7 shrink-0 place-items-center rounded-full bg-stone-800 text-xs font-extrabold text-emerald-300">{step}</span>
      <div className="min-w-0 flex-1">
        <h2 className="text-lg font-extrabold text-white">{title}</h2>
        {hint && <p className="text-xs text-stone-400">{hint}</p>}
      </div>
      {aside}
    </div>
  );
}

function Label({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <p className={`mb-3 text-sm font-semibold text-stone-300 ${className}`}>{children}</p>;
}

function Chip({ active, onClick, className = '', children }: { active: boolean; onClick: () => void; className?: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center justify-center rounded-2xl border font-extrabold transition-all active:scale-95 ${
        active ? 'border-emerald-400 bg-emerald-400/10 text-white' : 'border-stone-800 bg-stone-900 text-stone-400 hover:border-stone-700'
      } ${className}`}
    >
      {children}
    </button>
  );
}

function Pill({ active, onClick, tone = 'emerald', children }: { active: boolean; onClick: () => void; tone?: 'emerald' | 'amber'; children: React.ReactNode }) {
  const on = tone === 'amber' ? 'border-amber-400/60 bg-amber-400/10 text-amber-200' : 'border-emerald-400 bg-emerald-400/10 text-emerald-200';
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-semibold transition-all active:scale-95 ${
        active ? on : 'border-stone-800 bg-stone-900 text-stone-300 hover:border-stone-700'
      }`}
    >
      {active && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
      {children}
    </button>
  );
}

function Stepper({ label, hint, value, onChange }: { label: string; hint: string; value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-stone-950/60 p-3">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-white">{label}</p>
        <p className="text-xs text-stone-500">{hint}</p>
      </div>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onChange(Math.max(0, value - 1))}
          disabled={value === 0}
          aria-label={`פחות ${label}`}
          className="grid h-9 w-9 place-items-center rounded-xl bg-stone-800 text-white transition-colors hover:bg-stone-700 active:scale-95 disabled:opacity-30"
        >
          <Minus className="h-4 w-4" />
        </button>
        <span className="num w-8 text-center text-lg font-extrabold text-white">{value}</span>
        <button
          type="button"
          onClick={() => onChange(Math.min(4, value + 1))}
          disabled={value === 4}
          aria-label={`יותר ${label}`}
          className="grid h-9 w-9 place-items-center rounded-xl bg-stone-800 text-white transition-colors hover:bg-stone-700 active:scale-95 disabled:opacity-30"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
