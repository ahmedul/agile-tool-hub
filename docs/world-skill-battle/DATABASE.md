# Storage

Phase 1 uses only `wsb.reflex.v1` in localStorage. It holds a country code, sound preference and at most 50 recent games plus an older personal best. Each game contains five rounded times, a flag code and a timestamp. History can be cleared. No game database exists and no migration is required yet.

## Online tables (P2-01)

Migration: `supabase/migrations/20261219000000_world_skill_battle.sql`. Both tables have row level security on, with all grants revoked from `anon` and `authenticated`. Only the server routes, using the service role, can touch them.

- `wsb_sessions`: server-issued UUID, hashed player, flag and a 10-minute expiry. The index on `(player, issued_at)` serves the limit of 60 sessions per browser per hour.
- `wsb_results`: one row per session, enforced by its primary key, so retries are idempotent and a changed resubmission returns 409. The country comes from the session, never from the result request. The server recomputes the median. `eligible` and `reason` record the plausibility checks in GAME_RULES.md. Ineligible games are kept as practice. `day` is the UTC date. A partial index on `(day, country, player) where eligible` serves rankings.
- `player` is `sha256("wsb:" + browser UUID)`. No IP, user agent or fingerprint is stored. This identifies a browser, not a verified person.
- Every result is stored. The rankings query in P2-02 applies "first eligible result per player per UTC day" with `distinct on (player, day)`, so later games still count for personal history.

Routes: `POST /games/world-skill-battle/api/sessions` and `POST /games/world-skill-battle/api/results`. They answer 503 `offline` unless `WSB_ONLINE=1`, `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are all set. Local development needs none of them.

Not yet done: clean up expired unused sessions (P4-01), cache aggregates (P2-02) and challenge IDs (P2-03). Local history is untrusted and must never be backfilled into public scores.
