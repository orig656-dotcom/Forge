import { useState } from 'react';
import { Award, Camera, Check, Dumbbell, Flame, Images, Loader2, RefreshCw, Target, Trophy } from 'lucide-react';
import Disclaimer from '@/components/Disclaimer';
import FocusPointCard from '@/components/FocusPointCard';
import PhotoAnnotations from '@/components/PhotoAnnotations';
import ComparisonCard from '@/components/ComparisonCard';
import type { Analysis, LegacyEntry, Pose } from '@/types';

type Props = {
  analysis: Analysis;
  header?: React.ReactNode;
  photos: Record<Pose, string> | null;
  previous?: LegacyEntry;
  canSave: boolean;
  onSave: () => Promise<void>;
  /** When omitted, no "build plan" button is shown (e.g. guest scan). */
  onBuildPlan?: () => void;
  onRestart: () => void;
  restartLabel?: string;
  /** Guest (one-time friend) result: different hero title, no comparison card. */
  guest?: boolean;
  /** Current body weight in kg, when known — for the comparison share text. */
  currentWeightKg?: number;
};

const PRIORITY_STYLES = [
  { label: 'עדיפות עליונה', badge: 'bg-amber-400 text-stone-950', ring: 'border-amber-400/40' },
  { label: 'עדיפות גבוהה', badge: 'bg-amber-400/20 text-amber-200', ring: 'border-stone-800' },
  { label: 'הבא בתור', badge: 'bg-sky-400/15 text-sky-200', ring: 'border-stone-800' },
];

