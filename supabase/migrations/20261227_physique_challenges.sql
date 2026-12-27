/*
# אתגר גוף (Physique Challenge) — before/after photo challenges with friends

1. New Tables
- `physique_challenges`
  - `id` (uuid, primary key) - the challenge
  - `name` (text, not null) - Hebrew challenge name chosen by the creator
  - `invite_code` (text, unique, not null) - `FORGE-XXXXXX`, shared to invite friends
  - `created_by` (uuid, references auth.users) - the creator
  - `ends_at` (date, nullable) - optional end date of the challenge
  - `created_at` (timestamptz, not null)
- `challenge_members`
  - `id` (uuid, primary key)
  - `challenge_id` (uuid, references physique_challenges, cascade) - the challenge
  - `user_id` (uuid, references auth.users, cascade) - the member
  - `display_name` (text, not null) - the name shown on the board (chosen by the member)
  - `is_creator` (boolean, not null, default false)
  - `joined_at` (timestamptz, not null)
  - unique (`challenge_id`, `user_id`) - one membership per user per challenge
- `challenge_photos`
  - `id` (uuid, primary key)
  - `challenge_id` (uuid, references physique_challenges, cascade) - the challenge
  - `user_id` (uuid, references auth.users, cascade) - the member who posted the photo
  - `storage_path` (text, not null) - path in the `physique-challenges` bucket:
    `<challenge_id>/<user_id>/<kind>-<random>.jpg`
  - `kind` (text, not null) - 'before' or 'after'
  - `posted_at` (timestamptz, not null)
  - unique (`challenge_id`, `user_id`, `kind`) - one before photo and one
    after photo per member per challenge
- `challenge_reactions`
  - `id` (uuid, primary key)
  - `photo_id` (uuid, references challenge_photos, cascade) - the photo
  - `user_id` (uuid, references auth.users, cascade) - the member who reacted
  - `created_at` (timestamptz, not null)
  - unique (`photo_id`, `user_id`) - one 🔥 per member per photo

2. Privacy (enforced by the schema, not just by the client)
- A challenge board shares ONLY the photos a member explicitly posted to
  that challenge (before/after), their display name and the 🔥 counts on
  those photos. It NEVER shares body photos posted anywhere else, scan
  results, weight, measurements, food logs or email. The
  `challenge_photos` table has no columns for any of that — the only
  photo that ever exists here is the one the member chose to post — and
  RLS only lets members of the same challenge read each other's photos
  and reactions.
- Photos are stored in a PRIVATE bucket (`physique-challenges`): no
  public URLs. Reading an object requires being a member of the
  challenge in the object's path, and uploading requires the object to
  sit in the uploader's own folder (`<challenge_id>/<user_id>/...`).
- RLS: a challenge and its members, photos and reactions are readable
  only by its members. Joining happens ONLY through the
  `join_forge_challenge` RPC below (invite code required) — there is no
  INSERT policy on `challenge_members`, so nobody can add themselves to
  a challenge they were not invited to.
- Leaving: a member can delete their own membership row. Removing: the
  challenge creator can delete any membership row of their challenge.
- A member can insert/delete ONLY their own photo rows, and only in a
  challenge they belong to. A member can react (insert/delete) ONLY
  their own reactions, and only on photos of a challenge they belong to.

3. Functions (SECURITY DEFINER — they check auth.uid() themselves)
- `create_forge_challenge(p_name, p_display_name, p_ends_at)` - creates
  the challenge with a fresh unique invite code and adds the caller as
  creator. Returns the challenge id and invite code. Reuses
  `generate_forge_invite_code()` from the groups migration
  (20261227_groups.sql) — apply that migration first.
- `join_forge_challenge(p_code, p_display_name)` - joins by invite code
  (case-insensitive, dash optional). Raises `CHALLENGE_NOT_FOUND` for a
  wrong code and `ALREADY_MEMBER` when the caller is already in.

4. Important notes
- This migration must be applied SEPARATELY in Supabase — it is NOT
  applied automatically by the app:
  - Option A (dashboard): Supabase Dashboard → SQL Editor → paste this file
    and run it.
  - Option B (CLI): `supabase db push` from the project root (requires the
    Supabase CLI linked to the project).
- It depends on the groups migration (20261227_groups.sql) for
  `generate_forge_invite_code()` — apply that one first.
- Until it is applied, challenge creation/joining fails gracefully with a
  Hebrew error and the app keeps working fully (groups and the local
  friends board included).
- The `ends_at` date is a label for the board (when the challenge ends);
  it does not lock anything server-side — members can still post after it.
- A member's 🔥 count is derived from `challenge_reactions`, never stored
  on the photo row, so a reaction can never be double-counted.
*/

-- ------------------------------------------------- physique challenges

