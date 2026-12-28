import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Crown, LogOut, Plus, RefreshCw, Share2, Trash2, UserPlus, Users } from 'lucide-react';
import { getSession, subscribeAuth } from '@/lib/authSync';
import {
  createGroup,
  joinGroupByCode,
  leaveGroup,
  listGroupBoard,
  listMyGroups,
  removeGroupMember,
  syncMyGroupProgress,
} from '@/lib/groupApi';
import {
  buildGroupProgress,
  defaultDisplayName,
  getGroupDisplayName,
  isValidDisplayName,
  isValidGroupName,
  normalizeInviteCode,
  setGroupDisplayName,
  sortGroupBoard,
  type GroupBoardRow,
  type GroupInfo,
} from '@/lib/groups';
import { formatDate } from '@/lib/format';
import { shareResultLabel, shareText } from '@/lib/share';
import type { RetentionState } from '@/lib/retention';
import { BTN_PRIMARY_SM, BTN_SECONDARY_SM, Section } from '@/components/Section';
import type { ActivityLog, ExerciseLog, WorkoutLogEntry } from '@/types';
import type { User } from '@supabase/supabase-js';

type Props = {
  workoutLog: WorkoutLogEntry[];
  exerciseLogs: ExerciseLog[];
  activities: ActivityLog[];
  retention: RetentionState;
};

/**
 * Live groups — create a group, invite friends with a code, and see each
 * other's training progress live. The board shares ONLY training progress
 * (XP, level, streak, active days this week, last workout date) plus the
 * display name each member chose. It NEVER shares body photos, scan
 * results, weight or measurements — the server table has no columns for
 * any of that (see supabase/migrations/20261227_groups.sql).
 *
 * When nobody is signed in, this section only explains that groups need
 * an account — the local friends board below (SocialLeaderboard) keeps
 * working exactly as before.
 */
