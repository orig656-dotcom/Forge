import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUp, MessageCircle, Salad, Trash2, WifiOff } from 'lucide-react';
import AdjustmentRule from '@/components/AdjustmentRule';
import ChatText from '@/components/ChatText';
import FoodLog from '@/components/FoodLog';
import NutritionTargets from '@/components/NutritionTargets';
import Sheet from '@/components/Sheet';
import { askNutritionCoach } from '@/lib/api';
import {
  activityFactor,
  clampOffset,
  coachContext,
  computeTargets,
  currentWeight,
  prDrops,
  recommend,
  weightTrend,
} from '@/lib/nutrition';
import { useStoredState } from '@/lib/storage';
import type { RetentionState } from '@/lib/retention';
import type { ActivityLog, ChatMessage, ExerciseLog, Profile, WeightEntry, WorkoutLogEntry } from '@/types';

type Props = {
  profile: Profile;
  weights: WeightEntry[];
  exerciseLogs: ExerciseLog[];
  workoutLog: WorkoutLogEntry[];
  activities: ActivityLog[];
  retention?: RetentionState;
  onRetentionChange?: (next: RetentionState | ((prev: RetentionState) => RetentionState)) => void;
};

const STARTERS = [
  'בנו לי תפריט יומי לפי היעד שלי',
  'איך לחלק את המאקרו שלי סביב האימון?',
  'תכנית הכנת ארוחות חסכונית לשבוע לפי היעד הקלורי שלי',
  'רעיונות צמחוניים כדי לעמוד ביעד החלבון שלי',
];
const HISTORY_LIMIT = 20;
const MAX_LENGTH = 2000;

