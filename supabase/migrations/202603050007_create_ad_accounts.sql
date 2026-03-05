-- 202603050007_create_ad_accounts.sql
-- Create ad_accounts table used by connect-ads onboarding.

create table if not exists public.ad_accounts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  provider text not null,
  external_account_id text,
  account_name text not null default 'Ads Account',
  status text not null default 'connected',
  metadata jsonb,
  connected_at timestamptz not null default now(),
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.ad_accounts
  add column if not exists tenant_id uuid,
  add column if not exists provider text,
  add column if not exists external_account_id text,
  add column if not exists account_name text,
  add column if not exists status text,
  add column if not exists metadata jsonb,
  add column if not exists connected_at timestamptz,
  add column if not exists created_by uuid,
  add column if not exists created_at timestamptz,
  add column if not exists updated_at timestamptz;

update public.ad_accounts
set
  account_name = coalesce(nullif(account_name, ''), 'Ads Account'),
  status = coalesce(nullif(status, ''), 'connected'),
  connected_at = coalesce(connected_at, now()),
  created_at = coalesce(created_at, now()),
  updated_at = coalesce(updated_at, now())
where account_name is null
   or account_name = ''
   or status is null
   or status = ''
   or connected_at is null
   or created_at is null
   or updated_at is null;

alter table public.ad_accounts
  alter column account_name set default 'Ads Account',
  alter column account_name set not null,
  alter column status set default 'connected',
  alter column status set not null,
  alter column connected_at set default now(),
  alter column connected_at set not null,
  alter column created_at set default now(),
  alter column created_at set not null,
  alter column updated_at set default now(),
  alter column updated_at set not null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'ad_accounts_tenant_fk'
      and conrelid = 'public.ad_accounts'::regclass
  ) then
    alter table public.ad_accounts
      add constraint ad_accounts_tenant_fk
      foreign key (tenant_id)
      references public.tenants (id)
      on delete cascade;
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'ad_accounts_created_by_fk'
      and conrelid = 'public.ad_accounts'::regclass
  ) then
    alter table public.ad_accounts
      add constraint ad_accounts_created_by_fk
      foreign key (created_by)
      references auth.users (id)
      on delete set null;
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'ad_accounts_provider_check'
      and conrelid = 'public.ad_accounts'::regclass
  ) then
    alter table public.ad_accounts
      add constraint ad_accounts_provider_check
      check (provider in ('meta', 'google'));
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'ad_accounts_status_check'
      and conrelid = 'public.ad_accounts'::regclass
  ) then
    alter table public.ad_accounts
      add constraint ad_accounts_status_check
      check (status in ('connected', 'pending', 'error'));
  end if;
end
$$;

create unique index if not exists idx_ad_accounts_tenant_provider
  on public.ad_accounts (tenant_id, provider);

create index if not exists idx_ad_accounts_tenant_connected_at
  on public.ad_accounts (tenant_id, connected_at desc);

alter table public.ad_accounts enable row level security;
alter table public.ad_accounts force row level security;

drop policy if exists ad_accounts_select_tenant_members on public.ad_accounts;
create policy ad_accounts_select_tenant_members
on public.ad_accounts
for select
to authenticated
using (public.is_tenant_member(tenant_id));

drop policy if exists ad_accounts_insert_tenant_members on public.ad_accounts;
create policy ad_accounts_insert_tenant_members
on public.ad_accounts
for insert
to authenticated
with check (public.is_tenant_member(tenant_id));

drop policy if exists ad_accounts_update_tenant_members on public.ad_accounts;
create policy ad_accounts_update_tenant_members
on public.ad_accounts
for update
to authenticated
using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));

drop policy if exists ad_accounts_service_role_all on public.ad_accounts;
create policy ad_accounts_service_role_all
on public.ad_accounts
for all
to service_role
using (true)
with check (true);

revoke all on table public.ad_accounts from public;
revoke all on table public.ad_accounts from anon;
revoke all on table public.ad_accounts from authenticated;
grant select, insert, update on table public.ad_accounts to authenticated;
grant select, insert, update, delete on table public.ad_accounts to service_role;
