begin;

alter table public.subscriptions
  add column if not exists plan text,
  add column if not exists billing_bucket text,
  add column if not exists cancel_at_period_end boolean not null default false;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'subscriptions_plan_check'
      and conrelid = 'public.subscriptions'::regclass
  ) then
    alter table public.subscriptions
      add constraint subscriptions_plan_check
      check (plan is null or plan in ('diagnostico', 'protecao', 'lucro'));
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'subscriptions_billing_bucket_check'
      and conrelid = 'public.subscriptions'::regclass
  ) then
    alter table public.subscriptions
      add constraint subscriptions_billing_bucket_check
      check (billing_bucket is null or billing_bucket in ('br', 'emerging', 'us', 'eu'));
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'subscriptions_checkout_session_id_key'
      and conrelid = 'public.subscriptions'::regclass
  ) then
    alter table public.subscriptions
      add constraint subscriptions_checkout_session_id_key
      unique (checkout_session_id);
  end if;
end
$$;

create index if not exists idx_subscriptions_user_id
  on public.subscriptions (user_id);

create table if not exists public.stripe_webhook_events (
  event_id text primary key,
  event_type text not null,
  processed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

alter table public.stripe_webhook_events enable row level security;

drop policy if exists "Service role manages stripe webhook events" on public.stripe_webhook_events;
create policy "Service role manages stripe webhook events"
on public.stripe_webhook_events
for all
to service_role
using (true)
with check (true);

grant all on public.stripe_webhook_events to service_role;

commit;