export default function GroupBoard({ workoutLog, exerciseLogs, activities, retention }: Props) {
  const [user, setUser] = useState<User | null>(null);
  const [checked, setChecked] = useState(false);
  const [groups, setGroups] = useState<GroupInfo[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [board, setBoard] = useState<GroupBoardRow[] | null>(null);
  const [boardLoading, setBoardLoading] = useState(false);
  const [displayName, setDisplayName] = useState(() => getGroupDisplayName() ?? '');
  const [groupName, setGroupName] = useState('');
  const [codeInput, setCodeInput] = useState('');
  const [createdCode, setCreatedCode] = useState('');
  const [createdGroupName, setCreatedGroupName] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  /** The user id the board was last loaded for (undefined = not seen yet). */
  const prevUserIdRef = useRef<string | null | undefined>(undefined);
  const selectedIdRef = useRef<string | null>(null);

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  const myProgress = useMemo(
    () => buildGroupProgress({ workoutLog, exerciseLogs, activities, retention }),
    [workoutLog, exerciseLogs, activities, retention],
  );

  const loadGroups = useCallback(async () => {
    const result = await listMyGroups();
    if (result.ok) {
      setGroups(result.value);
      // A previous load failure must not linger once a load succeeds.
      // Safe: handleCreate/handleJoin/handleLeave set their success
      // notice only after this load returns.
      setNotice('');
      return result.value;
    }
    setNotice(result.error);
    return [];
  }, []);

  const loadBoard = useCallback(async (groupId: string) => {
    setBoardLoading(true);
    const result = await listGroupBoard(groupId);
    if (result.ok) setBoard(sortGroupBoard(result.value));
    else setNotice(result.error);
    setBoardLoading(false);
  }, []);

  // Track the signed-in user; when signed in, refresh my progress row so
  // friends see it live, then load my groups.
  useEffect(() => {
    let alive = true;
    getSession()
      .then((u) => {
        if (alive) setUser(u);
      })
      .catch(() => {
        /* local mode */
      })
      .finally(() => {
        if (alive) setChecked(true);
      });
    const unsubscribe = subscribeAuth((u) => {
      if (alive) setUser(u);
    });
    return () => {
      alive = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    let alive = true;
    // On an account switch the previous account's board (with its
    // "אתה/את" tag) must not linger: clear it now and reload it for the
    // new user once their groups are loaded.
    const switched = prevUserIdRef.current !== undefined && prevUserIdRef.current !== user.id;
    prevUserIdRef.current = user.id;
    if (switched) setBoard(null);
    // Load THIS user's stored name — replace whatever the field showed
    // for a previous account on this device, never keep it. Prefer the
    // name the user chose when joining (from their membership row), so a
    // name picked on another device shows up here too.
    void (async () => {
      const loaded = await loadGroups();
      if (!alive) return;
      const mine = loaded.find((g) => g.myDisplayName)?.myDisplayName;
      const name = getGroupDisplayName(user.id) ?? mine ?? defaultDisplayName(user.email);
      setDisplayName(name);
      // Push my current progress so the board is live.
      await syncMyGroupProgress(name, myProgress);
      if (!alive) return;
      if (switched) {
        const id = selectedIdRef.current;
        if (id && loaded.some((g) => g.id === id)) void loadBoard(id);
        else if (id) setSelectedId(null);
      }
    })();
    return () => {
      alive = false;
    };
  }, [user, loadGroups, loadBoard, myProgress]);

  useEffect(() => {
    if (selectedId) void loadBoard(selectedId);
    else setBoard(null);
  }, [selectedId, loadBoard]);

  const selectedGroup = groups.find((g) => g.id === selectedId) ?? null;

  const saveDisplayName = () => {
    if (!isValidDisplayName(displayName)) {
      setNotice('בחרו שם תצוגה של 1–30 תווים — זה השם שחברים יראו בלוח.');
      return false;
    }
    setGroupDisplayName(displayName.trim(), user?.id ?? undefined);
    return true;
  };

  const handleCreate = async () => {
    if (!isValidGroupName(groupName)) return setNotice('תנו לקבוצה שם של 1–40 תווים.');
    if (!saveDisplayName()) return;
    setBusy(true);
    setNotice('');
    const result = await createGroup(groupName, displayName);
    if (result.ok) {
      setCreatedCode(result.value.inviteCode);
      setCreatedGroupName(groupName);
      setGroupName('');
      const next = await loadGroups();
      setSelectedId(result.value.id);
      void loadBoard(result.value.id);
      setNotice(`הקבוצה נוצרה! שתפו את הקוד ${result.value.inviteCode} עם חברים.`);
      void next;
    } else {
      setNotice(result.error);
    }
    setBusy(false);
  };

  const handleJoin = async () => {
    const normalized = normalizeInviteCode(codeInput);
    if (!normalized) return setNotice('הקוד לא תקין — קוד הזמנה נראה כך: FORGE-AB12CD.');
    if (!saveDisplayName()) return;
    setBusy(true);
    setNotice('');
    const result = await joinGroupByCode(normalized, displayName);
    if (result.ok) {
      setCodeInput('');
      await loadGroups();
      setSelectedId(result.value.id);
      void loadBoard(result.value.id);
      setNotice(`הצטרפתם לקבוצה ״${result.value.name}״.`);
    } else {
      setNotice(result.error);
    }
    setBusy(false);
  };

  const handleShareCode = async (code: string, groupName: string) => {
    const result = await shareText({
      title: 'הזמנה לקבוצה ב-Forge',
      text: `בואו לקבוצה ״${groupName}״ ב-Forge!\nקוד ההצטרפות: ${code}\n\nהדביקו את הקוד בקבוצות החיות בלשונית הקהילה כדי להצטרף ולראות את ההתקדמות אחד של השני.`,
    });
    setNotice(shareResultLabel(result));
  };

  const handleLeave = async () => {
    if (!selectedGroup) return;
    if (!window.confirm(`לעזוב את הקבוצה ״${selectedGroup.name}״? ההתקדמות שלכם תפסיק להופיע לחברים.`)) return;
    setBusy(true);
    const result = await leaveGroup(selectedGroup.id);
    if (result.ok) {
      setSelectedId(null);
      setBoard(null);
      await loadGroups();
      setNotice('עזבתם את הקבוצה.');
    } else {
      setNotice(result.error);
    }
    setBusy(false);
  };

  const handleRemove = async (memberUserId: string, memberName: string) => {
    if (!selectedGroup) return;
    if (!window.confirm(`להסיר את ״${memberName}״ מהקבוצה ״${selectedGroup.name}״?`)) return;
    const result = await removeGroupMember(selectedGroup.id, memberUserId);
    if (result.ok) {
      void loadBoard(selectedGroup.id);
      setNotice(`״${memberName}״ הוסר/ה מהקבוצה.`);
    } else {
      setNotice(result.error);
    }
  };

  return (
    <Section
      title="קבוצות חיות"
      icon={Users}
      subtitle="צרו קבוצה, הזמינו חברים בקוד, וראו את ההתקדמות אחד של השני — חי, מהענן. משתפים רק: XP, רמה, רצף, ימים פעילים השבוע ותאריך אימון אחרון. לעולם לא משתפים תמונות גוף, תוצאות סריקה, משקל או מדידות."
    >
      {!checked ? (
        <p className="text-sm text-stone-400">בודק חיבור…</p>
      ) : !user ? (
        <div className="rounded-2xl border border-stone-800 bg-stone-950/60 p-4">
          <p className="text-sm font-extrabold text-white">קבוצות דורשות חשבון</p>
          <p className="mt-1 text-sm leading-relaxed text-stone-400">
            כדי ליצור קבוצה או להצטרף לאחת צריך להתחבר לחשבון — ההתחברות נמצאת בפרופיל, תחת ״חשבון וסנכרון״. בלי
            חשבון, לוח החברים המקומי למטה ממשיך לעבוד כרגיל.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Display name */}
          <div>
            <label className="mb-1.5 block text-sm font-bold text-stone-300" htmlFor="group-display-name">
              השם שחברים יראו בלוח
            </label>
            <input
              id="group-display-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder={defaultDisplayName(user.email)}
              aria-label="שם תצוגה בקבוצות"
              className="field w-full py-2.5"
            />
          </div>

          {/* Create a group */}
          <div className="rounded-2xl border border-stone-800 bg-stone-950/60 p-4">
            <p className="text-sm font-extrabold text-white">יצירת קבוצה חדשה</p>
            <div className="mt-3 flex gap-2">
              <input
                type="text"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="שם הקבוצה, למשל: החבר׳ה מהחדר כושר"
                aria-label="שם הקבוצה"
                className="field min-w-0 flex-1 py-2.5"
              />
              <button type="button" onClick={handleCreate} disabled={busy} className={`shrink-0 ${BTN_PRIMARY_SM}`}>
                <Plus className="h-4 w-4" /> יצירה
              </button>
            </div>
            {createdCode && (
              <div className="mt-3 flex items-center gap-2 rounded-xl bg-stone-900 p-2">
                <p
                  className="min-w-0 flex-1 break-all text-center font-mono text-sm font-bold tracking-wider text-emerald-300"
                  dir="ltr"
                >
                  {createdCode}
                </p>
                <button
                  type="button"
                  onClick={() => void handleShareCode(createdCode, createdGroupName)}
                  aria-label={`שיתוף קוד ההזמנה של ${createdGroupName}`}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-stone-700 text-stone-300 transition-colors hover:border-emerald-400/50 hover:text-emerald-300"
                >
                  <Share2 className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>

          {/* Join by code */}
          <div className="rounded-2xl border border-stone-800 bg-stone-950/60 p-4">
            <p className="text-sm font-extrabold text-white">הצטרפות עם קוד הזמנה</p>
            <p className="mt-0.5 text-xs text-stone-400">הדביקו קוד שקיבלתם מחבר לקבוצה שלו.</p>
            <div className="mt-3 flex gap-2">
              <input
                type="text"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder="FORGE-AB12CD"
                dir="ltr"
                aria-label="קוד הזמנה לקבוצה"
                className="field min-w-0 flex-1 py-2.5 text-left font-mono text-xs"
              />
              <button type="button" onClick={handleJoin} disabled={busy} className={`shrink-0 ${BTN_SECONDARY_SM}`}>
                <UserPlus className="h-4 w-4" /> הצטרפות
              </button>
            </div>
          </div>

          {/* My groups */}
          {groups.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-extrabold text-white">הקבוצות שלי</p>
              {groups.map((g) => (
                <div
                  key={g.id}
                  className={`rounded-2xl border p-3 ${selectedId === g.id ? 'border-emerald-400/40 bg-emerald-400/5' : 'border-stone-800 bg-stone-950/60'}`}
                >
                  <div className="flex items-center gap-3">
                    <button type="button" onClick={() => setSelectedId(g.id)} className="min-w-0 flex-1 text-start">
                      <p className="truncate font-extrabold text-white">
                        {g.name}
                        {g.isCreator && (
                          <span className="ms-2 shrink-0 rounded-full bg-amber-400/15 px-2 py-0.5 text-[11px] font-extrabold text-amber-300">
                            יוצר/ת
                          </span>
                        )}
                      </p>
                      <p className="mt-0.5 text-xs text-stone-400">
                        <span className="num font-bold text-stone-200">{g.memberCount}</span> חברים · קוד{' '}
                        <span className="font-mono" dir="ltr">
                          {g.inviteCode}
                        </span>
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleShareCode(g.inviteCode, g.name)}
                      aria-label={`שיתוף קוד ההזמנה של ${g.name}`}
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-stone-700 text-stone-300 transition-colors hover:border-emerald-400/50 hover:text-emerald-300"
                    >
                      <Share2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Selected group board */}
          {selectedGroup && (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <p className="min-w-0 flex-1 truncate text-sm font-extrabold text-white">לוח הקבוצה: {selectedGroup.name}</p>
                <button
                  type="button"
                  onClick={() => void loadBoard(selectedGroup.id)}
                  disabled={boardLoading}
                  aria-label="רענון לוח הקבוצה"
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-stone-700 text-stone-300 transition-colors hover:border-stone-500 disabled:opacity-50"
                >
                  <RefreshCw className={`h-4 w-4 ${boardLoading ? 'animate-spin' : ''}`} />
                </button>
              </div>
              {boardLoading && !board ? (
                <p className="text-sm text-stone-400">טוען את לוח הקבוצה…</p>
              ) : board && board.length > 0 ? (
                board.map((row) => (
                  <div
                    key={row.userId}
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
                        {row.displayName}
                        {row.isMe && (
                          <span className="shrink-0 rounded-full bg-emerald-400 px-2 py-0.5 text-[11px] font-extrabold text-stone-950">
                            אתה/את
                          </span>
                        )}
                        {row.isCreator && (
                          <span className="shrink-0 rounded-full bg-amber-400/15 px-2 py-0.5 text-[11px] font-extrabold text-amber-300">
                            יוצר/ת
                          </span>
                        )}
                      </p>
                      <p className="mt-0.5 text-xs text-stone-400">
                        רמה <span className="num font-bold text-stone-200">{row.progress.level}</span> ({row.progress.levelName}) ·{' '}
                        <span className="num font-bold text-stone-200">{row.progress.xp}</span> XP · רצף{' '}
                        <span className="num font-bold text-stone-200">{row.progress.streakDays}</span> ימים ·{' '}
                        <span className="num font-bold text-stone-200">{row.progress.activeDaysWeek}</span> פעילים השבוע
                      </p>
                      <p className="mt-0.5 text-xs text-stone-500">
                        אימון אחרון: {row.progress.lastWorkoutDate ? formatDate(row.progress.lastWorkoutDate) : 'עוד לא התאמן'}
                      </p>
                    </div>
                    {selectedGroup.isCreator && !row.isMe && (
                      <button
                        type="button"
                        onClick={() => void handleRemove(row.userId, row.displayName)}
                        aria-label={`הסרת ${row.displayName} מהקבוצה`}
                        className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-stone-600 transition-colors hover:bg-stone-800 hover:text-red-300"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))
              ) : (
                <p className="text-sm text-stone-400">אין חברים בלוח עדיין — שתפו את הקוד כדי להזמין חברים.</p>
              )}
              <button
                type="button"
                onClick={handleLeave}
                disabled={busy}
                className="mt-1 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-red-300 transition-colors hover:bg-red-500/10 disabled:opacity-50"
              >
                <LogOut className="h-4 w-4" /> עזיבת הקבוצה
              </button>
            </div>
          )}
        </div>
      )}

      {notice && (
        <p role="status" className="mt-3 text-xs font-semibold text-emerald-300">
          {notice}
        </p>
      )}
    </Section>
  );
}
