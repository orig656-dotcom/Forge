/*
# User data sync (one row per user)

1. New Tables
- `user_data`
  - `user_id` (uuid, primary key, references auth.users) - one sync row per user
  - `data` (jsonb, not null) - the user's Forge snapshot: all `forge.*`
    localStorage keys (profile, weights, workouts, retention, chat, …) plus
    the Legacy IndexedDB check-ins, in the same shape as the local backup
    file (see src/lib/backup.ts)
  - `updated_at` (timestamptz, not null) - last sync write, for last-write-wins

2. Security
- RLS enabled. Policies allow each signed-in user to SELECT / INSERT / UPDATE
  only the row whose `user_id` matches their own `auth.uid()`.
- `anon` gets no access at all (no policy matches an anonymous user).
- `service_role` bypasses RLS as usual and keeps full access.

3. Important notes
- This migration must be applied SEPARATELY in Supabase — it is NOT applied
  automatically by the app:
  - Option A (dashboard): Supabase Dashboard → SQL Editor → paste this file
    and run it.
  - Option B (CLI): `supabase db push` from the project root (requires the
    Supabase CLI linked to the project).
- Until it is applied, syncUp/syncDown fail gracefully with a Hebrew error
  and the app keeps working fully in local mode.
- The app uses upsert on `user_id` (last-write-wins); there is no per-key
  merge — a download replaces the device's local data.
*/

CREATE TABLE IF NOT EXISTS user_data (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE user_data ENABLE ROW LEVEL SECURITY;

-- A user can only read their own sync row.
CREATE POLICY "Users can read their own data"
  ON user_data FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- A user can only create their own sync row.
CREATE POLICY "Users can insert their own data"
  ON user_data FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- A user can only update their own sync row.
CREATE POLICY "Users can update their own data"
  ON user_data FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- No DELETE policy on purpose: users sign out or reset locally instead;
-- rows are removed automatically when the auth user is deleted (CASCADE).
-- Anonymous users have no matching policy and cannot touch this table.

REVOKE ALL ON user_data FROM anon;
GRANT SELECT, INSERT, UPDATE ON user_data TO authenticated;
