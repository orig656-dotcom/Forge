import { useState } from 'react';
import { Check, Dumbbell, Sparkles } from 'lucide-react';
import { ENV_ICONS } from '@/components/envIcons';
import { buildGuestPrefs, focusForGuestPlan, type GuestPlanChoices } from '@/lib/guestPlan';
import type { Goal, Profile, TrainingEnv, TrainingScope, WorkoutPrefs } from '@/types';

type Props = {
  /** The friend's details (in-memory only) — goal is prefilled from here. */
  profile: Profile;
  /** Focus groups suggested by the scan, if any (lagging muscle names). */
  suggestedFocus: string[];
  /** Build the plan for the (possibly goal-updated) profile. */
  onGenerate: (profile: Profile, prefs: WorkoutPrefs) => void;
  onBack: () => void;
};

const ENV_OPTIONS: { id: TrainingEnv; label: string; description: string }[] = [
  { id: 'gym', label: 'חדר כושר', description: 'מכונות, כבלים ומשקולות חופשיות' },
  { id: 'home_dumbbells', label: 'בית עם משקולות', description: 'משקולות יד, קטלבל וספסל' },
];

const SCOPE_OPTIONS: { id: TrainingScope; label: string; description: string }[] = [
  { id: 'full', label: 'כל הגוף', description: 'תוכנית מאוזנת: פלג גוף עליון ורגליים' },
  { id: 'upper', label: 'רק פלג גוף עליון', description: 'חזה, גב, כתפיים וידיים — בלי רגליים' },
  { id: 'lower', label: 'רק פלג גוף תחתון', description: 'רגליים וישבן — בלי פלג גוף עליון' },
];

const GOAL_OPTIONS: { id: Goal; label: string; description: string }[] = [
  { id: 'muscle_gain', label: 'עלייה במסה', description: 'בניית שריר ופרופורציות מאוזנות' },
  { id: 'weight_loss', label: 'ירידה במשקל', description: 'חיטוב תוך שמירה על הכוח והשריר' },
];

/**
 * Compact plan preferences for a friend — days, place, scope and goal.
 * Everything stays in-memory: the choices are only used for this one
 * plan request, never stored.
 */
