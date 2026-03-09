begin;

create extension if not exists pgcrypto;

create or replace function public.trigger_set_timestamp()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  tenant_id uuid references public.tenants(id) on delete set null,
  api_key text not null,
  plan_tier text not null default 'free',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.users
  add column if not exists tenant_id uuid,
  add column if not exists api_key text,
  add column if not exists plan_tier text default 'free',
  add column if not exists created_at timestamptz default now(),
  add column if not exists updated_at timestamptz default now();

update public.users
set
  api_key = coalesce(nullif(api_key, ''), lower(replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''))),
  plan_tier = case
    when lower(coalesce(plan_tier, '')) = 'pro' then 'pro'
    else 'free'
  end,
  created_at = coalesce(created_at, now()),
  updated_at = coalesce(updated_at, now())
where api_key is null
   or api_key = ''
   or plan_tier is null
   or lower(plan_tier) not in ('free', 'pro')
   or created_at is null
   or updated_at is null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'users_plan_tier_check'
      and conrelid = 'public.users'::regclass
  ) then
    alter table public.users
      add constraint users_plan_tier_check
      check (plan_tier in ('free', 'pro'));
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'users_api_key_unique'
      and conrelid = 'public.users'::regclass
  ) then
    alter table public.users
      add constraint users_api_key_unique unique (api_key);
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'users_tenant_id_fk'
      and conrelid = 'public.users'::regclass
  ) then
    alter table public.users
      add constraint users_tenant_id_fk
      foreign key (tenant_id)
      references public.tenants(id)
      on delete set null
      not valid;
  end if;
end
$$;

alter table public.users
  alter column api_key set not null,
  alter column plan_tier set default 'free',
  alter column plan_tier set not null,
  alter column created_at set default now(),
  alter column created_at set not null,
  alter column updated_at set default now(),
  alter column updated_at set not null;

create index if not exists idx_users_tenant_id
  on public.users (tenant_id);

create index if not exists idx_users_plan_tier
  on public.users (plan_tier);

alter table public.users enable row level security;
alter table public.users force row level security;

drop policy if exists users_select_self on public.users;
create policy users_select_self
on public.users
for select
to authenticated
using (auth.uid() = id);

drop policy if exists users_insert_self on public.users;
create policy users_insert_self
on public.users
for insert
to authenticated
with check (auth.uid() = id);

drop policy if exists users_update_self on public.users;
create policy users_update_self
on public.users
for update
to authenticated
using (auth.uid() = id)
with check (auth.uid() = id);

drop policy if exists users_service_role_all on public.users;
create policy users_service_role_all
on public.users
for all
to service_role
using (true)
with check (true);

drop trigger if exists trg_users_set_timestamp on public.users;
create trigger trg_users_set_timestamp
before update on public.users
for each row execute function public.trigger_set_timestamp();

revoke all on table public.users from public;
revoke all on table public.users from anon;
revoke all on table public.users from authenticated;
grant select, insert, update on table public.users to authenticated;
grant select, insert, update, delete on table public.users to service_role;

commit;
