import { ERR_NOT_CONFIGURED, ERR_NOT_SIGNED_IN, ERR_OFFLINE, getSupabaseClient, getSession } from '@/lib/authSync';
import { normalizeInviteCode } from '@/lib/groups';
import type { SupabaseClient, User } from '@supabase/supabase-js';

/**
 * Physique challenges ("אתגר גוף") — client calls for the tables/RPCs in
 * supabase/migrations/20261227_physique_challenges.sql.
 *
 * Every function is best-effort and non-blocking: it returns a Hebrew
 * error string instead of throwing, and the app keeps working fully
 * (groups and the local friends board included) when the migration has
 * not been applied yet, the device is offline, or nobody is signed in.
 *
 * Privacy: the only per-user data ever written here is the photo the
 * member explicitly posted to a challenge (before/after), their display
 * name and their 🔥 reactions. It NEVER shares weight, scan results,
 * measurements, food logs or email — the server tables have no columns
 * for any of that. Photos live in a PRIVATE storage bucket and are shown
 * only through short-lived signed URLs, only to members of the same
 * challenge (RLS enforces the same rule server-side).
 *
 * Contract types and pure helpers (ChallengeInfo, ChallengePhoto,
 * rankChallengeBoard, buildChallengePhotoPath, validateImageFile, …)
 * live in src/lib/challenges.ts and are imported + re-exported below.
 */

// ------------------------------------------- contract (from challenges.ts)
//
// The contract types and pure helpers live in src/lib/challenges.ts (the
// sibling task's file, now landed) and are imported + re-exported here so
// the board and tests can keep importing everything from this module.
// `ChallengePhotoKind` is derived from ChallengePhoto['kind'] because
// challenges.ts spells the union inline.

export {
  buildChallengePhotoPath,
  isSharedChallengeField,
  isValidChallengeEndDate,
  isValidChallengeName,
  MAX_CHALLENGE_PHOTO_BYTES,
  NEVER_SHARED_FIELDS,
  pairPhotos,
  rankChallengeBoard,
  SHARED_CHALLENGE_FIELDS,
  validateImageFile,
  type ChallengeBoardMember,
  type ChallengeBoardRow,
  type ChallengeInfo,
  type ChallengePhoto,
  type PairedChallengePhotos,
  type SharedChallengeField,
} from '@/lib/challenges';
import {
  buildChallengePhotoPath,
  pairPhotos,
  validateImageFile,
  type ChallengeBoardMember,
  type ChallengeInfo,
  type ChallengePhoto,
} from '@/lib/challenges';

export type ChallengePhotoKind = ChallengePhoto['kind'];

/** Long edge of a downscaled challenge photo, in pixels. */
export const CHALLENGE_PHOTO_MAX_EDGE = 1024;

// ------------------------------------------------------------ result type

export type ChallengeResult<T> = { ok: true; value: T } | { ok: false; error: string };

const ERR_NOT_CONFIGURED_CHALLENGES = 'האתגרים עדיין לא הוגדרו בשרת. יש להחיל את קובץ ההגירה ב-Supabase.';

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
  if (/CHALLENGE_NOT_FOUND/i.test(message)) return 'הקוד לא נמצא — בדקו שהועתק במלואו, כולל FORGE-.';
  if (/ALREADY_MEMBER/i.test(message)) return 'אתם כבר חברים באתגר הזה.';
  if (/NOT_SIGNED_IN/i.test(message)) return ERR_NOT_SIGNED_IN;
  if (/EMPTY_NAME/i.test(message)) return 'יש למלא שם.';
  if (/network|fetch|failed to fetch|load failed|timeout/i.test(message)) return ERR_OFFLINE;
  if (/relation .* does not exist|does not exist|PGRST|function .* does not exist|bucket .* not found|Bucket not found/i.test(message))
    return ERR_NOT_CONFIGURED_CHALLENGES;
  if (message) return message;
  return 'משהו השתבש. נסו שוב מאוחר יותר.';
}

async function requireUser(): Promise<User | string> {
  const c = getSupabaseClient();
  if (!c) return ERR_NOT_CONFIGURED;
  const user = await getSession();
  return user ?? ERR_NOT_SIGNED_IN;
}

const CHALLENGE_BUCKET = 'physique-challenges';