export default function GuestPlanPrefs({ profile, suggestedFocus, onGenerate, onBack }: Props) {
  const [days, setDays] = useState(4);
  const [environment, setEnvironment] = useState<TrainingEnv>('gym');
  const [scope, setScope] = useState<TrainingScope>('full');
  const [goal, setGoal] = useState<Goal>(profile.goal);

  const submit = () => {
    const choices: GuestPlanChoices = { daysPerWeek: days, environment, scope, goal };
    onGenerate({ ...profile, goal }, buildGuestPrefs(choices, focusForGuestPlan(suggestedFocus, scope)));
  };

  return (
    <div className="animate-fade-up space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold text-white">תוכנית אימון לחבר</h2>
        <p className="mt-1 text-sm text-stone-400">כמה שאלות קצרות, והמאמן יבנה לחבר תוכנית של 4 שבועות. שום דבר לא נשמר.</p>
      </div>

      <section>
        <SectionTitle step={1} title="כמה ימי אימון בשבוע?" />
        <div className="grid grid-cols-5 gap-2">
          {[2, 3, 4, 5, 6].map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={days === d}
              onClick={() => setDays(d)}
              className={`flex items-center justify-center rounded-2xl border py-3 text-lg font-extrabold transition-all active:scale-95 ${
                days === d ? 'border-sky-400 bg-sky-400/10 text-white' : 'border-stone-800 bg-stone-900 text-stone-400 hover:border-stone-700'
              }`}
            >
              <span className="num">{d}</span>
            </button>
          ))}
        </div>
      </section>

      <section>
        <SectionTitle step={2} title="איפה החבר מתאמן?" />
        <div className="grid gap-2 sm:grid-cols-2">
          {ENV_OPTIONS.map(({ id, label, description }) => {
            const Icon = ENV_ICONS[id];
            const active = environment === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => setEnvironment(id)}
                className={`flex items-center gap-3 rounded-2xl border p-3 text-start transition-all active:scale-[0.98] ${
                  active ? 'border-sky-400 bg-sky-400/10' : 'border-stone-800 bg-stone-900 hover:border-stone-700'
                }`}
              >
                <span
                  className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl transition-colors ${
                    active ? 'bg-sky-400 text-stone-950' : 'bg-stone-800 text-stone-300'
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
                    active ? 'border-sky-400 bg-sky-400 text-stone-950' : 'border-stone-700'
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
        <SectionTitle step={3} title="מה לאמן?" hint="אפשר להתמקד רק בפלג גוף אחד — התוכנית תיבנה רק סביבו." />
        <div className="grid gap-2 sm:grid-cols-3">
          {SCOPE_OPTIONS.map(({ id, label, description }) => {
            const active = scope === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => setScope(id)}
                className={`relative flex flex-col items-start gap-1 rounded-2xl border p-3 text-start transition-all active:scale-[0.98] ${
                  active ? 'border-sky-400 bg-sky-400/10' : 'border-stone-800 bg-stone-900 hover:border-stone-700'
                }`}
              >
                <span className={`text-sm font-extrabold ${active ? 'text-white' : 'text-stone-200'}`}>{label}</span>
                <span className="text-xs leading-relaxed text-stone-400">{description}</span>
                <span
                  className={`absolute end-3 top-3 grid h-5 w-5 place-items-center rounded-full border transition-colors ${
                    active ? 'border-sky-400 bg-sky-400 text-stone-950' : 'border-stone-700'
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
        <SectionTitle step={4} title="מה המטרה של החבר?" />
        <div className="grid gap-2 sm:grid-cols-2">
          {GOAL_OPTIONS.map(({ id, label, description }) => {
            const active = goal === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => setGoal(id)}
                className={`relative flex flex-col items-start gap-1 rounded-2xl border p-3 text-start transition-all active:scale-[0.98] ${
                  active ? 'border-sky-400 bg-sky-400/10' : 'border-stone-800 bg-stone-900 hover:border-stone-700'
                }`}
              >
                <span className={`text-sm font-extrabold ${active ? 'text-white' : 'text-stone-200'}`}>{label}</span>
                <span className="text-xs leading-relaxed text-stone-400">{description}</span>
                <span
                  className={`absolute end-3 top-3 grid h-5 w-5 place-items-center rounded-full border transition-colors ${
                    active ? 'border-sky-400 bg-sky-400 text-stone-950' : 'border-stone-700'
                  }`}
                >
                  {active && <Check className="h-3 w-3" strokeWidth={3.5} />}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <div className="space-y-3">
        <button
          onClick={submit}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-sky-400 px-6 py-3.5 text-sm font-extrabold text-stone-950 transition-all hover:bg-sky-300 active:scale-[0.98]"
        >
          <Sparkles className="h-5 w-5" /> בניית תוכנית לחבר
        </button>
        <button
          onClick={onBack}
          className="flex w-full items-center justify-center gap-2 py-3 text-sm font-semibold text-stone-400 transition-colors hover:text-white"
        >
          <Dumbbell className="h-4 w-4" /> חזרה
        </button>
      </div>
    </div>
  );
}

function SectionTitle({ step, title, hint }: { step: number; title: string; hint?: string }) {
  return (
    <div className="mb-4 flex items-start gap-3">
      <span className="num grid h-7 w-7 shrink-0 place-items-center rounded-full bg-stone-800 text-xs font-extrabold text-sky-300">{step}</span>
      <div className="min-w-0 flex-1">
        <h3 className="text-lg font-extrabold text-white">{title}</h3>
        {hint && <p className="text-xs text-stone-400">{hint}</p>}
      </div>
    </div>
  );
}
