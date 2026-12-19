-- World Skill Battle country rankings. Mirrors countryScores() in
-- src/games/reflex/server/ranking.ts; tests compare the two on the same data.
--   1. Only each browser's first eligible game per UTC day counts.
--   2. Each browser scores the median of those games, under the flag of its
--      latest counted game.
--   3. A country scores the median of its browsers, rounded to 0.1 ms.

-- Serves "was this the player's ranked game today?" after each submission.
create index wsb_results_first_idx on public.wsb_results (player, day, created_at)
  where eligible;

create function public.wsb_rankings(from_day date, to_day date)
returns table (country text, score numeric, players bigint)
language sql
stable
set search_path = ''
as $$
  with daily as (
    select distinct on (r.player, r.day)
      r.player, r.country, r.median_ms, r.created_at
    from public.wsb_results r
    where r.eligible and r.day between from_day and to_day
    order by r.player, r.day, r.created_at
  ),
  browsers as (
    select
      d.player,
      percentile_cont(0.5) within group (order by d.median_ms) as score,
      (array_agg(d.country order by d.created_at desc))[1] as country
    from daily d
    group by d.player
  )
  select
    b.country,
    round((percentile_cont(0.5) within group (order by b.score))::numeric, 1),
    count(*)
  from browsers b
  group by b.country
$$;

revoke all on function public.wsb_rankings(date, date) from public, anon, authenticated;
grant execute on function public.wsb_rankings(date, date) to service_role;
