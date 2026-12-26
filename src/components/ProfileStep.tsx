import { useState } from 'react';
import { ArrowLeft, Check, TrendingDown, TrendingUp } from 'lucide-react';
import { normalizeGoal } from '@/lib/activity';
import type { Experience, Goal, Profile, Sex, Units } from '@/types';

type Props = {
  initial: Profile | null;
  onSubmit: (profile: Profile) => void;
  title?: string;
  subtitle?: string;
  submitLabel?: string;
};

const EXPERIENCE_OPTIONS: { value: Experience; label: string; hint: string }[] = [
  { value: 'beginner', label: 'מתחיל', hint: 'פחות משנה של אימוני כוח עקביים' },
  { value: 'intermediate', label: 'בינוני', hint: 'שנה עד שלוש שנים של אימונים' },
  { value: 'advanced', label: 'מתקדם', hint: 'יותר משלוש שנים, עם תוכנית מובנית' },
];

const UNIT_LABELS: Record<Units, string> = { metric: 'מטרי', imperial: 'אימפריאלי' };

const GOAL_OPTIONS: { value: Goal; label: string; hint: string; icon: typeof TrendingUp }[] = [
  { value: 'muscle_gain', label: 'עלייה במסה', hint: 'בניית שריר ופרופורציות מאוזנות', icon: TrendingUp },
  { value: 'weight_loss', label: 'ירידה במשקל', hint: 'חיטוב תוך שמירה על הכוח והשריר', icon: TrendingDown },
];

const SEX_OPTIONS: { value: Sex; label: string }[] = [
  { value: 'male', label: 'גבר' },
  { value: 'female', label: 'אישה' },
];

function toNum(v: string) {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : NaN;
}

