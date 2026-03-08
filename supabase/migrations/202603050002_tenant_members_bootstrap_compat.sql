-- 202603050002_tenant_members_bootstrap_compat.sql
-- Compatibility guard for clean-environment bootstrap.
-- Purpose: ensure public.tenant_members exists before 202603050003_enforce_single_tenant_per_user.sql.
-- Non-destructive by design: no drops, no renames, no legacy removal.

begin;
create table if not exists public.tenant_members (
  tenant_id uuid not null,
  user_id uuid not null,
  role text not null default 'owner',
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (tenant_id, user_id)
);
alter table public.tenant_members
  add column if not exists tenant_id uuid,
  add column if not exists user_id uuid,
  add column if not exists role text,
  add column if not exists is_default boolean,
  add column if not exists created_at timestamptz;
update public.tenant_members
set
  role = coalesce(nullif(lower(role), ''), 'owner'),
  is_default = coalesce(is_default, false),
  created_at = coalesce(created_at, now())
where role is null
   or role = ''
   or is_default is null
   or created_at is null;
alter table public.tenant_members
  alter column role set default 'owner',
  alter column role set not null,
  alter column is_default set default false,
  alter column is_default set not null,
  alter column created_at set default now(),
  alter column created_at set not null;
create index if not exists idx_tenant_members_user_id
  on public.tenant_members (user_id);
-- Keep legacy bridge table untouched, but ensure it exists if missing.
create table if not exists public.user_tenants (
  user_id uuid not null,
  tenant_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (user_id, tenant_id)
);
alter table public.user_tenants
  add column if not exists user_id uuid,
  add column if not exists tenant_id uuid,
  add column if not exists created_at timestamptz;
update public.user_tenants
set created_at = coalesce(created_at, now())
where created_at is null;
alter table public.user_tenants
  alter column created_at set default now(),
  alter column created_at set not null;
create index if not exists idx_user_tenants_tenant_id
  on public.user_tenants (tenant_id);
commit;
