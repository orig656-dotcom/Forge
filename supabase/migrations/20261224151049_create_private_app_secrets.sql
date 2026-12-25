/*
# Private server-only settings storage

1. New Tables
- `app_secrets`
  - `name` (text, primary key) - the setting's identifier, e.g. GEMINI_API_KEY
  - `value` (text, not null) - the secret value
  - `updated_at` (timestamptz) - last change time

2. Security
- RLS enabled with NO policies, so the public app (anon) and signed-in users (authenticated) can never read or write it.
- All privileges revoked from anon and authenticated.
- Only `service_role` (used by the server-side analysis function) gets SELECT.

3. Important notes
1. No secret values are written in this migration; values are inserted separately.
*/

CREATE TABLE IF NOT EXISTS app_secrets (
  name text PRIMARY KEY,
  value text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE app_secrets ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON app_secrets FROM anon, authenticated;
GRANT SELECT ON app_secrets TO service_role;