/** Create a challenge (the caller becomes its creator) and get its invite code. */
export async function createChallenge(
  name: string,
  endsAt: string | null,
  displayName: string,
): Promise<ChallengeResult<{ id: string; inviteCode: string }>> {
  try {
    const userOrError = await requireUser();
    if (typeof userOrError === 'string') return { ok: false, error: userOrError };
    const c = getSupabaseClient();
    if (!c) return { ok: false, error: ERR_NOT_CONFIGURED };
    const { data, error } = await c.rpc('create_forge_challenge', {
      p_name: name.trim(),
      p_display_name: displayName.trim(),
      p_ends_at: endsAt || null,
    });
    if (error) return { ok: false, error: toHebrewError(error) };
    const row = (Array.isArray(data) ? data[0] : data) as { challenge_id: string; invite_code: string } | undefined;
    if (!row?.challenge_id || !row?.invite_code) return { ok: false, error: 'משהו השתבש. נסו שוב מאוחר יותר.' };
    return { ok: true, value: { id: row.challenge_id, inviteCode: row.invite_code } };
  } catch (err) {
    return { ok: false, error: toHebrewError(err) };
  }
}

/** Join a challenge by its invite code. The code is validated locally first. */
export async function joinChallengeByCode(
  code: string,
  displayName: string,
): Promise<ChallengeResult<{ id: string; name: string }>> {
  const normalized = normalizeInviteCode(code);
  if (!normalized) return { ok: false, error: 'הקוד לא תקין — קוד הזמנה נראה כך: FORGE-AB12CD.' };
  try {
    const userOrError = await requireUser();
    if (typeof userOrError === 'string') return { ok: false, error: userOrError };
    const c = getSupabaseClient();
    if (!c) return { ok: false, error: ERR_NOT_CONFIGURED };
    const { data, error } = await c.rpc('join_forge_challenge', { p_code: normalized, p_display_name: displayName.trim() });
    if (error) return { ok: false, error: toHebrewError(error) };
    const row = (Array.isArray(data) ? data[0] : data) as { challenge_id: string; challenge_name: string } | undefined;
    if (!row?.challenge_id) return { ok: false, error: 'משהו השתבש. נסו שוב מאוחר יותר.' };
    return { ok: true, value: { id: row.challenge_id, name: row.challenge_name } };
  } catch (err) {
    return { ok: false, error: toHebrewError(err) };
  }
}

type ChallengeMemberRow = {
  challenge_id: string;
  user_id: string;
  display_name: string;
  is_creator: boolean;
  physique_challenges: {
    id: string;
    name: string;
    invite_code: string;
    created_by: string;
    ends_at: string | null;
    created_at: string;
  } | null;
};

/** Challenges the signed-in user belongs to (with invite code and member count). */
export async function listMyChallenges(): Promise<ChallengeResult<ChallengeInfo[]>> {
  try {
    const userOrError = await requireUser();
    if (typeof userOrError === 'string') return { ok: false, error: userOrError };
    const c = getSupabaseClient() as SupabaseClient;
    const { data, error } = await c
      .from('challenge_members')
      .select('challenge_id, user_id, display_name, is_creator, physique_challenges (id, name, invite_code, created_by, ends_at, created_at)')
      .eq('user_id', userOrError.id);
    if (error) return { ok: false, error: toHebrewError(error) };
    const rows = (data ?? []) as unknown as ChallengeMemberRow[];
    const challengeIds = rows.filter((r) => r.physique_challenges).map((r) => r.challenge_id);
    const counts = new Map<string, number>();
    if (challengeIds.length > 0) {
      const { data: allMembers, error: countError } = await c
        .from('challenge_members')
        .select('challenge_id')
        .in('challenge_id', challengeIds);
      if (countError) return { ok: false, error: toHebrewError(countError) };
      for (const m of (allMembers ?? []) as { challenge_id: string }[])
        counts.set(m.challenge_id, (counts.get(m.challenge_id) ?? 0) + 1);
    }
    const challenges: ChallengeInfo[] = rows
      .filter((r) => r.physique_challenges)
      .map((r) => ({
        id: r.physique_challenges!.id,
        name: r.physique_challenges!.name,
        inviteCode: r.physique_challenges!.invite_code,
        endsAt: r.physique_challenges!.ends_at,
        createdBy: r.physique_challenges!.created_by,
        createdAt: r.physique_challenges!.created_at,
        isCreator: r.is_creator,
        memberCount: counts.get(r.challenge_id) ?? 1,
        myDisplayName: r.display_name?.trim() || '',
      }));
    return { ok: true, value: challenges };
  } catch (err) {
    return { ok: false, error: toHebrewError(err) };
  }
}

