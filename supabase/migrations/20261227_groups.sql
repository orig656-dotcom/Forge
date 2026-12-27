/*
# Live groups — friends see each other's training progress

1. New Tables
- `groups`
  - `id` (uuid, primary key) - the group
  - `name` (text, not null) - Hebrew group name chosen by the creator
  - `invite_code` (text, unique, not null) - `FORGE-XXXXXX`, shared to invite friends
  - `created_by` (uuid, references auth.users) - the creator
  - `created_at` (timestamptz, not null)
- `group_members`
  - `id` (uuid, primary key)
  - `group_id` (uuid, references groups, cascade) - the group
  - `user_id` (uuid, references auth.users, cascade) - the member
  - `display_name` (text, not null) - the name shown on the board (chosen by the member)
  - `is_creator` (boolean, not null, default false)
  - `joined_at` (timestamptz, not null)
  - unique (`group_id`, `user_id`) - one membership per user per group
- `group_progress`
  - `user_id` (uuid, primary key, references auth.users, cascade) - one row per user
  - `display_name` (text, not null) - the name shown on boards
  - `xp` (int, not null, default 0) - banked quest XP
  - `level` (int, not null, default 1)
  - `level_name` (text, not null, default 'מתחיל')
  - `streak_days` (int, not null, default 0)
  - `active_days_week` (int, not null, default 0) - active days this week
  - `last_workout_date` (date, nullable) - last logged workout/activity
  - `updated_at` (timestamptz, not null)

2. Privacy (enforced by the schema, not just by the client)
- `group_progress` has NO columns for weight, measurements, photos, scan
  results, food or email. A group board can only ever show training
  progress (XP, level, streak, active days this week, last workout date)
  plus the display name — there is nowhere else for data to leak from.
- RLS: a user can read a `group_progress` row ONLY when they share at
  least one group with that row's owner. A user can insert/update ONLY
  their own progress row.
- Groups are readable only by their members. Joining happens ONLY through
  the `join_forge_group` RPC below (invite code required) — there is no
  INSERT policy on `group_members`, so nobody can add themselves to a
  group they were not invited to.
- Leaving: a member can delete their own membership row. Removing: the
  group creator can delete any membership row of their group.

3. Functions (SECURITY DEFINER — they check auth.uid() themselves)
- `create_forge_group(p_name, p_display_name)` - creates the group with a
  fresh unique invite code and adds the caller as creator. Returns the
  group id and invite code.
- `join_forge_group(p_code, p_display_name)` - joins by invite code
  (case-insensitive, dash optional). Raises `GROUP_NOT_FOUND` for a
  wrong code and `ALREADY_MEMBER` when the caller is already in.

4. Important notes
- This migration must be applied SEPARATELY in Supabase — it is NOT applied
  automatically by the app:
  - Option A (dashboard): Supabase Dashboard → SQL Editor → paste this file
    and run it.
  - Option B (CLI): `supabase db push` from the project root (requires the
    Supabase CLI linked to the project).
- Until it is applied, group creation/joining fails gracefully with a
  Hebrew error and the app keeps working fully (local friends board
  included). The progress row is upserted best-effort on every sync —
  a missing table never breaks the main data sync.
- Last-write-wins: the progress row is overwritten on every sync; there
  is no merge and no conflict UI.
*/

-- ------------------------------------------------------------------ groups

CREATE TABLE IF NOT EXISTS groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 40),
  invite_code text NOT NULL UNIQUE,
  created_by uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS group_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES groups (id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  display_name text NOT NULL CHECK (char_length(btrim(display_name)) BETWEEN 1 AND 30),
  is_creator boolean NOT NULL DEFAULT false,
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (group_id, user_id)
);

CREATE INDEX IF NOT EXISTS group_members_user_id_idx ON group_members (user_id);
CREATE INDEX IF NOT EXISTS group_members_group_id_idx ON group_members (group_id);

-- The shared progress summary. Deliberately tiny: training progress only.
CREATE TABLE IF NOT EXISTS group_progress (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  display_name text NOT NULL CHECK (char_length(btrim(display_name)) BETWEEN 1 AND 30),
  xp int NOT NULL DEFAULT 0 CHECK (xp >= 0),
  level int NOT NULL DEFAULT 1 CHECK (level >= 1),
  level_name text NOT NULL DEFAULT 'מתחיל',
  streak_days int NOT NULL DEFAULT 0 CHECK (streak_days >= 0),
  active_days_week int NOT NULL DEFAULT 0 CHECK (active_days_week >= 0),
  last_workout_date date,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------- RLS

ALTER TABLE groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE group_progress ENABLE ROW LEVEL SECURITY;

-- A member can read the groups they belong to. Nobody else can — not even
-- to check whether a group exists (joining goes through the RPC instead).
CREATE POLICY "Members can read their groups"
  ON groups FOR SELECT
  TO authenticated
  USING (
    EXISTS (SELECT 1 FROM group_members m WHERE m.group_id = groups.id AND m.user_id = auth.uid())
  );

-- The creator can delete their own group (members cascade away with it).
CREATE POLICY "Creators can delete their group"
  ON groups FOR DELETE
  TO authenticated
  USING (auth.uid() = created_by);

-- No INSERT policy on groups on purpose: creation goes through the
-- create_forge_group RPC so the group and the creator membership are
-- created atomically with a unique invite code.

-- A member can read the membership list of groups they belong to.
CREATE POLICY "Members can read their group's members"
  ON group_members FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid()
    OR EXISTS (SELECT 1 FROM group_members m WHERE m.group_id = group_members.group_id AND m.user_id = auth.uid())
  );

