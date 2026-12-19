-- World Skill Battle: server-issued game sessions and one result per session.
-- Players are anonymous. `player` is a SHA-256 of a random browser UUID; no IP
-- addresses, names or device fingerprints are stored. Only the service role
-- (server routes) may read or write these tables.

create table public.wsb_sessions (
  id uuid primary key,
  player text not null check (player ~ '^[0-9a-f]{64}$'),
  country text not null check (country ~ '^[A-Z]{2}$'),
  issued_at timestamptz not null,
  expires_at timestamptz not null,
  check (expires_at > issued_at)
);
-- Serves the hourly per-player session limit.
create index wsb_sessions_player_idx on public.wsb_sessions (player, issued_at desc);

create table public.wsb_results (
  session_id uuid primary key references public.wsb_sessions (id),
  player text not null check (player ~ '^[0-9a-f]{64}$'),
  country text not null check (country ~ '^[A-Z]{2}$'),
  rounds smallint[] not null check (
    cardinality(rounds) = 5 and 1 <= all (rounds) and 10000 >= all (rounds)
  ),
  median_ms smallint not null check (median_ms between 1 and 10000),
  device text not null check (device in ('touch', 'mouse', 'keyboard')),
  eligible boolean not null,
  reason text check (reason in ('fast_round', 'repeated', 'timing')),
  day date not null,
  created_at timestamptz not null,
  check (eligible = (reason is null))
);
-- Rankings read only eligible results for a day range, grouped by country.
create index wsb_results_ranked_idx on public.wsb_results (day, country, player)
  where eligible;

alter table public.wsb_sessions enable row level security;
alter table public.wsb_results enable row level security;
revoke all on public.wsb_sessions, public.wsb_results from anon, authenticated, public;
grant select, insert, update, delete on public.wsb_sessions, public.wsb_results to service_role;