type PhotoRow = {
  id: string;
  challenge_id: string;
  user_id: string;
  storage_path: string;
  kind: string;
  posted_at: string;
};

type ReactionRow = { photo_id: string; user_id: string };

/**
 * The board of one challenge: every member with their before/after
 * photos, each photo's 🔥 count and whether the signed-in user fired it.
 * Photos and reactions are readable only by members of the challenge —
 * RLS enforces the same rule server-side.
 */
export async function listChallengeBoard(challengeId: string): Promise<ChallengeResult<ChallengeBoardMember[]>> {
  try {
    const userOrError = await requireUser();
    if (typeof userOrError === 'string') return { ok: false, error: userOrError };
    const c = getSupabaseClient() as SupabaseClient;
    const { data: members, error: membersError } = await c
      .from('challenge_members')
      .select('user_id, display_name, is_creator')
      .eq('challenge_id', challengeId);
    if (membersError) return { ok: false, error: toHebrewError(membersError) };
    const memberRows = (members ?? []) as { user_id: string; display_name: string; is_creator: boolean }[];
    if (memberRows.length === 0) return { ok: true, value: [] };
    const { data: photos, error: photosError } = await c
      .from('challenge_photos')
      .select('id, challenge_id, user_id, storage_path, kind, posted_at')
      .eq('challenge_id', challengeId);
    if (photosError) return { ok: false, error: toHebrewError(photosError) };
    const photoRows = (photos ?? []) as PhotoRow[];
    const fireCounts = new Map<string, number>();
    const firedByMe = new Set<string>();
    if (photoRows.length > 0) {
      const photoIds = photoRows.map((p) => p.id);
      const { data: reactions, error: reactionsError } = await c
        .from('challenge_reactions')
        .select('photo_id, user_id')
        .in('photo_id', photoIds);
      if (reactionsError) return { ok: false, error: toHebrewError(reactionsError) };
      for (const r of (reactions ?? []) as ReactionRow[]) {
        fireCounts.set(r.photo_id, (fireCounts.get(r.photo_id) ?? 0) + 1);
        if (r.user_id === userOrError.id) firedByMe.add(r.photo_id);
      }
    }
    const allPhotos: ChallengePhoto[] = photoRows.map((p) => ({
      id: p.id,
      userId: p.user_id,
      storagePath: p.storage_path,
      kind: p.kind === 'after' ? 'after' : 'before',
      postedAt: p.posted_at,
      fireCount: fireCounts.get(p.id) ?? 0,
      firedByMe: firedByMe.has(p.id),
    }));
    const photosByUser = new Map<string, { before?: ChallengePhoto; after?: ChallengePhoto }>();
    for (const pair of pairPhotos(allPhotos)) photosByUser.set(pair.userId, pair);
    const board: ChallengeBoardMember[] = memberRows.map((m) => {
      const pair = photosByUser.get(m.user_id) ?? {};
      return {
        userId: m.user_id,
        displayName: m.display_name?.trim() || 'חבר/ה',
        isMe: m.user_id === userOrError.id,
        isCreator: m.is_creator,
        before: pair.before,
        after: pair.after,
      };
    });
    return { ok: true, value: board };
  } catch (err) {
    return { ok: false, error: toHebrewError(err) };
  }
}

/** Leave a challenge (deletes the caller's own membership row). */
export async function leaveChallenge(challengeId: string): Promise<ChallengeResult<true>> {
  try {
    const userOrError = await requireUser();
    if (typeof userOrError === 'string') return { ok: false, error: userOrError };
    const c = getSupabaseClient() as SupabaseClient;
    const { error } = await c
      .from('challenge_members')
      .delete()
      .eq('challenge_id', challengeId)
      .eq('user_id', userOrError.id);
    if (error) return { ok: false, error: toHebrewError(error) };
    return { ok: true, value: true };
  } catch (err) {
    return { ok: false, error: toHebrewError(err) };
  }
}

/** Remove a member from a challenge (creator only — enforced by RLS). */
export async function removeChallengeMember(challengeId: string, memberUserId: string): Promise<ChallengeResult<true>> {
  try {
    const userOrError = await requireUser();
    if (typeof userOrError === 'string') return { ok: false, error: userOrError };
    if (memberUserId === userOrError.id) return { ok: false, error: 'כדי לצאת מהאתגר השתמשו ב״עזיבת האתגר״.' };
    const c = getSupabaseClient() as SupabaseClient;
    const { error } = await c
      .from('challenge_members')
      .delete()
      .eq('challenge_id', challengeId)
      .eq('user_id', memberUserId);
    if (error) return { ok: false, error: toHebrewError(error) };
    return { ok: true, value: true };
  } catch (err) {
    return { ok: false, error: toHebrewError(err) };
  }
}