CREATE TABLE IF NOT EXISTS physique_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 40),
  invite_code text NOT NULL UNIQUE,
  created_by uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  ends_at date,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS challenge_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  challenge_id uuid NOT NULL REFERENCES physique_challenges (id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  display_name text NOT NULL CHECK (char_length(btrim(display_name)) BETWEEN 1 AND 30),
  is_creator boolean NOT NULL DEFAULT false,
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (challenge_id, user_id)
);

CREATE INDEX IF NOT EXISTS challenge_members_challenge_id_idx ON challenge_members (challenge_id);
CREATE INDEX IF NOT EXISTS challenge_members_user_id_idx ON challenge_members (user_id);

-- One before photo and one after photo per member per challenge. Only the
-- photo the member explicitly posted to this challenge ever lives here.
CREATE TABLE IF NOT EXISTS challenge_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  challenge_id uuid NOT NULL REFERENCES physique_challenges (id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('before', 'after')),
  posted_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (challenge_id, user_id, kind)
);

CREATE INDEX IF NOT EXISTS challenge_photos_challenge_id_idx ON challenge_photos (challenge_id);

-- One 🔥 per member per photo.
CREATE TABLE IF NOT EXISTS challenge_reactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  photo_id uuid NOT NULL REFERENCES challenge_photos (id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (photo_id, user_id)
);

CREATE INDEX IF NOT EXISTS challenge_reactions_photo_id_idx ON challenge_reactions (photo_id);

-- Private bucket for challenge photos — no public URLs (see storage
-- policies below). Photo path format: <challenge_id>/<user_id>/<kind>-<random>.jpg
INSERT INTO storage.buckets (id, name, public)
VALUES ('physique-challenges', 'physique-challenges', false)
ON CONFLICT (id) DO NOTHING;

-- ---------------------------------------------------------------------- RLS

ALTER TABLE physique_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE challenge_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE challenge_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE challenge_reactions ENABLE ROW LEVEL SECURITY;

-- A member can read the challenges they belong to. Nobody else can — not
-- even to check whether a challenge exists (joining goes through the RPC
-- instead).
CREATE POLICY "Members can read their challenges"
  ON physique_challenges FOR SELECT
  TO authenticated
  USING (
    EXISTS (SELECT 1 FROM challenge_members m WHERE m.challenge_id = physique_challenges.id AND m.user_id = auth.uid())
  );

-- The creator can delete their own challenge (members, photos and
-- reactions cascade away with it).
CREATE POLICY "Creators can delete their challenge"
  ON physique_challenges FOR DELETE
  TO authenticated
  USING (auth.uid() = created_by);

-- No INSERT policy on physique_challenges on purpose: creation goes
-- through the create_forge_challenge RPC so the challenge and the creator
-- membership are created atomically with a unique invite code.

-- A member can read the membership list of challenges they belong to.
CREATE POLICY "Members can read their challenge's members"
  ON challenge_members FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid()
    OR EXISTS (SELECT 1 FROM challenge_members m WHERE m.challenge_id = challenge_members.challenge_id AND m.user_id = auth.uid())
  );

-- Leaving: a member can delete their own membership row.
-- Removing: the creator can delete any membership row of their challenge.
CREATE POLICY "Members can leave, creators can remove"
  ON challenge_members FOR DELETE
  TO authenticated
  USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM challenge_members m
      WHERE m.challenge_id = challenge_members.challenge_id AND m.user_id = auth.uid() AND m.is_creator
    )
  );

-- No INSERT policy on challenge_members on purpose: joining goes through
-- the join_forge_challenge RPC so an invite code is always required.

-- Photos are readable only by members of the same challenge.
CREATE POLICY "Challenge members can read the challenge's photos"
  ON challenge_photos FOR SELECT
  TO authenticated
  USING (
    EXISTS (SELECT 1 FROM challenge_members m WHERE m.challenge_id = challenge_photos.challenge_id AND m.user_id = auth.uid())
  );

-- A member can insert ONLY their own photo row, and only in a challenge
-- they belong to.
CREATE POLICY "Members can insert their own photo"
  ON challenge_photos FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (SELECT 1 FROM challenge_members m WHERE m.challenge_id = challenge_photos.challenge_id AND m.user_id = auth.uid())
  );

-- A member can delete ONLY their own photo rows.
CREATE POLICY "Members can delete their own photo"
  ON challenge_photos FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Reactions are readable only by members of the photo's challenge.
CREATE POLICY "Challenge members can read the challenge's reactions"
  ON challenge_reactions FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM challenge_photos p
      JOIN challenge_members m ON m.challenge_id = p.challenge_id
      WHERE p.id = challenge_reactions.photo_id AND m.user_id = auth.uid()
    )
  );

-- A member can react ONLY with their own row, and only on a photo of a
-- challenge they belong to.
CREATE POLICY "Members can react to their challenge's photos"
  ON challenge_reactions FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1
      FROM challenge_photos p
      JOIN challenge_members m ON m.challenge_id = p.challenge_id
      WHERE p.id = challenge_reactions.photo_id AND m.user_id = auth.uid()
    )
  );

