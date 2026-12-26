import { useMemo, useState } from 'react';
import { Crown, Share2, Trash2, UserPlus, Users } from 'lucide-react';
import { BTN_PRIMARY_SM, BTN_SECONDARY_SM, Section } from '@/components/Section';
import { shareResultLabel } from '@/lib/share';
import UndoToast, { useUndoToast } from '@/components/UndoToast';
import {
  addFriend,
  importFriendFromCode,
  leaderboardRows,
  loadFriends,
  myProgressSummary,
  removeFriend,
  shareMyProgress,
  type Friend,
} from '@/lib/social';
import type { RetentionState } from '@/lib/retention';
import { useStoredState } from '@/lib/storage';
import type { ActivityLog, ExerciseLog, WorkoutLogEntry } from '@/types';

type Props = {
  /** Name shown for the user's own row (defaults to "אני"). */
  displayName?: string;
  workoutLog: WorkoutLogEntry[];
  exerciseLogs: ExerciseLog[];
  activities: ActivityLog[];
  retention: RetentionState;
};

/**
 * Local friends leaderboard — honest by design: this is NOT a live server
 * leaderboard. It shows only the user and friends added by hand on this
 * device (or imported from a progress code a friend shared). No strangers,
 * no fake data, nothing fetched from anywhere.
 */