export default function ResultsStep({ analysis, header, photos, previous, canSave, onSave, onBuildPlan, onRestart, restartLabel, guest, currentWeightKg }: Props) {
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  // Priority 1 = highest (per the Edge Function prompt), so sort ascending;
  // one card per muscle group: duplicate entries are merged (reasons joined,
  // exercises unioned) so React keys never collide.
  const lagging = [...analysis.lagging]
    .sort((a, b) => a.priority - b.priority)
    .reduce<typeof analysis.lagging>((acc, l) => {
      const existing = acc.find((x) => x.muscle_group === l.muscle_group);
      if (existing) {
        existing.reason = [existing.reason, l.reason].filter(Boolean).join(' ');
        existing.exercises = [...new Set([...existing.exercises, ...l.exercises])];
        existing.priority = Math.min(existing.priority, l.priority);
      } else {
        acc.push({ ...l, exercises: [...l.exercises] });
      }
      return acc;
    }, []);
  const strengths = analysis.strengths.reduce<typeof analysis.strengths>((acc, s) => {
    const existing = acc.find((x) => x.muscle_group === s.muscle_group);
    if (existing) existing.note = [existing.note, s.note].filter(Boolean).join(' ');
    else acc.push({ ...s });
    return acc;
  }, []);

  const save = async () => {
    setSaveState('saving');
    try {
      await onSave();
      setSaveState('saved');
    } catch {
      setSaveState('error');
    }
  };

  return (
    <div className="space-y-6">
      {header}

      <section className="animate-fade-up rounded-3xl bg-gradient-to-br from-emerald-400 to-teal-500 p-6 text-stone-950">
        <div className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider">
          <Trophy className="h-4 w-4" /> {guest ? 'תמונת המצב של גוף החבר' : 'תמונת המצב של הגוף שלכם'}
        </div>
        <p className="mt-3 text-lg font-semibold">{analysis.summary}</p>
      </section>

      {(canSave || saveState === 'saved') && (
        <div className="flex items-center gap-4 rounded-2xl border border-stone-800 bg-stone-900 p-4">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-amber-400/15 text-amber-300">
            <Images className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-white">{saveState === 'saved' ? 'נשמר בצ׳ק-אינים שלכם' : 'שמירה לצ׳ק-אינים?'}</p>
            <p className="text-xs text-stone-400">
              {saveState === 'error' ? 'השמירה נכשלה. ייתכן שאין מספיק מקום במכשיר.' : 'התמונות נשארות פרטיות, רק במכשיר הזה.'}
            </p>
          </div>
          <button
            onClick={save}
            disabled={saveState === 'saving' || saveState === 'saved'}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-extrabold text-stone-950 transition-all hover:bg-amber-300 active:scale-95 disabled:bg-stone-800 disabled:text-emerald-300"
          >
            {saveState === 'saving' && <Loader2 className="h-4 w-4 animate-spin" />}
            {saveState === 'saved' ? <><Check className="h-4 w-4" /> נשמר</> : 'שמירה'}
          </button>
        </div>
      )}

      {analysis.photo_note && (
        <div className="flex gap-3 rounded-2xl border border-sky-400/20 bg-sky-400/5 p-4 text-sm text-sky-100">
          <Camera className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" />
          <p>{analysis.photo_note}</p>
        </div>
      )}

      {analysis.focus_point && <FocusPointCard focus={analysis.focus_point} />}

      {photos && <PhotoAnnotations photos={photos} annotations={analysis.annotations ?? []} alignmentNote={analysis.alignment_note} />}

      {photos && !guest && <ComparisonCard comparison={analysis.comparison} previous={previous} currentPhotos={photos} currentWeightKg={currentWeightKg} />}

      <section className="animate-fade-up space-y-3 [animation-delay:100ms]">
        <SectionTitle icon={<Award className="h-5 w-5 text-emerald-400" />} title="נקודות חוזק" />
        {strengths.map((s) => (
          <div key={s.muscle_group} className="rounded-2xl border border-stone-800 bg-stone-900 p-4">
            <p className="font-extrabold text-white">{s.muscle_group}</p>
            <p className="mt-1 text-sm text-stone-400">{s.note}</p>
          </div>
        ))}
      </section>

      <section className="animate-fade-up space-y-3 [animation-delay:200ms]">
        <SectionTitle icon={<Target className="h-5 w-5 text-amber-400" />} title="אזורים לחיזוק" />
        {lagging.map((l, i) => {
          const style = PRIORITY_STYLES[Math.min(i, PRIORITY_STYLES.length - 1)];
          return (
            <div key={l.muscle_group} className={`rounded-2xl border bg-stone-900 p-4 ${style.ring}`}>
              <div className="flex items-start gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-stone-800 text-base font-extrabold text-white">
                  <span className="num">{i + 1}</span>
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-extrabold text-white">{l.muscle_group}</p>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${style.badge}`}>{style.label}</span>
                  </div>
                  <p className="mt-1 text-sm text-stone-400">{l.reason}</p>
                  {l.exercises.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {l.exercises.map((ex) => (
                        <span key={ex} className="rounded-lg bg-stone-800 px-2.5 py-1 text-xs font-semibold text-stone-200">
                          {ex}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </section>

      <section className="animate-fade-up rounded-3xl border border-emerald-400/30 bg-emerald-400/5 p-5 [animation-delay:300ms]">
        <SectionTitle icon={<Flame className="h-5 w-5 text-emerald-400" />} title="מיקוד האימונים שלכם" />
        <p className="mt-3 text-lg font-extrabold text-white">{analysis.training_focus.headline}</p>
        <ul className="mt-3 space-y-2.5">
          {analysis.training_focus.points.map((p) => (
            <li key={p} className="flex gap-3 text-sm text-stone-300">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
              {p}
            </li>
          ))}
        </ul>
      </section>

      <Disclaimer />

      {onBuildPlan && (
        <button onClick={onBuildPlan} className="btn-primary">
          <Dumbbell className="h-5 w-5" /> בניית תוכנית סביב התוצאות
        </button>
      )}
      <button onClick={onRestart} className="btn-primary bg-stone-800 text-white hover:bg-stone-700">
        <RefreshCw className="h-5 w-5" /> {restartLabel ?? 'סריקה חדשה'}
      </button>
    </div>
  );
}

function SectionTitle({ icon, title }: { icon: React.ReactNode; title: string }) {
  return (
    <h2 className="flex items-center gap-2 text-base font-extrabold text-white">
      {icon}
      {title}
    </h2>
  );
}
