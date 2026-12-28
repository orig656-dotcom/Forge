import { ERR_NOT_CONFIGURED, ERR_NOT_SIGNED_IN, ERR_OFFLINE, getSupabaseClient, getSession } from '@/lib/authSync';
import { normalizeInviteCode, type GroupBoardMember, type GroupInfo, type GroupProgress } from '@/lib/groups';
import type { SupabaseClient, User } from '@supabase/supabase-js';

/**
 * Live groups — client calls for the tables/RPCs in
 * supabase/migrations/20261227_groups.sql.
 *
 * Every function is best-effort and non-blocking: it returns a Hebrew
 * error string instead of throwing, and the app keeps working fully
 * (local friends board included) when the migration has not been applied
 * yet, the device is offline, or nobody is signed in.
 *
 * Privacy: the only per-user data ever written here is the shared
 * progress summary (see GroupProgress in groups.ts) — XP, level, streak,
 * active days this week, last workout date and the chosen display name.
 * No photos, scan results, weight or measurements are ever sent.
 */

export type GroupResult<T> = { ok: true; value: T } | { ok: false; error: string };

/** Map a server/client error to a Hebrew message. Exported for tests. */
export function toHebrewError(err: unknown): string {
  if (!navigator.onLine) return ERR_OFFLINE;
  // A PostgrestError is a plain object, not an Error instance — read a
  // string .message off the object too, or every server error falls
  // through to the generic message below.
  const message =
    err instanceof Error
      ? err.message
      : typeof err === 'string'
        ? err
        : typeof (err as { message?: unknown } | null | undefined)?.message === 'string'
          ? (err as { message: string }).message
          : '';
  if (/GROUP_NOT_FOUND/i.test(message)) return 'הקוד לא נמצא — בדקו שהועתק במלואו, כולל FORGE-.';
  if (/ALREADY_MEMBER/i.test(message)) return 'אתם כבר חברים בקבוצה הזו.';
  if (/NOT_SIGNED_IN/i.test(message)) return ERR_NOT_SIGNED_IN;
  if (/EMPTY_NAME/i.test(message)) return 'יש למלא שם.';
  if (/network|fetch|failed to fetch|load failed|timeout/i.test(message)) return ERR_OFFLINE;
  if (/relation .* does not exist|does not exist|PGRST|function .* does not exist/i.test(message))
    return 'הקבוצות עדיין לא הוגדרו בשרת. יש להחיל את קובץ ההגירה ב-Supabase.';
  if (message) return message;
  return 'משהו השתבש. נסו שוב מאוחר יותר.';
}

async function requireUser(): Promise<User | string> {
  const c = getSupabaseClient();
  if (!c) return ERR_NOT_CONFIGURED;
  const user = await getSession();
  return user ?? ERR_NOT_SIGNED_IN;
}

/** Create a group (the caller becomes its creator) and get its invite code. */
export async function createGroup(name: string, displayName: string): Promise<GroupResult<{ id: string; inviteCode: string }>> {
  try {
    const userOrError = await requireUser();
    if (typeof userOrError === 'string') return { ok: false, error: userOrError };
    const c = getSupabaseClient();
    if (!c) return { ok: false, error: ERR_NOT_CONFIGURED };
    const { data, error } = await c.rpc('create_forge_group', { p_name: name.trim(), p_display_name: displayName.trim() });
    if (error) return { ok: false, error: toHebrewError(error) };
    const row = (Array.isArray(data) ? data[0] : data) as { group_id: string; invite_code: string } | undefined;
    if (!row?.group_id || !row?.invite_code) return { ok: false, error: 'משהו השתבש. נסו שוב מאוחר יותר.' };
    return { ok: true, value: { id: row.group_id, inviteCode: row.invite_code } };
  } catch (err) {
    return { ok: false, error: toHebrewError(err) };
  }
}

