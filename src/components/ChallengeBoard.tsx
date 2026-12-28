import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Crown, Flame, ImagePlus, LogOut, Plus, RefreshCw, Share2, Trash2, UserPlus, X } from 'lucide-react';
import { getSession, subscribeAuth } from '@/lib/authSync';
import {
  createChallenge,
  deleteMyPhoto,
  getPhotoUrl,
  isValidChallengeEndDate,
  isValidChallengeName,
  joinChallengeByCode,
  leaveChallenge,
  listChallengeBoard,
  listMyChallenges,
  rankChallengeBoard,
  removeChallengeMember,
  toggleFire,
  uploadChallengePhoto,
  uploadLegacyPhoto,
  type ChallengeBoardMember,
  type ChallengeBoardRow,
  type ChallengeInfo,
  type ChallengePhoto,
  type ChallengePhotoKind,
} from '@/lib/challengeApi';
import { defaultDisplayName, getGroupDisplayName, isValidDisplayName, normalizeInviteCode, setGroupDisplayName } from '@/lib/groups';
import { listLegacy } from '@/lib/legacyDb';
import { formatDate } from '@/lib/format';
import { shareResultLabel, shareText } from '@/lib/share';
import { BTN_PRIMARY_SM, BTN_SECONDARY_SM, Section } from '@/components/Section';
import type { LegacyEntry, Pose } from '@/types';
import type { User } from '@supabase/supabase-js';

const POSE_LABELS: Record<Pose, string> = { front: 'חזית', side: 'צד', back: 'גב' };
const KIND_LABELS: Record<ChallengePhotoKind, string> = { before: 'לפני', after: 'אחרי' };

type LegacyPhotoItem = { entryId: string; date: string; pose: Pose; dataUrl: string };

function legacyPhotoItems(entries: LegacyEntry[]): LegacyPhotoItem[] {
  const items: LegacyPhotoItem[] = [];
  for (const entry of entries) {
    for (const pose of ['front', 'side', 'back'] as Pose[]) {
      const dataUrl = entry.photos?.[pose];
      if (dataUrl) items.push({ entryId: entry.id, date: entry.date, pose, dataUrl });
    }
  }
  return items;
}

/**
 * Physique challenge ("אתגר גוף") — create a challenge, invite friends
 * with a code, and post before/after photos that only challenge members
 * can see. Members give each other's photos a 🔥; the board is ranked by
 * total 🔥.
 *
 * Privacy: only the photos a member explicitly posted to THIS challenge
 * are ever shown, and only to its members. Nothing else leaves the
 * device — never weight, scan results, measurements, food or email
 * (see supabase/migrations/20261227_physique_challenges.sql). Photos
 * live in a private bucket and are displayed through short-lived signed
 * URLs.
 *
 * When nobody is signed in, this section only explains that challenges
 * need an account — groups and the local friends board keep working.
 */
