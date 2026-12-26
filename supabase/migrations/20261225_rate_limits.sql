/*
# Per-IP AI usage rate limits

1. New Tables
- `rate_limits`
  - `key` (text, primary key) - the rate-limit key, e.g. `analyze-physique:<client ip>` or `coach:<client ip>`
  - `count` (int, not null) - calls made in the current hourly window
  - `window_start` (timestamptz, not null) - start of the current hourly window

2. Security
- RLS enabled with NO policies, so the public app (anon) and signed-in users (authenticated) can never read or write it.
- All privileges revoked from anon and authenticated.
- Only `service_role` (used by the server-side Edge Functions) gets access. In Supabase, service_role bypasses RLS, so the functions can read and write the table while RLS still blocks everyone else.

3. Important notes
- Caps enforced by the Edge Functions: analyze-physique 10 calls/IP/hour, coach 30 calls/IP/hour.
- The functions fail open: if this table does not exist yet (migration not applied) or any counter query fails, the call is allowed and the error is only logged. Apply this migration in Supabase before the limits are actually enforced.
*/

CREATE TABLE IF NOT EXISTS rate_limits (
  key text PRIMARY KEY,
  count int NOT NULL DEFAULT 0,
  window_start timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE rate_limits ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON rate_limits FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON rate_limits TO service_role;