/** Join a group by its invite code. The code is validated locally first. */
export async function joinGroupByCode(code: string, displayName: string): Promise<GroupResult<{ id: string; name: string }>> {
  const normalized = normalizeInviteCode(code);
  if (!normalized) return { ok: false, error: 'הקוד לא תקין — קוד הזמנה נראה כך: FORGE-AB12CD.' };
  try {
    const userOrError = await requireUser();
    if (typeof userOrError === 'string') return { ok: false, error: userOrError };
    const c = getSupabaseClient();
    if (!c) return { ok: false, error: ERR_NOT_CONFIGURED };
    const { data, error } = await c.rpc('join_forge_group', { p_code: normalized, p_display_name: displayName.trim() });
    if (error) return { ok: false, error: toHebrewError(error) };
    const row = (Array.isArray(data) ? data[0] : data) as { group_id: string; group_name: string } | undefined;
    if (!row?.group_id) return { ok: false, error: 'משהו השתבש. נסו שוב מאוחר יותר.' };
    return { ok: true, value: { id: row.group_id, name: row.group_name } };
  } catch (err) {
    return { ok: false, error: toHebrewError(err) };
  }
}

type MemberRow = {
  group_id: string;
  user_id: string;
  display_name: string;
  is_creator: boolean;
  groups: { id: string; name: string; invite_code: string; created_by: string; created_at: string } | null;
};

/** Groups the signed-in user belongs to (with invite code and member count). */
export async function listMyGroups(): Promise<GroupResult<GroupInfo[]>> {
  try {
    const userOrError = await requireUser();
    if (typeof userOrError === 'string') return { ok: false, error: userOrError };
    const c = getSupabaseClient() as SupabaseClient;
    const { data, error } = await c
      .from('group_members')
      .select('group_id, user_id, display_name, is_creator, groups (id, name, invite_code, created_by, created_at)')
      .eq('user_id', userOrError.id);
    if (error) return { ok: false, error: toHebrewError(error) };
    const rows = (data ?? []) as unknown as MemberRow[];
    const groupIds = rows.filter((r) => r.groups).map((r) => r.group_id);
    const counts = new Map<string, number>();
    if (groupIds.length > 0) {
      const { data: allMembers, error: countError } = await c.from('group_members').select('group_id').in('group_id', groupIds);
      if (countError) return { ok: false, error: toHebrewError(countError) };
      for (const m of (allMembers ?? []) as { group_id: string }[]) counts.set(m.group_id, (counts.get(m.group_id) ?? 0) + 1);
    }
    const groups: GroupInfo[] = rows
      .filter((r) => r.groups)
      .map((r) => ({
        id: r.groups!.id,
        name: r.groups!.name,
        inviteCode: r.groups!.invite_code,
        createdBy: r.groups!.created_by,
        createdAt: r.groups!.created_at,
        isCreator: r.is_creator,
        memberCount: counts.get(r.group_id) ?? 1,
        myDisplayName: r.display_name?.trim() || '',
      }));
    return { ok: true, value: groups };
  } catch (err) {
    return { ok: false, error: toHebrewError(err) };
  }
}

type ProgressRow = {
  user_id: string;
  display_name: string;
  xp: number;
  level: number;
  level_name: string;
  streak_days: number;
  active_days_week: number;
  last_workout_date: string | null;
  updated_at: string;
};

export type GroupBoardMemberInput = {
  user_id: string;
  display_name: string;
  is_creator: boolean;
};

/**
 * Build board rows from membership rows + progress rows (pure, tested).
 *
 * The display name a member chose when joining (stored in group_members)
 * is the source of truth — NOT the name on the progress row, which the
 * device sync overwrites from local storage and can carry a previous
 * account's name on a shared device. The progress name is only a fallback
 * for rows created before membership names existed.
 */
export function buildGroupBoardRows(
  memberRows: GroupBoardMemberInput[],
  progressRows: ProgressRow[],
  selfId: string,
): GroupBoardMember[] {
  const byId = new Map<string, ProgressRow>();
  for (const row of progressRows) byId.set(row.user_id, row);
  const creatorIds = new Set(memberRows.filter((m) => m.is_creator).map((m) => m.user_id));
  return memberRows.map((m) => {
    const row = byId.get(m.user_id);
    return {
      userId: m.user_id,
      displayName: m.display_name?.trim() || row?.display_name?.trim() || 'חבר/ה',
      progress: row
        ? {
            xp: row.xp,
            level: row.level,
            levelName: row.level_name,
            streakDays: row.streak_days,
            activeDaysWeek: row.active_days_week,
            lastWorkoutDate: row.last_workout_date,
          }
        : { xp: 0, level: 1, levelName: 'מתחיל', streakDays: 0, activeDaysWeek: 0, lastWorkoutDate: null },
      updatedAt: row?.updated_at ?? '',
      isMe: m.user_id === selfId,
      isCreator: creatorIds.has(m.user_id),
    };
  });
}