export default function ChallengeBoard() {
  const [user, setUser] = useState<User | null>(null);
  const [checked, setChecked] = useState(false);
  const [challenges, setChallenges] = useState<ChallengeInfo[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [board, setBoard] = useState<ChallengeBoardRow[] | null>(null);
  const [boardLoading, setBoardLoading] = useState(false);
  const [displayName, setDisplayName] = useState(() => getGroupDisplayName() ?? '');
  const [challengeName, setChallengeName] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [codeInput, setCodeInput] = useState('');
  const [createdCode, setCreatedCode] = useState('');
  const [createdChallengeName, setCreatedChallengeName] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});
  /** The user id the board was last loaded for (undefined = not seen yet). */
  const prevUserIdRef = useRef<string | null | undefined>(undefined);
  const selectedIdRef = useRef<string | null>(null);

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);
  const [uploadKind, setUploadKind] = useState<ChallengePhotoKind>('before');
  const [uploading, setUploading] = useState(false);
  const [legacyItems, setLegacyItems] = useState<LegacyPhotoItem[]>([]);
  const [showLegacyPicker, setShowLegacyPicker] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadChallenges = useCallback(async () => {
    const result = await listMyChallenges();
    if (result.ok) {
      setChallenges(result.value);
      // A previous load failure must not linger once a load succeeds.
      // Safe: handleCreate/handleJoin/handleLeave set their success
      // notice only after this load returns.
      setNotice('');
      return result.value;
    }
    setNotice(result.error);
    return [];
  }, []);

  const loadBoard = useCallback(async (challengeId: string) => {
    setBoardLoading(true);
    const result = await listChallengeBoard(challengeId);
    if (result.ok) setBoard(rankChallengeBoard(result.value));
    else setNotice(result.error);
    setBoardLoading(false);
  }, []);

  // Track the signed-in user; when signed in, load my challenges and my
  // Legacy (check-in) photos for the picker.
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
    // "אתה/את" tag and its signed photo URLs) must not linger: clear it
    // now and reload it for the new user once their challenges load.
    const switched = prevUserIdRef.current !== undefined && prevUserIdRef.current !== user.id;
    prevUserIdRef.current = user.id;
    if (switched) {
      setBoard(null);
      setPhotoUrls({});
    }
    // Load THIS user's stored name — replace whatever the field showed
    // for a previous account on this device, never keep it. Prefer the
    // name the user chose when joining (from their membership row), so a
    // name picked on another device shows up here too.
    void (async () => {
      const loaded = await loadChallenges();
      if (!alive) return;
      const mine = loaded.find((c) => c.myDisplayName)?.myDisplayName;
      const name = getGroupDisplayName(user.id) ?? mine ?? defaultDisplayName(user.email);
      setDisplayName(name);
      if (switched) {
        const id = selectedIdRef.current;
        if (id && loaded.some((c) => c.id === id)) void loadBoard(id);
        else if (id) setSelectedId(null);
      }
    })();
    listLegacy()
      .then((entries) => setLegacyItems(legacyPhotoItems(entries)))
      .catch(() => setLegacyItems([]));
    return () => {
      alive = false;
    };
  }, [user, loadChallenges, loadBoard]);

  useEffect(() => {
    if (selectedId) void loadBoard(selectedId);
    else setBoard(null);
  }, [selectedId, loadBoard]);

  const selectedChallenge = challenges.find((c) => c.id === selectedId) ?? null;
  const myRow = useMemo(() => board?.find((r) => r.isMe) ?? null, [board]);

  // Default the upload kind to "after" once I already have a before photo.
  useEffect(() => {
    if (myRow) setUploadKind(myRow.before && !myRow.after ? 'after' : 'before');
  }, [myRow]);

  // Resolve signed URLs for the photos on the board (cached in the API layer).
  useEffect(() => {
    if (!board) return;
    const paths = new Set<string>();
    for (const row of board) {
      if (row.before) paths.add(row.before.storagePath);
      if (row.after) paths.add(row.after.storagePath);
    }
    let alive = true;
    void Promise.all(
      [...paths].map(async (path) => {
        const url = await getPhotoUrl(path);
        return [path, url] as const;
      }),
    ).then((pairs) => {
      if (!alive) return;
      setPhotoUrls((prev) => {
        const next = { ...prev };
        for (const [path, url] of pairs) if (url) next[path] = url;
        return next;
      });
    });
    return () => {
      alive = false;
    };
  }, [board]);

  const saveDisplayName = () => {
    if (!isValidDisplayName(displayName)) {
      setNotice('בחרו שם תצוגה של 1–30 תווים — זה השם שחברים יראו בלוח.');
      return false;
    }
    setGroupDisplayName(displayName.trim(), user?.id ?? undefined);
    return true;
  };

  const handleCreate = async () => {
    if (!isValidChallengeName(challengeName)) return setNotice('תנו לאתגר שם של 1–40 תווים.');
    if (!isValidChallengeEndDate(endsAt || null)) return setNotice('תאריך הסיום צריך להיות בעתיד — אחרי היום.');
    if (!saveDisplayName()) return;
    setBusy(true);
    setNotice('');
    const result = await createChallenge(challengeName, endsAt || null, displayName);
    if (result.ok) {
      setCreatedCode(result.value.inviteCode);
      setCreatedChallengeName(challengeName);
      setChallengeName('');
      setEndsAt('');
      await loadChallenges();
      setSelectedId(result.value.id);
      void loadBoard(result.value.id);
      setNotice(`האתגר נוצר! שתפו את הקוד ${result.value.inviteCode} עם חברים.`);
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
    const result = await joinChallengeByCode(normalized, displayName);
    if (result.ok) {
      setCodeInput('');
      await loadChallenges();
      setSelectedId(result.value.id);
      void loadBoard(result.value.id);
      setNotice(`הצטרפתם לאתגר ״${result.value.name}״.`);
    } else {
      setNotice(result.error);
    }
    setBusy(false);
  };

  const handleShareCode = async (code: string, challengeNameText: string) => {
    const result = await shareText({
      title: 'הזמנה לאתגר גוף ב-Forge',
      text: `בואו לאתגר הגוף ״${challengeNameText}״ ב-Forge!\nקוד ההצטרפות: ${code}\n\nהדביקו את הקוד באתגר הגוף בלשונית הקהילה כדי להצטרף, להעלות תמונת לפני/אחרי ולתת 🔥.`,
    });
    setNotice(shareResultLabel(result));
  };

  const handleLeave = async () => {
    if (!selectedChallenge) return;
    if (!window.confirm(`לעזוב את האתגר ״${selectedChallenge.name}״? התמונות שהעליתם יימחקו מהלוח.`)) return;
    setBusy(true);
    const result = await leaveChallenge(selectedChallenge.id);
    if (result.ok) {
      setSelectedId(null);
      setBoard(null);
      await loadChallenges();
      setNotice('עזבתם את האתגר.');
    } else {
      setNotice(result.error);
    }
    setBusy(false);
  };

  const handleRemove = async (memberUserId: string, memberName: string) => {
    if (!selectedChallenge) return;
    if (!window.confirm(`להסיר את ״${memberName}״ מהאתגר ״${selectedChallenge.name}״?`)) return;
    const result = await removeChallengeMember(selectedChallenge.id, memberUserId);
    if (result.ok) {
      void loadBoard(selectedChallenge.id);
      setNotice(`״${memberName}״ הוסר/ה מהאתגר.`);
    } else {
      setNotice(result.error);
    }
  };

  const handleFilePicked = async (file: File | undefined) => {
    if (!file || !selectedChallenge) return;
    setUploading(true);
    setNotice('');
    const result = await uploadChallengePhoto(selectedChallenge.id, uploadKind, file);
    if (result.ok) {
      setNotice(`התמונה (${KIND_LABELS[uploadKind]}) הועלתה ללוח.`);
      void loadBoard(selectedChallenge.id);
    } else {
      setNotice(result.error);
    }
    setUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleLegacyPick = async (item: LegacyPhotoItem) => {
    if (!selectedChallenge) return;
    setUploading(true);
    setNotice('');
    const result = await uploadLegacyPhoto(
      selectedChallenge.id,
      uploadKind,
      item.dataUrl,
      `legacy-${item.entryId}-${item.pose}.jpg`,
    );
    if (result.ok) {
      setShowLegacyPicker(false);
      setNotice(`תמונת הצ׳ק-אין (${KIND_LABELS[uploadKind]}) הועלתה ללוח.`);
      void loadBoard(selectedChallenge.id);
    } else {
      setNotice(result.error);
    }
    setUploading(false);
  };

  const handleDeletePhoto = async (photo: ChallengePhoto) => {
    if (!selectedChallenge) return;
    if (!window.confirm(`להסיר את תמונת ה״${KIND_LABELS[photo.kind]}״ מהלוח?`)) return;
    const result = await deleteMyPhoto(photo.id);
    if (result.ok) {
      setNotice('התמונה הוסרה מהלוח.');
      void loadBoard(selectedChallenge.id);
    } else {
      setNotice(result.error);
    }
  };

  const handleFire = async (photo: ChallengePhoto) => {
    if (!board) return;
    // Optimistic toggle; reload on failure so the count is never wrong.
    const nextFired = !photo.firedByMe;
    const patch = (rows: ChallengeBoardRow[]) =>
      rows.map((row) => {
        const apply = (p?: ChallengePhoto) =>
          p && p.id === photo.id ? { ...p, firedByMe: nextFired, fireCount: p.fireCount + (nextFired ? 1 : -1) } : p;
        return { ...row, before: apply(row.before), after: apply(row.after) };
      });
    setBoard(patch(board));
    const result = await toggleFire(photo.id);
    if (result.ok) {
      setBoard((rows) =>
        rows
          ? rows.map((row) => {
              const apply = (p?: ChallengePhoto) =>
                p && p.id === photo.id ? { ...p, firedByMe: result.value.fired, fireCount: result.value.fireCount } : p;
              return { ...row, before: apply(row.before), after: apply(row.after) };
            })
          : rows,
      );
    } else {
      setNotice(result.error);
      if (selectedChallenge) void loadBoard(selectedChallenge.id);
    }
  };

  const renderPhotoSlot = (member: ChallengeBoardMember, photo: ChallengePhoto | undefined, kind: ChallengePhotoKind) => {
    const url = photo ? photoUrls[photo.storagePath] : undefined;
    return (
      <div className="overflow-hidden rounded-xl border border-stone-800 bg-stone-950/60">
        <p className="px-2 pt-1.5 text-center text-[11px] font-extrabold text-stone-400">{KIND_LABELS[kind]}</p>
        {photo ? (
          <>
            {url ? (
              <img src={url} alt={`תמונת ${KIND_LABELS[kind]} של ${member.displayName}`} className="aspect-[3/4] w-full object-cover" />
            ) : (
              <div className="grid aspect-[3/4] w-full place-items-center text-xs text-stone-500">טוען תמונה…</div>
            )}
            <div className="flex items-center gap-1 p-1.5">
              <button
                type="button"
                onClick={() => void handleFire(photo)}
                aria-label={`${photo.firedByMe ? 'ביטול 🔥' : 'תנו 🔥'} לתמונת ${KIND_LABELS[kind]} של ${member.displayName}`}
                className={`flex flex-1 items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-extrabold transition-colors ${
                  photo.firedByMe
                    ? 'border-orange-400/60 bg-orange-500/20 text-orange-300'
                    : 'border-stone-700 text-stone-300 hover:border-orange-400/50 hover:text-orange-300'
                }`}
              >
                <Flame className={`h-4 w-4 ${photo.firedByMe ? 'fill-orange-400 text-orange-400' : ''}`} />
                <span className="num">{photo.fireCount}</span>
              </button>
              {member.isMe && (
                <button
                  type="button"
                  onClick={() => void handleDeletePhoto(photo)}
                  aria-label={`הסרת תמונת ${KIND_LABELS[kind]} שלי`}
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-stone-500 transition-colors hover:bg-stone-800 hover:text-red-300"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          </>
        ) : (
          <div className="grid aspect-[3/4] w-full place-items-center p-2 text-center text-xs leading-relaxed text-stone-500">
            אין תמונה עדיין
          </div>
        )}
      </div>
    );
  };

  return (
    <Section
      title="אתגר גוף"
      icon={Flame}
      subtitle="אתגר לפני/אחרי עם חברים: מעלים תמונת ״לפני״, מתאמנים, מעלים תמונת ״אחרי״ — ונותנים 🔥 אחד לשני. מוצגות רק תמונות שפורסמו במפורש לאתגר, ורק לחברי האתגר. לעולם לא משתפים משקל, תוצאות סריקה, אוכל או אימייל."
    >
      {!checked ? (
        <p className="text-sm text-stone-400">בודק חיבור…</p>
      ) : !user ? (
        <div className="rounded-2xl border border-stone-800 bg-stone-950/60 p-4">
          <p className="text-sm font-extrabold text-white">אתגרים דורשים חשבון</p>
          <p className="mt-1 text-sm leading-relaxed text-stone-400">
            כדי ליצור אתגר או להצטרף לאחד צריך להתחבר לחשבון — ההתחברות נמצאת בפרופיל, תחת ״חשבון וסנכרון״. בלי
            חשבון, הקבוצות החיות ולוח החברים המקומי ממשיכים לעבוד כרגיל.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Display name (shared with live groups) */}
          <div>
            <label className="mb-1.5 block text-sm font-bold text-stone-300" htmlFor="challenge-display-name">
              השם שחברים יראו בלוח
            </label>
            <input
              id="challenge-display-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder={defaultDisplayName(user.email)}
              aria-label="שם תצוגה באתגרים"
              className="field w-full py-2.5"
            />
          </div>

          {/* Create a challenge */}
          <div className="rounded-2xl border border-stone-800 bg-stone-950/60 p-4">
            <p className="text-sm font-extrabold text-white">יצירת אתגר חדש</p>
            <div className="mt-3 flex gap-2">
              <input
                type="text"
                value={challengeName}
                onChange={(e) => setChallengeName(e.target.value)}
                placeholder="שם האתגר, למשל: חיטוב עד הקיץ"
                aria-label="שם האתגר"
                className="field min-w-0 flex-1 py-2.5"
              />
              <button type="button" onClick={handleCreate} disabled={busy} className={`shrink-0 ${BTN_PRIMARY_SM}`}>
                <Plus className="h-4 w-4" /> יצירה
              </button>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <label htmlFor="challenge-ends-at" className="shrink-0 text-xs font-bold text-stone-400">
                תאריך סיום (אופציונלי)
              </label>
              <input
                id="challenge-ends-at"
                type="date"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
                aria-label="תאריך סיום האתגר"
                className="field min-w-0 flex-1 py-2"
              />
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
                  onClick={() => void handleShareCode(createdCode, createdChallengeName)}
                  aria-label={`שיתוף קוד ההזמנה של ${createdChallengeName}`}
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
            <p className="mt-0.5 text-xs text-stone-400">הדביקו קוד שקיבלתם מחבר לאתגר שלו.</p>
            <div className="mt-3 flex gap-2">
              <input
                type="text"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder="FORGE-AB12CD"
                dir="ltr"
                aria-label="קוד הזמנה לאתגר"
                className="field min-w-0 flex-1 py-2.5 text-left font-mono text-xs"
              />
              <button type="button" onClick={handleJoin} disabled={busy} className={`shrink-0 ${BTN_SECONDARY_SM}`}>
                <UserPlus className="h-4 w-4" /> הצטרפות
              </button>
            </div>
          </div>

          {/* My challenges */}
          {challenges.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-extrabold text-white">האתגרים שלי</p>
              {challenges.map((c) => (
                <div
                  key={c.id}
                  className={`rounded-2xl border p-3 ${selectedId === c.id ? 'border-emerald-400/40 bg-emerald-400/5' : 'border-stone-800 bg-stone-950/60'}`}
                >
                  <div className="flex items-center gap-3">
                    <button type="button" onClick={() => setSelectedId(c.id)} className="min-w-0 flex-1 text-start">
                      <p className="truncate font-extrabold text-white">
                        {c.name}
                        {c.isCreator && (
                          <span className="ms-2 shrink-0 rounded-full bg-amber-400/15 px-2 py-0.5 text-[11px] font-extrabold text-amber-300">
                            יוצר/ת
                          </span>
                        )}
                      </p>
                      <p className="mt-0.5 text-xs text-stone-400">
                        <span className="num font-bold text-stone-200">{c.memberCount}</span> משתתפים · קוד{' '}
                        <span className="font-mono" dir="ltr">
                          {c.inviteCode}
                        </span>
                        {c.endsAt ? ` · מסתיים ${formatDate(c.endsAt)}` : ''}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleShareCode(c.inviteCode, c.name)}
                      aria-label={`שיתוף קוד ההזמנה של ${c.name}`}
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-stone-700 text-stone-300 transition-colors hover:border-emerald-400/50 hover:text-emerald-300"
                    >
                      <Share2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Selected challenge board */}
          {selectedChallenge && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <p className="min-w-0 flex-1 truncate text-sm font-extrabold text-white">לוח האתגר: {selectedChallenge.name}</p>
                <button
                  type="button"
                  onClick={() => void loadBoard(selectedChallenge.id)}
                  disabled={boardLoading}
                  aria-label="רענון לוח האתגר"
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-stone-700 text-stone-300 transition-colors hover:border-stone-500 disabled:opacity-50"
                >
                  <RefreshCw className={`h-4 w-4 ${boardLoading ? 'animate-spin' : ''}`} />
                </button>
              </div>

              {/* My upload */}
              <div className="rounded-2xl border border-stone-800 bg-stone-950/60 p-4">
                <p className="text-sm font-extrabold text-white">העלאת תמונה</p>
                <div className="mt-3 flex gap-2" role="group" aria-label="סוג התמונה">
                  {(['before', 'after'] as ChallengePhotoKind[]).map((kind) => (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => setUploadKind(kind)}
                      aria-pressed={uploadKind === kind}
                      className={`flex-1 rounded-full px-3 py-2 text-sm font-extrabold transition-colors ${
                        uploadKind === kind
                          ? 'bg-emerald-400 text-stone-950'
                          : 'border border-stone-700 text-stone-300 hover:border-stone-500'
                      }`}
                    >
                      {KIND_LABELS[kind]}
                      {kind === 'before' && myRow?.before ? ' ✓' : ''}
                      {kind === 'after' && myRow?.after ? ' ✓' : ''}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-xs text-stone-400">
                  {uploadKind === 'before'
                    ? 'תמונת ״לפני״ — צלמו או בחרו מהגלריה. העלאה חדשה מחליפה את הקודמת.'
                    : 'תמונת ״אחרי״ — צלמו או בחרו מהגלריה. העלאה חדשה מחליפה את הקודמת.'}
                </p>
                <div className="mt-3 flex gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    aria-label="בחירת תמונה מהמצלמה או מהגלריה"
                    onChange={(e) => void handleFilePicked(e.target.files?.[0])}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                    className={`flex-1 ${BTN_PRIMARY_SM}`}
                  >
                    <Camera className="h-4 w-4" /> {uploading ? 'מעלה…' : 'צילום / גלריה'}
                  </button>
                  {legacyItems.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowLegacyPicker((v) => !v)}
                      disabled={uploading}
                      className={`flex-1 ${BTN_SECONDARY_SM}`}
                    >
                      <ImagePlus className="h-4 w-4" /> בחירה מצ׳ק-אינים
                    </button>
                  )}
                </div>
                {showLegacyPicker && legacyItems.length > 0 && (
                  <div className="mt-3">
                    <p className="text-xs font-bold text-stone-400">
                      תמונות מהצ׳ק-אינים שלכם במכשיר — לחיצה מעלה את התמונה כ״{KIND_LABELS[uploadKind]}״:
                    </p>
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      {legacyItems.map((item) => (
                        <button
                          key={`${item.entryId}-${item.pose}`}
                          type="button"
                          onClick={() => void handleLegacyPick(item)}
                          disabled={uploading}
                          className="overflow-hidden rounded-xl border border-stone-800 transition-colors hover:border-emerald-400/50 disabled:opacity-50"
                        >
                          <img src={item.dataUrl} alt={`צ׳ק-אין ${formatDate(item.date)} — ${POSE_LABELS[item.pose]}`} className="aspect-square w-full object-cover" />
                          <p className="bg-stone-950 px-1 py-1 text-center text-[11px] font-bold text-stone-300">
                            {formatDate(item.date)} · {POSE_LABELS[item.pose]}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Board grid */}
              {boardLoading && !board ? (
                <p className="text-sm text-stone-400">טוען את לוח האתגר…</p>
              ) : board && board.length > 0 ? (
                <div className="grid grid-cols-2 gap-2">
                  {board.map((row) => (
                    <div
                      key={row.userId}
                      className={`rounded-2xl border p-3 ${
                        row.isMe ? 'border-emerald-400/40 bg-emerald-400/5' : 'border-stone-800 bg-stone-950/60'
                      }`}
                    >
                      <div className="mb-2 flex items-start gap-2">
                        <span
                          className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-extrabold ${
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
                          <p className="flex flex-wrap items-center gap-1 truncate text-sm font-extrabold text-white">
                            {row.rank === 1 && <Crown className="h-4 w-4 shrink-0 text-amber-400" />}
                            <span className="truncate">{row.displayName}</span>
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
                          <p className="mt-0.5 flex items-center gap-1 text-xs text-stone-400">
                            <Flame className="h-3.5 w-3.5 text-orange-400" />
                            <span className="num font-bold text-stone-200">{row.totalFires}</span> בסך הכול
                          </p>
                        </div>
                        {selectedChallenge.isCreator && !row.isMe && (
                          <button
                            type="button"
                            onClick={() => void handleRemove(row.userId, row.displayName)}
                            aria-label={`הסרת ${row.displayName} מהאתגר`}
                            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-stone-600 transition-colors hover:bg-stone-800 hover:text-red-300"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {renderPhotoSlot(row, row.before, 'before')}
                        {renderPhotoSlot(row, row.after, 'after')}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-stone-400">אין משתתפים בלוח עדיין — שתפו את הקוד כדי להזמין חברים.</p>
              )}
              <button
                type="button"
                onClick={handleLeave}
                disabled={busy}
                className="mt-1 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-red-300 transition-colors hover:bg-red-500/10 disabled:opacity-50"
              >
                <LogOut className="h-4 w-4" /> עזיבת האתגר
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