// ------------------------------------------------------------ photo upload

/** Downscale a photo client-side (max 1024px on the long edge, JPEG 0.8). Small JPEGs are kept as-is. */
async function preparePhotoFile(file: File): Promise<File> {
  if (file.type === 'image/jpeg' && file.size <= 1_000_000) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const longEdge = Math.max(bitmap.width, bitmap.height);
    if (longEdge <= CHALLENGE_PHOTO_MAX_EDGE) {
      bitmap.close();
      return file;
    }
    const scale = CHALLENGE_PHOTO_MAX_EDGE / longEdge;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      bitmap.close();
      return file;
    }
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.8));
    if (!blob) return file;
    return new File([blob], file.name.replace(/\.[^.]*$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch {
    // Downscaling is a best-effort optimisation — the original still uploads.
    return file;
  }
}

/**
 * Upload a before/after photo for the signed-in user. Posting a photo of
 * the same kind replaces the previous one: the old row is deleted first
 * (the table has no UPDATE policy, so an upsert would be rejected by
 * RLS) and the old storage object is removed best-effort.
 */
export async function uploadChallengePhoto(
  challengeId: string,
  kind: ChallengePhotoKind,
  file: File,
): Promise<ChallengeResult<ChallengePhoto>> {
  try {
    const validation = validateImageFile(file);
    if (!validation.ok) return { ok: false, error: validation.error };
    const userOrError = await requireUser();
    if (typeof userOrError === 'string') return { ok: false, error: userOrError };
    const c = getSupabaseClient() as SupabaseClient;
    const prepared = await preparePhotoFile(file);
    const path = buildChallengePhotoPath(challengeId, userOrError.id, kind);
    const { data: existing, error: existingError } = await c
      .from('challenge_photos')
      .select('id, storage_path')
      .eq('challenge_id', challengeId)
      .eq('user_id', userOrError.id)
      .eq('kind', kind)
      .maybeSingle();
    if (existingError) return { ok: false, error: toHebrewError(existingError) };
    const { error: uploadError } = await c.storage.from(CHALLENGE_BUCKET).upload(path, prepared, {
      contentType: 'image/jpeg',
      upsert: false,
    });
    if (uploadError) return { ok: false, error: toHebrewError(uploadError) };
    if (existing) {
      // Replace: delete the old row, then insert the new one.
      const { error: deleteError } = await c.from('challenge_photos').delete().eq('id', existing.id);
      if (deleteError) {
        // The new object is already uploaded; remove it again so nothing dangles.
        await c.storage.from(CHALLENGE_BUCKET).remove([path]);
        return { ok: false, error: toHebrewError(deleteError) };
      }
      if (existing.storage_path && existing.storage_path !== path) {
        await c.storage.from(CHALLENGE_BUCKET).remove([existing.storage_path]);
      }
    }
    const { data: inserted, error: insertError } = await c
      .from('challenge_photos')
      .insert({
        challenge_id: challengeId,
        user_id: userOrError.id,
        storage_path: path,
        kind,
        posted_at: new Date().toISOString(),
      })
      .select('id, challenge_id, user_id, storage_path, kind, posted_at')
      .single();
    if (insertError || !inserted) {
      await c.storage.from(CHALLENGE_BUCKET).remove([path]);
      return { ok: false, error: toHebrewError(insertError ?? new Error('insert failed')) };
    }
    const row = inserted as PhotoRow;
    return {
      ok: true,
      value: {
        id: row.id,
        userId: row.user_id,
        storagePath: row.storage_path,
        kind: row.kind === 'after' ? 'after' : 'before',
        postedAt: row.posted_at,
        fireCount: 0,
        firedByMe: false,
      },
    };
  } catch (err) {
    return { ok: false, error: toHebrewError(err) };
  }
}

function dataUrlToFile(dataUrl: string, fileName: string): File | null {
  const match = /^data:([^;,]+)?(;base64)?,(.*)$/.exec(dataUrl);
  if (!match) return null;
  const mime = match[1] || 'image/jpeg';
  const base64 = match[2] === ';base64';
  try {
    let bytes: Uint8Array;
    if (base64) {
      const binary = atob(match[3]);
      bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    } else {
      bytes = new TextEncoder().encode(decodeURIComponent(match[3]));
    }
    return new File([bytes], fileName, { type: mime });
  } catch {
    return null;
  }
}

/** Post one of the user's own Legacy (check-in) photos as a challenge photo. */
export async function uploadLegacyPhoto(
  challengeId: string,
  kind: ChallengePhotoKind,
  dataUrl: string,
  fileName: string,
): Promise<ChallengeResult<ChallengePhoto>> {
  const file = dataUrlToFile(dataUrl, fileName);
  if (!file) return { ok: false, error: 'לא הצלחנו לקרוא את התמונה מהצ׳ק-אין. נסו להעלות אותה מהגלריה.' };
  return uploadChallengePhoto(challengeId, kind, file);
}

/** Delete the caller's own photo (RLS enforces ownership) and remove its storage object best-effort. */
export async function deleteMyPhoto(photoId: string): Promise<ChallengeResult<true>> {
  try {
    const userOrError = await requireUser();
    if (typeof userOrError === 'string') return { ok: false, error: userOrError };
    const c = getSupabaseClient() as SupabaseClient;
    const { data: row, error: readError } = await c
      .from('challenge_photos')
      .select('storage_path')
      .eq('id', photoId)
      .eq('user_id', userOrError.id)
      .maybeSingle();
    if (readError) return { ok: false, error: toHebrewError(readError) };
    if (!row) return { ok: false, error: 'התמונה לא נמצאה.' };
    const { error } = await c.from('challenge_photos').delete().eq('id', photoId).eq('user_id', userOrError.id);
    if (error) return { ok: false, error: toHebrewError(error) };
    await c.storage.from(CHALLENGE_BUCKET).remove([(row as { storage_path: string }).storage_path]);
    dropCachedPhotoUrl((row as { storage_path: string }).storage_path);
    return { ok: true, value: true };
  } catch (err) {
    return { ok: false, error: toHebrewError(err) };
  }
}

/** Toggle the caller's 🔥 on a photo. Returns the new state and the updated count. */
export async function toggleFire(photoId: string): Promise<ChallengeResult<{ fired: boolean; fireCount: number }>> {
  try {
    const userOrError = await requireUser();
    if (typeof userOrError === 'string') return { ok: false, error: userOrError };
    const c = getSupabaseClient() as SupabaseClient;
    const { data: existing, error: readError } = await c
      .from('challenge_reactions')
      .select('id')
      .eq('photo_id', photoId)
      .eq('user_id', userOrError.id)
      .maybeSingle();
    if (readError) return { ok: false, error: toHebrewError(readError) };
    if (existing) {
      const { error } = await c.from('challenge_reactions').delete().eq('id', (existing as { id: string }).id);
      if (error) return { ok: false, error: toHebrewError(error) };
    } else {
      const { error } = await c.from('challenge_reactions').insert({ photo_id: photoId, user_id: userOrError.id });
      if (error) return { ok: false, error: toHebrewError(error) };
    }
    const { count, error: countError } = await c
      .from('challenge_reactions')
      .select('id', { count: 'exact', head: true })
      .eq('photo_id', photoId);
    if (countError) return { ok: false, error: toHebrewError(countError) };
    return { ok: true, value: { fired: !existing, fireCount: count ?? 0 } };
  } catch (err) {
    return { ok: false, error: toHebrewError(err) };
  }
}

// ------------------------------------------------------------ signed URLs

type CachedUrl = { url: string; expiresAt: number };
const photoUrlCache = new Map<string, CachedUrl>();

function dropCachedPhotoUrl(path: string): void {
  photoUrlCache.delete(path);
}

/**
 * Signed URL for a challenge photo (bucket is private). Cached in memory
 * keyed by path, so the board does not re-request on every render; the
 * cached URL is dropped a few minutes before its 1h expiry.
 */
export async function getPhotoUrl(storagePath: string): Promise<string | null> {
  const cached = photoUrlCache.get(storagePath);
  if (cached && cached.expiresAt > Date.now()) return cached.url;
  try {
    const userOrError = await requireUser();
    if (typeof userOrError === 'string') return null;
    const c = getSupabaseClient() as SupabaseClient;
    const { data, error } = await c.storage.from(CHALLENGE_BUCKET).createSignedUrl(storagePath, 3600);
    if (error || !data?.signedUrl) return null;
    photoUrlCache.set(storagePath, { url: data.signedUrl, expiresAt: Date.now() + 55 * 60 * 1000 });
    return data.signedUrl;
  } catch {
    return null;
  }
}