export default function SocialLeaderboard({ displayName = 'אני', workoutLog, exerciseLogs, activities, retention }: Props) {
  const [friends, setFriends] = useStoredState<Friend[]>('social.friends', []);
  const [name, setName] = useState('');
  const [manualDays, setManualDays] = useState('');
  const [manualXp, setManualXp] = useState('');
  const [codeInput, setCodeInput] = useState('');
  const [myCode, setMyCode] = useState('');
  const [notice, setNotice] = useState('');
  const { undo, showUndo, handleUndo, dismiss: dismissUndo } = useUndoToast();

  const myProgress = useMemo(
    () => myProgressSummary({ workoutLog, exerciseLogs, activities, retention }),
    [workoutLog, exerciseLogs, activities, retention],
  );
  const rows = useMemo(() => leaderboardRows({ name: displayName, progress: myProgress }, friends), [displayName, myProgress, friends]);

  const addManualFriend = () => {
    const trimmed = name.trim();
    if (!trimmed) return setNotice('יש להזין שם לחבר.');
    const progress = {
      activeDays: Math.max(0, Math.floor(Number(manualDays) || 0)),
      xp: Math.max(0, Math.floor(Number(manualXp) || 0)),
      challengesCompleted: 0,
      challengesJoined: 0,
    };
    addFriend(trimmed, progress, 'manual');
    setFriends(loadFriends());
    setName('');
    setManualDays('');
    setManualXp('');
    setNotice(`״${trimmed}״ נוסף/ה ללוח. אפשר לעדכן את ההתקדמות שלו/ה בכל עת באמצעות קוד חדש ממנו/ה.`);
  };

  const shareMine = async () => {
    const { result, code } = await shareMyProgress(displayName, myProgress);
    setMyCode(code);
    setNotice(shareResultLabel(result));
  };

  const importCode = () => {
    if (!codeInput.trim()) return setNotice('יש להדביק קוד התקדמות של חבר.');
    const next = importFriendFromCode(codeInput);
    if (!next) return setNotice('הקוד לא תקין — ודאו שהועתק במלואו, כולל התחלת FORGE1-.');
    setFriends(next);
    setCodeInput('');
    setNotice('החבר נוסף/עודכן בלוח בהצלחה.');
  };

  const remove = (id: string, friendName: string) => {
    const index = friends.findIndex((f) => f.id === id);
    const removed = friends[index];
    setFriends(removeFriend(id));
    setNotice(`״${friendName}״ הוסר/ה מהלוח.`);
    if (removed) {
      showUndo(`״${friendName}״ הוסר/ה מהלוח`, () => {
        setFriends((prev) => {
          const next = [...prev];
          next.splice(Math.min(index, next.length), 0, removed);
          return next;
        });
      });
    }
  };

  return (
    <Section
      title="לוח חברים"
      icon={Users}
      subtitle="לוח מקומי בלבד: החברים כאן נוספו ידנית במכשיר הזה. אין חיבור לשרת, אין דירוג ארצי ואין נתונים חיים — רק אתם והחברים שהוספתם."
    >
      {/* Ranked rows — me + locally added friends, by XP. */}
      <div className="space-y-2">
        {rows.map((row) => (
          <div
            key={row.id}
            className={`flex items-center gap-3 rounded-2xl border p-3 ${
              row.isMe ? 'border-emerald-400/40 bg-emerald-400/5' : 'border-stone-800 bg-stone-950/60'
            }`}
          >
            <span
              className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-extrabold ${
                row.rank === 1
                  ? 'bg-amber-400 text-stone-950'
                  : row.rank === 2
                    ? 'bg-stone-300 text-stone-950'
                    : row.rank === 3
                      ? 'bg-orange-300 text-stone-950'
                      : 'bg-stone-800 text-stone-300'
              }`}
            >
              <span className="num">{row.rank}</span>
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 truncate font-extrabold text-white">
                {row.rank === 1 && <Crown className="h-4 w-4 shrink-0 text-amber-400" />}
                {row.name}
                {row.isMe && (
                  <span className="shrink-0 rounded-full bg-emerald-400 px-2 py-0.5 text-[11px] font-extrabold text-stone-950">אתה/את</span>
                )}
              </p>
              <p className="mt-0.5 text-xs text-stone-400">
                <span className="num font-bold text-stone-200">{row.progress.xp}</span> XP ·{' '}
                <span className="num font-bold text-stone-200">{row.progress.activeDays}</span> ימים פעילים ·{' '}
                <span className="num font-bold text-stone-200">
                  {row.progress.challengesCompleted}/{row.progress.challengesJoined}
                </span>{' '}
                אתגרים
              </p>
            </div>
            {!row.isMe && (
              <button
                type="button"
                onClick={() => remove(row.id, row.name)}
                aria-label={`הסרת ${row.name} מהלוח`}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-stone-600 transition-colors hover:bg-stone-800 hover:text-red-300"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Share my progress code */}
      <div className="mt-4 rounded-2xl border border-stone-800 bg-stone-950/60 p-4">
        <p className="text-sm font-extrabold text-white">שתפו את ההתקדמות שלכם</p>
        <p className="mt-0.5 text-xs text-stone-400">שלחו לחבר קוד קצר — הוא ידביק אותו אצלו ותופיעו בלוח שלו.</p>
        <button
          type="button"
          onClick={shareMine}
          className={`mt-3 ${BTN_PRIMARY_SM}`}
        >
          <Share2 className="h-4 w-4" /> שיתוף הקוד שלי
        </button>
        {myCode && (
          <p className="mt-3 break-all rounded-xl bg-stone-900 p-3 font-mono text-[11px] leading-relaxed text-stone-300" dir="ltr">
            {myCode}
          </p>
        )}
      </div>

      {/* Import a friend's code */}
      <div className="mt-3 rounded-2xl border border-stone-800 bg-stone-950/60 p-4">
        <p className="text-sm font-extrabold text-white">ייבוא קוד של חבר</p>
        <p className="mt-0.5 text-xs text-stone-400">הדביקו קוד שקיבלתם מחבר כדי להוסיף אותו ללוח, או לעדכן את ההתקדמות שלו/ה.</p>
        <div className="mt-3 flex gap-2">
          <input
            type="text"
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value)}
            placeholder="FORGE1-…"
            dir="ltr"
            aria-label="קוד התקדמות של חבר"
            className="field min-w-0 flex-1 py-2.5 text-left font-mono text-xs"
          />
          <button
            type="button"
            onClick={importCode}
            className={`shrink-0 ${BTN_SECONDARY_SM}`}
          >
            ייבוא
          </button>
        </div>
      </div>

      {/* Add a friend manually */}
      <div className="mt-3 rounded-2xl border border-stone-800 bg-stone-950/60 p-4">
        <p className="text-sm font-extrabold text-white">הוספת חבר ידנית</p>
        <p className="mt-0.5 text-xs text-stone-400">הזינו את ההתקדמות שהחבר סיפר לכם — אפשר לעדכן אותה אחר כך עם קוד ממנו/ה.</p>
        <div className="mt-3 space-y-2">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="שם החבר"
            aria-label="שם החבר"
            className="field w-full py-2.5"
          />
          <div className="flex gap-2">
            <input
              type="number"
              inputMode="numeric"
              min="0"
              value={manualDays}
              onChange={(e) => setManualDays(e.target.value)}
              placeholder="ימים פעילים"
              aria-label="ימים פעילים"
              className="field min-w-0 flex-1 py-2.5"
            />
            <input
              type="number"
              inputMode="numeric"
              min="0"
              value={manualXp}
              onChange={(e) => setManualXp(e.target.value)}
              placeholder="נקודות XP"
              aria-label="נקודות XP"
              className="field min-w-0 flex-1 py-2.5"
            />
          </div>
          <button
            type="button"
            onClick={addManualFriend}
            className={BTN_SECONDARY_SM}
          >
            <UserPlus className="h-4 w-4" /> הוספת חבר
          </button>
        </div>
      </div>

      {notice && (
        <p role="status" className="mt-3 text-xs font-semibold text-emerald-300">
          {notice}
        </p>
      )}
      <UndoToast undo={undo} onUndo={handleUndo} onDismiss={dismissUndo} />
    </Section>
  );
}