/**
 * The board of one group: every member's shared progress. The member ids
 * come from the membership list (which we can read as a member); the
 * progress rows are readable only for people who share the group — RLS
 * enforces the same rule server-side.
 */
export async function listGroupBoard(groupId: string): Promise<GroupResult<GroupBoardMember[]>> {
  try {
    const userOrError = await requireUser();
    if (typeof userOrError === 'string') return { ok: false, error: userOrError };
    const c = getSupabaseClient() as SupabaseClient;
    const { data: members, error: membersError } = await c
      .from('group_members')
      .select('user_id, display_name, is_creator')
      .eq('group_id', groupId);
    if (membersError) return { ok: false, error: toHebrewError(membersError) };
    const memberRows = (members ?? []) as GroupBoardMemberInput[];
    if (memberRows.length === 0) return { ok: true, value: [] };
    const ids = memberRows.map((m) => m.user_id);
    const { data: progress, error: progressError } = await c.from('group_progress').select('*').in('user_id', ids);
    if (progressError) return { ok: false, error: toHebrewError(progressError) };
    return { ok: true, value: buildGroupBoardRows(memberRows, (progress ?? []) as ProgressRow[], userOrError.id) };
  } catch (err) {
    return { ok: false, error: toHebrewError(err) };
  }
}

/** Leave a group (deletes the caller's own membership row). */
export async function leaveGroup(groupId: string): Promise<GroupResult<true>> {
  try {
    const userOrError = await requireUser();
    if (typeof userOrError === 'string') return { ok: false, error: userOrError };
    const c = getSupabaseClient() as SupabaseClient;
    const { error } = await c.from('group_members').delete().eq('group_id', groupId).eq('user_id', userOrError.id);
    if (error) return { ok: false, error: toHebrewError(error) };
    return { ok: true, value: true };
  } catch (err) {
    return { ok: false, error: toHebrewError(err) };
  }
}

/** Remove a member from a group (creator only — enforced by RLS). */
export async function removeGroupMember(groupId: string, memberUserId: string): Promise<GroupResult<true>> {
  try {
    const userOrError = await requireUser();
    if (typeof userOrError === 'string') return { ok: false, error: userOrError };
    if (memberUserId === userOrError.id) return { ok: false, error: 'כדי לצאת מהקבוצה השתמשו ב״עזיבת הקבוצה״.' };
    const c = getSupabaseClient() as SupabaseClient;
    const { error } = await c.from('group_members').delete().eq('group_id', groupId).eq('user_id', memberUserId);
    if (error) return { ok: false, error: toHebrewError(error) };
    return { ok: true, value: true };
  } catch (err) {
    return { ok: false, error: toHebrewError(err) };
  }
}

/** Upsert the signed-in user's own shared progress row (training progress only). */
export async function syncMyGroupProgress(
  displayName: string,
  progress: GroupProgress,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const userOrError = await requireUser();
    if (typeof userOrError === 'string') return { ok: false, error: userOrError };
    const c = getSupabaseClient() as SupabaseClient;
    const { error } = await c.from('group_progress').upsert(
      {
        user_id: userOrError.id,
        display_name: displayName.trim().slice(0, 30) || 'חבר/ה',
        xp: progress.xp,
        level: progress.level,
        level_name: progress.levelName,
        streak_days: progress.streakDays,
        active_days_week: progress.activeDaysWeek,
        last_workout_date: progress.lastWorkoutDate,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' },
    );
    if (error) return { ok: false, error: toHebrewError(error) };
    return { ok: true };
  } catch (err) {
    return { ok: false, error: toHebrewError(err) };
  }
}