export default function ProfileStep({
  initial,
  onSubmit,
  title = 'בואו נבנה את התוכנית שלכם',
  subtitle = 'כמה פרטים בסיסיים, כדי שהמשוב יתאים בדיוק למקום שבו אתם נמצאים עכשיו.',
  submitLabel = 'המשך',
}: Props) {
  const [units, setUnits] = useState<Units>(initial?.units ?? 'metric');
  const [age, setAge] = useState(initial ? String(initial.age) : '');
  const [heightCm, setHeightCm] = useState(initial ? String(initial.heightCm) : '');
  const [feet, setFeet] = useState(initial ? String(Math.floor(Math.round(initial.heightCm / 2.54) / 12)) : '');
  const [inches, setInches] = useState(initial ? String(Math.round(initial.heightCm / 2.54) % 12) : '');
  const [weight, setWeight] = useState(
    initial ? String(initial.units === 'imperial' ? Math.round(initial.weightKg * 2.20462) : initial.weightKg) : '',
  );
  const [experience, setExperience] = useState<Experience | null>(initial?.experience ?? null);
  const [goal, setGoal] = useState<Goal>(normalizeGoal(initial?.goal));
  const [sex, setSex] = useState<Sex | null>(initial?.sex ?? null);
  const [error, setError] = useState('');

  const switchUnits = (next: Units) => {
    if (next === units) return;
    if (next === 'imperial') {
      const cm = toNum(heightCm);
      if (!isNaN(cm)) {
        const totalIn = Math.round(cm / 2.54);
        setFeet(String(Math.floor(totalIn / 12)));
        setInches(String(totalIn % 12));
      }
      const kg = toNum(weight);
      if (!isNaN(kg)) setWeight(String(Math.round(kg * 2.20462)));
    } else {
      const totalIn = toNum(feet) * 12 + (toNum(inches) || 0);
      if (!isNaN(totalIn)) setHeightCm(String(Math.round(totalIn * 2.54)));
      const lb = toNum(weight);
      if (!isNaN(lb)) setWeight(String(Math.round((lb / 2.20462) * 10) / 10));
    }
    setUnits(next);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ageN = toNum(age);
    const hCm = units === 'metric' ? toNum(heightCm) : (toNum(feet) * 12 + (toNum(inches) || 0)) * 2.54;
    const wKg = units === 'metric' ? toNum(weight) : toNum(weight) / 2.20462;

    if (isNaN(ageN) || ageN < 18 || ageN > 90) return setError('הכלי מיועד לבוגרים בגילאי 18 עד 90.');
    if (isNaN(hCm) || hCm < 120 || hCm > 230) return setError('כדאי לבדוק שוב את הגובה שהוזן.');
    if (isNaN(wKg) || wKg < 35 || wKg > 250) return setError('כדאי לבדוק שוב את המשקל שהוזן.');
    if (!sex) return setError('נא לבחור מין ביולוגי, לצורך חישוב היעד הקלורי.');
    if (!experience) return setError('נא לבחור את רמת הניסיון באימונים.');

    setError('');
    onSubmit({
      age: Math.round(ageN),
      heightCm: Math.round(hCm),
      weightKg: Math.round(wKg * 10) / 10,
      experience,
      goal,
      sex,
      units,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="animate-fade-up space-y-8">
      <div>
        <h1 className="text-3xl font-extrabold text-white">{title}</h1>
        <p className="mt-2 text-stone-400">{subtitle}</p>
      </div>

      <div className="flex rounded-2xl bg-stone-900 p-1">
        {(['metric', 'imperial'] as Units[]).map((u) => (
          <button
            key={u}
            type="button"
            onClick={() => switchUnits(u)}
            className={`flex-1 rounded-xl py-2.5 text-sm font-semibold transition-all ${
              units === u ? 'bg-stone-800 text-white shadow' : 'text-stone-400 hover:text-stone-200'
            }`}
          >
            {UNIT_LABELS[u]}
          </button>
        ))}
      </div>

      <div className="space-y-5">
        <Field label="גיל" suffix="שנים">
          <input className="field" inputMode="numeric" type="number" placeholder="28" value={age} onChange={(e) => setAge(e.target.value)} />
        </Field>

        {units === 'metric' ? (
          <Field label="גובה" suffix='ס"מ'>
            <input className="field" inputMode="decimal" type="number" placeholder="178" value={heightCm} onChange={(e) => setHeightCm(e.target.value)} />
          </Field>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <Field label="גובה" suffix="ft">
              <input className="field" inputMode="numeric" type="number" placeholder="5" value={feet} onChange={(e) => setFeet(e.target.value)} />
            </Field>
            <Field label={'\u00a0'} suffix="in">
              <input className="field" inputMode="numeric" type="number" placeholder="10" value={inches} onChange={(e) => setInches(e.target.value)} />
            </Field>
          </div>
        )}

        <Field label="משקל" suffix={units === 'metric' ? 'ק"ג' : 'lb'}>
          <input className="field" inputMode="decimal" type="number" placeholder={units === 'metric' ? '75' : '165'} value={weight} onChange={(e) => setWeight(e.target.value)} />
        </Field>
      </div>

      <div>
        <p className="mb-3 text-sm font-semibold text-stone-300">מין ביולוגי <span className="font-normal text-stone-500">(לחישוב קלוריות)</span></p>
        <div className="grid grid-cols-2 gap-2">
          {SEX_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setSex(opt.value)}
              className={`rounded-2xl border py-3 text-sm font-semibold transition-all active:scale-[0.98] ${
                sex === opt.value ? 'border-emerald-400 bg-emerald-400/10 text-white' : 'border-stone-800 bg-stone-900 text-stone-400 hover:border-stone-700'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <fieldset className="space-y-3">
        <legend className="mb-3 text-sm font-semibold text-stone-300">ניסיון באימונים</legend>
        {EXPERIENCE_OPTIONS.map((opt) => {
          const active = experience === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => setExperience(opt.value)}
              className={`flex w-full items-center gap-4 rounded-2xl border p-4 text-start transition-all active:scale-[0.99] ${
                active ? 'border-emerald-400 bg-emerald-400/10' : 'border-stone-800 bg-stone-900 hover:border-stone-700'
              }`}
            >
              <span
                className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 transition-colors ${
                  active ? 'border-emerald-400 bg-emerald-400 text-stone-950' : 'border-stone-700'
                }`}
              >
                {active && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
              </span>
              <span>
                <span className="block font-semibold text-white">{opt.label}</span>
                <span className="block text-sm text-stone-400">{opt.hint}</span>
              </span>
            </button>
          );
        })}
      </fieldset>

      <div>
        <p className="mb-3 text-sm font-semibold text-stone-300">מטרה נוכחית</p>
        <div className="grid grid-cols-2 gap-2">
          {GOAL_OPTIONS.map(({ value, label, hint, icon: Icon }) => {
            const active = goal === value;
            return (
              <button
                key={value}
                type="button"
                onClick={() => setGoal(value)}
                className={`rounded-2xl border p-4 text-start transition-all active:scale-[0.98] ${
                  active ? 'border-emerald-400 bg-emerald-400/10' : 'border-stone-800 bg-stone-900 hover:border-stone-700'
                }`}
              >
                <span className={`grid h-10 w-10 place-items-center rounded-xl ${active ? 'bg-emerald-400 text-stone-950' : 'bg-stone-800 text-stone-300'}`}>
                  <Icon className="h-5 w-5" />
                </span>
                <span className="mt-3 block font-semibold text-white">{label}</span>
                <span className="block text-xs text-stone-400">{hint}</span>
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-300">
          {error}
        </p>
      )}

      <button type="submit" className="btn-primary">
        {submitLabel} <ArrowLeft className="h-5 w-5" />
      </button>
    </form>
  );
}

function Field({ label, suffix, children }: { label: string; suffix: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-semibold text-stone-300">{label}</span>
      <span className="relative block [&>input]:ps-16">
        {children}
        <span className="pointer-events-none absolute end-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-stone-500">
          {suffix}
        </span>
      </span>
    </label>
  );
}