-- Leaving: a member can delete their own membership row.
-- Removing: the creator can delete any membership row of their group.
CREATE POLICY "Members can leave, creators can remove"
  ON group_members FOR DELETE
  TO authenticated
  USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM group_members m
      WHERE m.group_id = group_members.group_id AND m.user_id = auth.uid() AND m.is_creator
    )
  );

-- No INSERT policy on group_members on purpose: joining goes through the
-- join_forge_group RPC so an invite code is always required.

-- Progress rows are readable only by people who share a group with the owner.
CREATE POLICY "Group members can read each other's progress"
  ON group_progress FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM group_members mine
      JOIN group_members theirs ON theirs.group_id = mine.group_id
      WHERE mine.user_id = auth.uid() AND theirs.user_id = group_progress.user_id
    )
  );

-- A user can only create/update their own progress row.
CREATE POLICY "Users can insert their own progress"
  ON group_progress FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own progress"
  ON group_progress FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Anonymous users have no matching policy and cannot touch these tables.
REVOKE ALL ON groups FROM anon;
REVOKE ALL ON group_members FROM anon;
REVOKE ALL ON group_progress FROM anon;
GRANT SELECT, DELETE ON groups TO authenticated;
GRANT SELECT, DELETE ON group_members TO authenticated;
GRANT SELECT, INSERT, UPDATE ON group_progress TO authenticated;

-- ------------------------------------------------------------ RPC functions

-- Fresh invite code: FORGE- + 6 chars from an alphabet without look-alikes
-- (no 0/O, no 1/I/L) so a code read off a screenshot cannot be misread.
CREATE OR REPLACE FUNCTION generate_forge_invite_code()
RETURNS text
LANGUAGE plpgsql
AS $$
DECLARE
  chars text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  code text := 'FORGE-';
  i int;
BEGIN
  FOR i IN 1..6 LOOP
    code := code || substr(chars, floor(random() * length(chars) + 1)::int, 1);
  END LOOP;
  RETURN code;
END;
$$;

-- Create a group and add the caller as its creator, atomically.
CREATE OR REPLACE FUNCTION create_forge_group(p_name text, p_display_name text)
RETURNS TABLE (group_id uuid, invite_code text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  g_id uuid;
  g_code text;
  attempts int := 0;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'NOT_SIGNED_IN'; END IF;
  IF p_name IS NULL OR char_length(btrim(p_name)) = 0 THEN RAISE EXCEPTION 'EMPTY_NAME'; END IF;
  IF p_display_name IS NULL OR char_length(btrim(p_display_name)) = 0 THEN RAISE EXCEPTION 'EMPTY_NAME'; END IF;

  LOOP
    attempts := attempts + 1;
    g_code := generate_forge_invite_code();
    BEGIN
      INSERT INTO groups (name, invite_code, created_by)
      VALUES (btrim(p_name), g_code, auth.uid())
      RETURNING id INTO g_id;
      EXIT;
    EXCEPTION WHEN unique_violation THEN
      IF attempts >= 10 THEN RAISE; END IF;
    END;
  END LOOP;

  INSERT INTO group_members (group_id, user_id, display_name, is_creator)
  VALUES (g_id, auth.uid(), btrim(p_display_name), true);

  RETURN QUERY SELECT g_id, g_code;
END;
$$;

-- Join a group by invite code. Code matching is case-insensitive and the
-- dash is optional, so a code copied with or without it still works.
CREATE OR REPLACE FUNCTION join_forge_group(p_code text, p_display_name text)
RETURNS TABLE (group_id uuid, group_name text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  g record;
  norm text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'NOT_SIGNED_IN'; END IF;
  IF p_display_name IS NULL OR char_length(btrim(p_display_name)) = 0 THEN RAISE EXCEPTION 'EMPTY_NAME'; END IF;

  norm := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  SELECT * INTO g FROM groups WHERE replace(invite_code, '-', '') = norm;
  IF NOT FOUND THEN RAISE EXCEPTION 'GROUP_NOT_FOUND'; END IF;

  IF EXISTS (SELECT 1 FROM group_members WHERE group_id = g.id AND user_id = auth.uid()) THEN
    RAISE EXCEPTION 'ALREADY_MEMBER';
  END IF;

  INSERT INTO group_members (group_id, user_id, display_name, is_creator)
  VALUES (g.id, auth.uid(), btrim(p_display_name), false);

  RETURN QUERY SELECT g.id, g.name;
END;
$$;

REVOKE ALL ON FUNCTION generate_forge_invite_code() FROM PUBLIC;
REVOKE ALL ON FUNCTION create_forge_group(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION join_forge_group(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION create_forge_group(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION join_forge_group(text, text) TO authenticated;