-- A member can remove ONLY their own reaction.
CREATE POLICY "Members can remove their own reaction"
  ON challenge_reactions FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Anonymous users have no matching policy and cannot touch these tables.
REVOKE ALL ON physique_challenges FROM anon;
REVOKE ALL ON challenge_members FROM anon;
REVOKE ALL ON challenge_photos FROM anon;
REVOKE ALL ON challenge_reactions FROM anon;
GRANT SELECT, DELETE ON physique_challenges TO authenticated;
GRANT SELECT, DELETE ON challenge_members TO authenticated;
GRANT SELECT, INSERT, DELETE ON challenge_photos TO authenticated;
GRANT SELECT, INSERT, DELETE ON challenge_reactions TO authenticated;

-- --------------------------------------------------------- storage policies

-- The bucket is private. Objects live at
-- <challenge_id>/<user_id>/<kind>-<random>.jpg, so the challenge id is the
-- first path segment and the owner id the second.

-- Read: only members of the challenge in the object's path.
CREATE POLICY "Challenge members can read challenge photos"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'physique-challenges'
    AND EXISTS (
      SELECT 1 FROM challenge_members m
      WHERE m.challenge_id = split_part(name, '/', 1)::uuid
        AND m.user_id = auth.uid()
    )
  );

-- Upload: only into your own folder, and only in a challenge you belong to.
CREATE POLICY "Members can upload their own challenge photo"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'physique-challenges'
    AND split_part(name, '/', 2) = auth.uid()::text
    AND EXISTS (
      SELECT 1 FROM challenge_members m
      WHERE m.challenge_id = split_part(name, '/', 1)::uuid
        AND m.user_id = auth.uid()
    )
  );

-- Delete: only your own objects.
CREATE POLICY "Members can delete their own challenge photo"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'physique-challenges'
    AND split_part(name, '/', 2) = auth.uid()::text
  );

-- ------------------------------------------------------------ RPC functions

-- Create a challenge and add the caller as its creator, atomically.
-- Reuses generate_forge_invite_code() from the groups migration
-- (20261227_groups.sql) — apply that migration first.
CREATE OR REPLACE FUNCTION create_forge_challenge(p_name text, p_display_name text, p_ends_at date)
RETURNS TABLE (challenge_id uuid, invite_code text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  c_id uuid;
  c_code text;
  attempts int := 0;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'NOT_SIGNED_IN'; END IF;
  IF p_name IS NULL OR char_length(btrim(p_name)) = 0 THEN RAISE EXCEPTION 'EMPTY_NAME'; END IF;
  IF p_display_name IS NULL OR char_length(btrim(p_display_name)) = 0 THEN RAISE EXCEPTION 'EMPTY_NAME'; END IF;

  LOOP
    attempts := attempts + 1;
    c_code := generate_forge_invite_code();
    BEGIN
      INSERT INTO physique_challenges (name, invite_code, created_by, ends_at)
      VALUES (btrim(p_name), c_code, auth.uid(), p_ends_at)
      RETURNING id INTO c_id;
      EXIT;
    EXCEPTION WHEN unique_violation THEN
      IF attempts >= 10 THEN RAISE; END IF;
    END;
  END LOOP;

  INSERT INTO challenge_members (challenge_id, user_id, display_name, is_creator)
  VALUES (c_id, auth.uid(), btrim(p_display_name), true);

  RETURN QUERY SELECT c_id, c_code;
END;
$$;

-- Join a challenge by invite code. Code matching is case-insensitive and
-- the dash is optional, so a code copied with or without it still works.
CREATE OR REPLACE FUNCTION join_forge_challenge(p_code text, p_display_name text)
RETURNS TABLE (challenge_id uuid, challenge_name text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  c record;
  norm text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'NOT_SIGNED_IN'; END IF;
  IF p_display_name IS NULL OR char_length(btrim(p_display_name)) = 0 THEN RAISE EXCEPTION 'EMPTY_NAME'; END IF;

  norm := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  SELECT * INTO c FROM physique_challenges WHERE replace(invite_code, '-', '') = norm;
  IF NOT FOUND THEN RAISE EXCEPTION 'CHALLENGE_NOT_FOUND'; END IF;

  IF EXISTS (SELECT 1 FROM challenge_members WHERE challenge_id = c.id AND user_id = auth.uid()) THEN
    RAISE EXCEPTION 'ALREADY_MEMBER';
  END IF;

  INSERT INTO challenge_members (challenge_id, user_id, display_name, is_creator)
  VALUES (c.id, auth.uid(), btrim(p_display_name), false);

  RETURN QUERY SELECT c.id, c.name;
END;
$$;

REVOKE ALL ON FUNCTION create_forge_challenge(text, text, date) FROM PUBLIC;
REVOKE ALL ON FUNCTION join_forge_challenge(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION create_forge_challenge(text, text, date) TO authenticated;
GRANT EXECUTE ON FUNCTION join_forge_challenge(text, text) TO authenticated;
