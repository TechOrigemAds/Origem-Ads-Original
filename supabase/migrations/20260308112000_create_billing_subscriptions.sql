begin;

create extension if not exists pgcrypto;

create or replace function public.get_tenant_id()
returns uuid
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select public.get_user_tenant();
$$;

revoke all on function public.get_tenant_id() from public;
grant execute on function public.get_tenant_id() to authenticated, service_role;

create or replace function public.trigger_set_timestamp()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  stripe_customer_id text,
  stripe_subscription_id text,
  stripe_price_id text,
  stripe_status text not null default 'incomplete',
  active boolean not null default false,
  trial_ends_at timestamptz,
  current_period_end timestamptz,
  checkout_session_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.subscriptions
  add column if not exists tenant_id uuid,
  add column if not exists user_id uuid,
  add column if not exists stripe_customer_id text,
  add column if not exists stripe_subscription_id text,
  add column if not exists stripe_price_id text,
  add column if not exists stripe_status text default 'incomplete',
  add column if not exists active boolean default false,
  add column if not exists trial_ends_at timestamptz,
  add column if not exists current_period_end timestamptz,
  add column if not exists checkout_session_id text,
  add column if not exists created_at timestamptz default now(),
  add column if not exists updated_at timestamptz default now();

update public.subscriptions
set
  stripe_status = coalesce(nullif(stripe_status, ''), 'incomplete'),
  active = coalesce(active, false),
  created_at = coalesce(created_at, now()),
  updated_at = coalesce(updated_at, now())
where stripe_status is null
   or stripe_status = ''
   or active is null
   or created_at is null
   or updated_at is null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'subscriptions_tenant_id_fk'
      and conrelid = 'public.subscriptions'::regclass
  ) then
    alter table public.subscriptions
      add constraint subscriptions_tenant_id_fk
      foreign key (tenant_id)
      references public.tenants(id)
      on delete cascade
      not valid;
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'subscriptions_user_id_fk'
      and conrelid = 'public.subscriptions'::regclass
  ) then
    alter table public.subscriptions
      add constraint subscriptions_user_id_fk
      foreign key (user_id)
      references auth.users(id)
      on delete set null
      not valid;
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'subscriptions_stripe_subscription_id_key'
      and conrelid = 'public.subscriptions'::regclass
  ) then
    alter table public.subscriptions
      add constraint subscriptions_stripe_subscription_id_key
      unique (stripe_subscription_id);
  end if;
end
$$;

alter table public.subscriptions
  alter column tenant_id set not null,
  alter column stripe_status set default 'incomplete',
  alter column stripe_status set not null,
  alter column active set default false,
  alter column active set not null,
  alter column created_at set default now(),
  alter column created_at set not null,
  alter column updated_at set default now(),
  alter column updated_at set not null;

create index if not exists idx_subscriptions_tenant_active
  on public.subscriptions (tenant_id, active);

create index if not exists idx_subscriptions_stripe_customer
  on public.subscriptions (stripe_customer_id);

create index if not exists idx_subscriptions_status
  on public.subscriptions (stripe_status);

drop trigger if exists trg_subscriptions_set_timestamp on public.subscriptions;

create trigger trg_subscriptions_set_timestamp
before update on public.subscriptions
for each row execute function public.trigger_set_timestamp();

alter table public.subscriptions enable row level security;

drop policy if exists "Tenant subscriptions" on public.subscriptions;

create policy "Tenant subscriptions"
on public.subscriptions
for all
to authenticated
using (tenant_id = public.get_tenant_id())
with check (tenant_id = public.get_tenant_id());

grant select, insert, update on public.subscriptions to authenticated;
grant all on public.subscriptions to service_role;

commit;
