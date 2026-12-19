# Storage

Local play uses `wsb.reflex.v1` in localStorage. It holds a country code, sound preference and at most 50 recent games plus an older personal best. Each game contains five rounded times, a flag code and a timestamp. History can be cleared. When online mode is on, `wsb.player.v1` also holds a random browser UUID. It is kept separate from history, so clearing scores does not reset it.

## Online tables

Migrations: `supabase/migrations/20261219000000_world_skill_battle.sql` (P2-01) and `20261219010000_world_skill_battle_rankings.sql` (P2-02). Both tables have row level security on, with all grants revoked from `anon` and `authenticated`. Only the server routes, using the service role, can touch them.

- `wsb_sessions`: server-issued UUID, hashed player, flag and a 10-minute expiry. The index on `(player, issued_at)` serves the limit of 60 sessions per browser per hour.
- `wsb_results`: one row per session, enforced by its primary key, so retries are idempotent and a changed resubmission returns 409. The country comes from the session, never from the result request. The server recomputes the median. `eligible` and `reason` record the plausibility checks in GAME_RULES.md. Ineligible games are kept as practice. `day` is the UTC date. A partial index on `(day, country, player) where eligible` serves rankings.
- `player` is `sha256("wsb:" + browser UUID)`. No IP, user agent or fingerprint is stored. This identifies a browser, not a verified person.
- Every result is stored. `wsb_rankings(from_day, to_day)` takes each browser's first eligible game per UTC day, gives each browser the median of those games under its latest flag, then gives each country the median of its browsers. It is mirrored by `countryScores()` in `src/games/reflex/server/ranking.ts`, and the integration test checks that the two agree on random data. A partial index on `(player, day, created_at) where eligible` answers "was this the ranked game today?" after each submission.
- `scripts/wsb/supabase-check.sh` runs the adapter against real Postgres and PostgREST in throwaway Docker containers. `--serve` keeps them up for a local online build.

Routes under `/games/world-skill-battle/api/`: `POST sessions`, `POST results` (returns `median`, `eligible` and `counted`) and `GET rankings?period=day|week|all`. The rankings response is a country table with no player data. It is cached for 60 s at the CDN, and stale copies may be served for 5 more minutes while it refreshes. The routes answer 503 `offline` unless `NEXT_PUBLIC_WSB_ONLINE=1`, `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are all set. Local development needs none of them.

Not yet done: clean up expired unused sessions (P4-01), challenge IDs (P2-03) and rank-change arrows, which need stored daily snapshots. The all-time query scans every eligible row. That is acceptable at launch volumes but should become a materialised daily rollup before roughly 1M results. Local history is untrusted and must never be backfilled into public scores.
