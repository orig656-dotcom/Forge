import { useState } from 'react';
import { ChevronDown, History, RotateCcw } from 'lucide-react';
import { GOAL_LABELS } from '@/lib/activity';
import { formatDate } from '@/lib/format';
import { planSessionCount, type ProgramHistoryEntry } from '@/lib/programHistory';

type Props = {
  history: ProgramHistoryEntry[];
  currentPlanId?: string | null;
  /** Restore a past plan. The caller saves the current plan to history first. */
  onRestore: (entry: ProgramHistoryEntry) => void;
};

/** Viewable, restorable history of previous training programs. */
export default function ProgramHistory({ history, currentPlanId, onRestore }: Props) {
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  if (history.length === 0) return null;

  return (
    <section className="rounded-3xl border border-stone-800 bg-stone-900 p-5" aria-label="היסטוריית תוכניות">
      <div className="flex items-center gap-2">
        <History className="h-5 w-5 text-emerald-300" />
        <h2 className="font-extrabold text-white">תוכניות קודמות</h2>
      </div>
      <p className="mt-1 text-xs text-stone-400">כל תוכנית שהוחלפה נשמרת כאן — אפשר לצפות בה ולחזור אליה בכל זמן. התוכנית הנוכחית נשמרת גם היא לפני החזרה, כך ששום דבר לא הולך לאיבוד.</p>

      <ul className="mt-4 space-y-3">
        {history.map((entry) => {
          const isCurrent = entry.id === currentPlanId;
          const viewing = viewingId === entry.id;
          const confirming = confirmingId === entry.id;
          return (
            <li key={`${entry.id}-${entry.savedAt}`} className="overflow-hidden rounded-2xl border border-stone-800 bg-stone-950">
              <div className="flex items-center gap-3 p-3.5">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold leading-snug text-white line-clamp-2">{entry.title}</p>
                  <p className="mt-0.5 text-xs text-stone-500">
                    {formatDate(entry.savedAt)} · {GOAL_LABELS[entry.goal]} · <span className="num">{planSessionCount(entry.plan)}</span> אימונים
                    {isCurrent && <span className="ms-2 rounded-full bg-emerald-400/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">נוכחית</span>}
                  </p>
                </div>
                <button
                  onClick={() => {
                    setViewingId(viewing ? null : entry.id);
                    setConfirmingId(null);
                  }}
                  aria-expanded={viewing}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full bg-stone-800 px-3 py-1.5 text-xs font-bold text-stone-200 transition-colors hover:bg-stone-700"
                >
                  {viewing ? 'סגירה' : 'צפייה'}
                  <ChevronDown className={`h-3.5 w-3.5 transition-transform ${viewing ? 'rotate-180' : ''}`} />
                </button>
              </div>

              {viewing && (
                <div className="animate-fade-up border-t border-stone-800 px-3.5 py-3">
                  <p className="text-sm text-stone-300">{entry.plan.overview}</p>
                  <ul className="mt-3 space-y-3">
                    {entry.plan.weeks.map((week, wi) => (
                      <li key={wi}>
                        <p className="text-xs font-bold text-stone-400">
                          שבוע <span className="num">{week.week ?? wi + 1}</span>
                          {week.theme ? ` — ${week.theme}` : ''}
                        </p>
                        <ul className="mt-1.5 space-y-1.5">
                          {week.days.map((day, di) => (
                            <li key={di} className="rounded-xl bg-stone-900 px-3 py-2">
                              <p className="text-sm font-semibold text-white">{day.name}</p>
                              <p className="text-xs text-stone-500">
                                {day.focus} · <span className="num">{day.exercises.length}</span> תרגילים: {day.exercises.map((e) => e.name).join(' · ')}
                              </p>
                            </li>
                          ))}
                        </ul>
                      </li>
                    ))}
                  </ul>

                  {!isCurrent && (
                    <div className="mt-4">
                      {confirming ? (
                        <div className="space-y-2 rounded-2xl border border-stone-800 p-3">
                          <p className="text-sm text-stone-300">לחזור לתוכנית ״{entry.title}״? התוכנית הנוכחית תישמר בהיסטוריה לפני ההחלפה.</p>
                          <div className="grid grid-cols-2 gap-2">
                            <button onClick={() => setConfirmingId(null)} className="rounded-xl border border-stone-700 py-2.5 text-sm font-semibold text-stone-200">
                              ביטול
                            </button>
                            <button
                              onClick={() => {
                                setConfirmingId(null);
                                setViewingId(null);
                                onRestore(entry);
                              }}
                              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-400 py-2.5 text-sm font-extrabold text-stone-950 transition-colors hover:bg-emerald-300"
                            >
                              <RotateCcw className="h-4 w-4" /> שחזור התוכנית
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          onClick={() => setConfirmingId(entry.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-400/10 px-4 py-2.5 text-sm font-bold text-emerald-200 transition-colors hover:bg-emerald-400/20"
                        >
                          <RotateCcw className="h-4 w-4" /> חזרה לתוכנית הזו
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
