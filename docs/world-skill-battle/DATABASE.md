# Storage

Phase 1 uses only `wsb.reflex.v1` in localStorage. It holds a country code, sound preference and at most 50 recent games plus an older personal best. Each game contains five rounded times, a flag code and a timestamp. History can be cleared. No game database exists and no migration is required yet.

For P2-01 add a reviewed PostgreSQL migration with private expiring sessions, results unique by session, an eligible daily contribution constraint and opaque public challenge IDs. Restrict writes to validated server endpoints, deny direct table access and test row policies. Index period, game, country and eligibility. Serve cached, paginated aggregates. Store no raw IP or fingerprint. Rate limit bursts, recompute scores server-side, quarantine suspicious timings and make duplicate retries idempotent. Local history is untrusted and must never be backfilled into public scores.
