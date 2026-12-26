import { useState } from 'react';
import { ArrowLeftRight, Sparkles, Undo2 } from 'lucide-react';
import { bankAlternatives, findGroup, isExcluded, sameExercise } from '@/data/alternatives';
import type { Exercise, TrainingEnv } from '@/types';

type Reason = 'equipment' | 'fatigue' | 'exclusion';

const REASONS: { id: Reason; label: string; hint: string }[] = [
  { id: 'equipment', label: 'ציוד', hint: 'מציגים חלופות שמתאימות לציוד שבחרתם.' },
  { id: 'fatigue', label: 'עייפות', hint: 'חלופות עם עומס מתון יותר מופיעות ראשונות. אפשר גם להוריד סט אחד היום.' },
  { id: 'exclusion', label: 'החרגה', hint: 'מסננים חלופות שמתנגשות עם ההחרגות שלכם.' },
];

type Props = {
  exercise: Exercise;
  environments?: TrainingEnv[];
  exclusions: string[];
  onPick: (name: string) => void;
  onRevert: () => void;
};

export default function SwapExerciseSheet({ exercise, environments, exclusions, onPick, onRevert }: Props) {
  const [reason, setReason] = useState<Reason>('equipment');
  const isOther = (n: string) => !sameExercise(n, exercise.name) && !(exercise.originalName && sameExercise(n, exercise.originalName));

  const ai = (exercise.alternatives ?? []).filter((n) => isOther(n) && !isExcluded(n, exclusions));
  const bank = bankAlternatives(exercise.name, environments, exclusions).filter(
    (b) => isOther(b.name) && !ai.some((a) => sameExercise(a, b.name)),
  );
  if (reason === 'fatigue') bank.sort((a, b) => Number(!!b.lowFatigue) - Number(!!a.lowFatigue));
  const group = findGroup(exercise.name);

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-stone-800 bg-stone-900 p-4">
        <p className="text-xs font-semibold text-stone-400">התרגיל הנוכחי</p>
        <p className="mt-1 font-extrabold text-white">{exercise.name}</p>
        <p className="mt-1 text-xs text-stone-500">ההחלפה תחליף את התרגיל הזה בכל השבועות של התוכנית, וניתן לחזור למקור בכל רגע.</p>
        {exercise.originalName && (
          <button
            onClick={onRevert}
            className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-stone-800 px-3 py-1.5 text-xs font-semibold text-stone-200 transition-colors hover:bg-stone-700"
          >
            <Undo2 className="h-3.5 w-3.5" /> חזרה למקור: {exercise.originalName}
          </button>
        )}
      </div>

      <div>
        <p className="mb-2 text-xs font-semibold text-stone-400">למה מחליפים?</p>
        <div className="flex gap-2">
          {REASONS.map((r) => (
            <button
              key={r.id}
              onClick={() => setReason(r.id)}
              aria-pressed={reason === r.id}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-all active:scale-95 ${
                reason === r.id ? 'border-sky-400/60 bg-sky-400/10 text-sky-200' : 'border-stone-800 text-stone-400 hover:border-stone-700'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-stone-500">{REASONS.find((r) => r.id === reason)?.hint}</p>
      </div>

      {ai.length > 0 && (
        <OptionList title="המלצות המאמן לתוכנית שלך" icon={<Sparkles className="h-3.5 w-3.5 text-emerald-300" />} names={ai} onPick={onPick} />
      )}
      {bank.length > 0 && (
        <OptionList
          title={group ? `מאגר החלופות · ${group.name}` : 'מאגר החלופות'}
          icon={<ArrowLeftRight className="h-3.5 w-3.5 text-sky-300" />}
          names={bank.map((b) => b.name)}
          lowFatigue={reason === 'fatigue' ? new Set(bank.filter((b) => b.lowFatigue).map((b) => b.name)) : undefined}
          onPick={onPick}
        />
      )}
      {ai.length === 0 && bank.length === 0 && (
        <p className="rounded-2xl border border-dashed border-stone-800 p-4 text-center text-sm text-stone-400">
          לא מצאנו חלופה שמתאימה לציוד ולהחרגות שלכם. אפשר לבנות תוכנית חדשה עם מקום אימון נוסף.
        </p>
      )}
    </div>
  );
}

function OptionList({
  title,
  icon,
  names,
  lowFatigue,
  onPick,
}: {
  title: string;
  icon: React.ReactNode;
  names: string[];
  lowFatigue?: Set<string>;
  onPick: (name: string) => void;
}) {
  return (
    <div>
      <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-stone-400">
        {icon} {title}
      </p>
      <ul className="space-y-2">
        {names.map((n) => (
          <li key={n}>
            <button
              onClick={() => onPick(n)}
              className="flex w-full items-center gap-3 rounded-2xl border border-stone-800 bg-stone-900 px-4 py-3 text-start text-sm font-semibold text-white transition-all hover:border-emerald-400/50 active:scale-[0.99]"
            >
              <span className="flex-1">{n}</span>
              {lowFatigue?.has(n) && <span className="rounded-full bg-sky-400/10 px-2 py-0.5 text-[10px] font-bold text-sky-300">עומס מתון</span>}
              <ArrowLeftRight className="h-4 w-4 shrink-0 text-stone-500" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
