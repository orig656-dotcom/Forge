/*
# RLS recursion + ambiguous-column fix for groups and physique challenges

Two bugs found by live testing against the production project:

1. 42P17 "infinite recursion detected in policy for relation
   group_members" (and the same for challenge_members): the SELECT and
   DELETE policies on the member tables contained EXISTS subqueries on
   the member table itself, so evaluating the policy re-entered the
   policy. Every other policy that reads the member tables
   (groups, physique_challenges, group_progress, challenge_photos,
   challenge_reactions, storage.objects) hit the recursion indirectly.

   Fix: SECURITY DEFINER helper functions that check membership with
   RLS bypassed (so they cannot recurse), and all self-referencing
   policies rewritten to call the helpers.

2. 42702 "column reference group_id is ambiguous" in
   join_forge_group (and the same shape in join_forge_challenge):
   the functions RETURN TABLE (group_id uuid, ...) / (challenge_id
   uuid, ...), so the unqualified column in the EXISTS check collided
   with the OUT parameter. Fix: qualify the column with the table name.

Nothing else changes: the remaining policies are untouched and
terminate once the member policies no longer recurse; the privacy
model (members-only reads, join only via RPC with an invite code,
no INSERT policy on the member tables) is unchanged.
*/

-- ------------------------------------------------------- helper functions
-- SECURITY DEFINER + STABLE: they run with RLS bypassed, so a policy
-- that calls them can never recurse back into the member tables.

CREATE OR REPLACE FUNCTION public.is_group_member(p_group_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM group_members
    WHERE group_members.group_id = p_group_id
      AND group_members.user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_group_creator(p_group_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM group_members
    WHERE group_members.group_id = p_group_id
      AND group_members.user_id = auth.uid()
      AND group_members.is_creator
  );
$$;

CREATE OR REPLACE FUNCTION public.is_challenge_member(p_challenge_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM challenge_members
    WHERE challenge_members.challenge_id = p_challenge_id
      AND challenge_members.user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_challenge_creator(p_challenge_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM challenge_members
    WHERE challenge_members.challenge_id = p_challenge_id
      AND challenge_members.user_id = auth.uid()
      AND challenge_members.is_creator
  );
$$;

REVOKE ALL ON FUNCTION public.is_group_member(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_group_creator(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_challenge_member(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_challenge_creator(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_group_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_group_creator(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_challenge_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_challenge_creator(uuid) TO authenticated;

-- ------------------------------------------------------------------ groups

DROP POLICY IF EXISTS "Members can read their groups" ON groups;
CREATE POLICY "Members can read their groups"
  ON groups FOR SELECT
  TO authenticated
  USING (public.is_group_member(groups.id));

DROP POLICY IF EXISTS "Members can read their group's members" ON group_members;
CREATE POLICY "Members can read their group's members"
  ON group_members FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_group_member(group_members.group_id)
  );

DROP POLICY IF EXISTS "Members can leave, creators can remove" ON group_members;
CREATE POLICY "Members can leave, creators can remove"
  ON group_members FOR DELETE
  TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_group_creator(group_members.group_id)
  );

-- ------------------------------------------------------- physique challenges

DROP POLICY IF EXISTS "Members can read their challenges" ON physique_challenges;
CREATE POLICY "Members can read their challenges"
  ON physique_challenges FOR SELECT
  TO authenticated
  USING (public.is_challenge_member(physique_challenges.id));

DROP POLICY IF EXISTS "Members can read their challenge's members" ON challenge_members;
CREATE POLICY "Members can read their challenge's members"
  ON challenge_members FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_challenge_member(challenge_members.challenge_id)
  );

DROP POLICY IF EXISTS "Members can leave, creators can remove" ON challenge_members;
CREATE POLICY "Members can leave, creators can remove"
  ON challenge_members FOR DELETE
  TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_challenge_creator(challenge_members.challenge_id)
  );

-- ------------------------------------------------------------ RPC functions
-- Same bodies as the originals; only the EXISTS check is changed so the
-- column is qualified with the table name (fixes 42702 ambiguity with
-- the RETURNS TABLE out parameters).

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

  IF EXISTS (SELECT 1 FROM group_members WHERE group_members.group_id = g.id AND group_members.user_id = auth.uid()) THEN
    RAISE EXCEPTION 'ALREADY_MEMBER';
  END IF;

  INSERT INTO group_members (group_id, user_id, display_name, is_creator)
  VALUES (g.id, auth.uid(), btrim(p_display_name), false);

  RETURN QUERY SELECT g.id, g.name;
END;
$$;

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

  IF EXISTS (SELECT 1 FROM challenge_members WHERE challenge_members.challenge_id = c.id AND challenge_members.user_id = auth.uid()) THEN
    RAISE EXCEPTION 'ALREADY_MEMBER';
  END IF;

  INSERT INTO challenge_members (challenge_id, user_id, display_name, is_creator)
  VALUES (c.id, auth.uid(), btrim(p_display_name), false);

  RETURN QUERY SELECT c.id, c.name;
END;
$$;

REVOKE ALL ON FUNCTION join_forge_group(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION join_forge_challenge(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION join_forge_group(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION join_forge_challenge(text, text) TO authenticated;