export default function FuelTab({ profile, weights, exerciseLogs, workoutLog, activities, retention, onRetentionChange }: Props) {
  const [messages, setMessages] = useStoredState<ChatMessage[]>('chat', []);
  const [offset, setOffset] = useStoredState<number>('nutritionAdjustKcal', 0);
  const [appliedAt, setAppliedAt] = useStoredState<string | null>('nutritionAdjustAt', null);
  const units = profile.units ?? 'metric';

  const plan = useMemo(() => {
    const now = new Date();
    const activity = activityFactor(workoutLog, exerciseLogs, activities, now);
    const targets = computeTargets(profile, currentWeight(profile, weights), activity, Number(offset) || 0);
    const trend = weightTrend(weights, profile.goal, now);
    const pr = prDrops(exerciseLogs, now);
    const rec = recommend(trend, pr, targets);
    return { targets, trend, pr, rec, context: coachContext(targets, trend, rec) };
  }, [profile, weights, exerciseLogs, workoutLog, activities, offset]);

  const applyChange = () => {
    setOffset((prev) => clampOffset((Number(prev) || 0) + plan.rec.deltaKcal));
    setAppliedAt(new Date().toISOString());
  };
  const resetChange = () => {
    setOffset(0);
    setAppliedAt(null);
  };
  const compact = messages.length > 0;
  const cards = (
    <div className="space-y-4">
      <NutritionTargets targets={plan.targets} compact={compact} />
      <AdjustmentRule
        targets={plan.targets}
        trend={plan.trend}
        pr={plan.pr}
        rec={plan.rec}
        units={units}
        appliedAt={appliedAt}
        compact={compact}
        onApply={applyChange}
        onReset={resetChange}
      />
    </div>
  );
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [lastFailed, setLastFailed] = useState('');
  const [chatOpen, setChatOpen] = useState(false);
  const [online, setOnline] = useState(() => navigator.onLine);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, loading, chatOpen]);

  const send = async (text: string) => {
    const content = text.trim().slice(0, MAX_LENGTH);
    if (!content || loading || !navigator.onLine) return;
    const next: ChatMessage[] = [...messages, { role: 'user', content }];
    setMessages(next);
    setInput('');
    setError('');
    setLastFailed('');
    setLoading(true);
    try {
      let history = next.slice(-HISTORY_LIMIT);
      while (history.length && history[0].role !== 'user') history = history.slice(1);
      const reply = await askNutritionCoach(profile, history, plan.context);
      setMessages((prev) => [...prev, { role: 'model', content: reply }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'משהו השתבש. נסו שוב.');
      setLastFailed(content);
    } finally {
      setLoading(false);
    }
  };

  const retrySend = () => {
    if (!lastFailed) return;
    send(lastFailed);
  };

  return (
    <div className="flex min-h-[calc(100vh-11rem)] flex-col">
      {messages.length === 0 ? (
        <div className="flex-1 animate-fade-up space-y-4">
          <div>
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-400/15 text-emerald-300">
              <Salad className="h-6 w-6" />
            </div>
            <h1 className="mt-4 text-3xl font-extrabold text-white">תדלקו את ההתקדמות שלכם</h1>
            <p className="mt-2 text-stone-400">
              יעד יומי שמחושב לפי המטרה, המשקל והפעילות שלכם, ומאמן תזונה שבונה תפריטים בדיוק לפי המספרים האלה. אפשר לשאול בכל שפה.
            </p>
          </div>
          {cards}
          <p className="text-xs text-stone-500">
            הכוונה תזונתית כללית, לא ייעוץ רפואי. אם יש לכם אלרגיות, מצב רפואי או היסטוריה של הפרעות אכילה, התייעצו עם דיאטנית או דיאטן מוסמכים.
          </p>
        </div>
      ) : (
        <div className="flex-1 space-y-4">
          {cards}
          <button
            onClick={() => setChatOpen(true)}
            className="flex w-full items-center gap-3 rounded-2xl border border-stone-800 bg-stone-900 p-4 text-start transition-colors hover:border-emerald-400/50"
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-emerald-400/15 text-emerald-300">
              <MessageCircle className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold text-white">שיחה עם מאמן התזונה</span>
              <span className="block truncate text-xs text-stone-400">
                <span className="num">{messages.length}</span> הודעות — לחצו כדי להמשיך לשוחח
              </span>
            </span>
          </button>
        </div>
      )}

      <div className="mt-6">
        <FoodLog targets={plan.targets} retention={retention} onRetentionChange={onRetentionChange} />
      </div>

      {/* Spacer so the last content can scroll fully above the floating
          chat button (and the bottom nav) instead of sliding underneath it. */}
      <div aria-hidden className="h-20 shrink-0" />

      {/* Floating chat button — the nutrition chat lives in a sheet now. */}
      <button
        onClick={() => setChatOpen(true)}
        aria-label="צ׳אט עם מאמן התזונה"
        className="fixed bottom-24 end-4 z-40 grid h-14 w-14 place-items-center rounded-full bg-emerald-400 text-stone-950 shadow-lg shadow-black/40 transition-all hover:bg-emerald-300 active:scale-95"
      >
        <MessageCircle className="h-6 w-6" />
      </button>

      <Sheet open={chatOpen} onClose={() => setChatOpen(false)} title="מאמן תזונה">
        <div className="flex flex-col">
          {messages.length === 0 ? (
            <div className="space-y-2">
              <p className="text-xs font-bold text-stone-500">שאלו את המאמן</p>
              {STARTERS.map((s) => (
                <button
                  key={s}
                  onClick={() => send(s)}
                  disabled={!online || loading}
                  className="w-full rounded-2xl border border-stone-800 bg-stone-900 p-4 text-start text-sm font-semibold text-stone-200 transition-all hover:border-emerald-400/50 hover:text-white active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {s}
                </button>
              ))}
              {!online && (
                <p className="flex items-center gap-1.5 text-sm font-semibold text-stone-400">
                  <WifiOff className="h-4 w-4" />
                  אין חיבור לאינטרנט — המאמן דורש רשת
                </p>
              )}
            </div>
          ) : (
            <>
              <div className="flex justify-end">
                <button
                  onClick={() => setMessages([])}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-500 transition-colors hover:text-stone-300"
                >
                  <Trash2 className="h-3.5 w-3.5" /> ניקוי שיחה
                </button>
              </div>
              <div className="mt-3 space-y-4">
                {messages.map((m, i) => (
                  <div key={i} className={`flex animate-fade-up ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div
                      dir="auto"
                      className={`max-w-[88%] rounded-3xl px-4 py-3 text-sm ${
                        m.role === 'user'
                          ? 'rounded-ee-lg bg-emerald-400 font-semibold text-stone-950'
                          : 'rounded-es-lg border border-stone-800 bg-stone-900 text-stone-200'
                      }`}
                    >
                      {m.role === 'user' ? <p className="whitespace-pre-wrap">{m.content}</p> : <ChatText text={m.content} />}
                    </div>
                  </div>
                ))}
                {loading && (
                  <div className="flex justify-start">
                    <div className="flex gap-1.5 rounded-3xl rounded-es-lg border border-stone-800 bg-stone-900 px-5 py-4">
                      {[0, 150, 300].map((d) => (
                        <span key={d} className="h-2 w-2 animate-bounce rounded-full bg-emerald-400" style={{ animationDelay: `${d}ms` }} />
                      ))}
                    </div>
                  </div>
                )}
                {error && (
                  <div className="space-y-2 rounded-xl bg-red-500/10 px-4 py-3">
                    <p role="alert" className="text-sm font-semibold text-red-300">
                      {error}
                    </p>
                    {lastFailed && (
                      <button
                        onClick={retrySend}
                        disabled={loading || !online}
                        className="rounded-xl border border-red-500/40 px-4 py-2 text-sm font-bold text-red-300 transition-colors hover:bg-red-500/20 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        נסה שוב
                      </button>
                    )}
                  </div>
                )}
                <div ref={endRef} />
              </div>
            </>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
            className="sticky bottom-0 mt-4 flex items-end gap-2 rounded-2xl border border-stone-800 bg-stone-900 p-2"
          >
            <textarea
              dir="auto"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  send(input);
                }
              }}
              maxLength={MAX_LENGTH}
              rows={1}
              placeholder="שאלו על ארוחות, מאקרו, מתכונים..."
              className="max-h-32 min-h-[44px] flex-1 resize-none bg-transparent px-3 py-2.5 text-sm text-white placeholder:text-stone-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!input.trim() || loading || !online}
              aria-label="שליחה"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-emerald-400 text-stone-950 transition-all hover:bg-emerald-300 active:scale-95 disabled:bg-stone-800 disabled:text-stone-600"
            >
              <ArrowUp className="h-5 w-5" strokeWidth={2.5} />
            </button>
          </form>
          {!online && (
            <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-stone-400">
              <WifiOff className="h-3.5 w-3.5" />
              אין חיבור לאינטרנט — המאמן דורש רשת
            </p>
          )}
        </div>
      </Sheet>
    </div>
  );
}
