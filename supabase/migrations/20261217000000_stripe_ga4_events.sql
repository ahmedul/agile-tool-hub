-- Only the service role may record or claim deliveries. Do not store Stripe payloads.
create table public.stripe_ga4_events (
  event_key text primary key,
  transaction_id text not null,
  kind text not null check (kind in ('purchase','refund')),
  cents bigint not null check (cents > 0),
  product text,
  client_id text,
  session_id text,
  occurred_at bigint not null,
  created_at timestamptz not null default now(),
  state text not null default 'pending' check (state in ('pending','sending','sent','review')),
  check (kind <> 'purchase' or (client_id is not null and product is not null))
);
create index stripe_ga4_events_transaction_idx on public.stripe_ga4_events(transaction_id);
alter table public.stripe_ga4_events enable row level security;
revoke all on public.stripe_ga4_events from anon, authenticated, public;
grant select, insert, update, delete on public.stripe_ga4_events to service_role;
