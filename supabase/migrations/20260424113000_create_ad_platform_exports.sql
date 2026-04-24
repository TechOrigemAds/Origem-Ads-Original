-- 20260424113000_create_ad_platform_exports.sql
-- Canonical outbound export queue post-attribution (tenant-scoped).

begin;

create extension if not exists pgcrypto;

create table if not exists public.ad_platform_exports (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  platform text not null,
  order_id uuid null,
  tracking_id text null,
  attribution_result_id uuid null,
  provider_account_id text null,
  status text not null default 'pending',
  payload_json jsonb null,
  payload_hash text null,
  sent_at timestamptz null,
  http_status integer null,
  response_body jsonb null,
  retry_count integer not null default 0,
  last_error text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.ad_platform_exports
  add column if not exists id uuid default gen_random_uuid(),
  add column if not exists tenant_id uuid,
  add column if not exists platform text,
  add column if not exists order_id uuid,
  add column if not exists tracking_id text,
  add column if not exists attribution_result_id uuid,
  add column if not exists provider_account_id text,
  add column if not exists status text default 'pending',
  add column if not exists payload_json jsonb,
  add column if not exists payload_hash text,
  add column if not exists sent_at timestamptz,
  add column if not exists http_status integer,
  add column if not exists response_body jsonb,
  add column if not exists retry_count integer default 0,
  add column if not exists last_error text,
  add column if not exists created_at timestamptz default now(),
  add column if not exists updated_at timestamptz default now();

update public.ad_platform_exports
set
  status = coalesce(nullif(trim(status), ''), 'pending'),
  retry_count = coalesce(retry_count, 0),
  created_at = coalesce(created_at, now()),
  updated_at = coalesce(updated_at, now())
where status is null
   or trim(status) = ''
   or retry_count is null
   or created_at is null
   or updated_at is null;

alter table public.ad_platform_exports
  alter column tenant_id set not null,
  alter column platform set not null,
  alter column status set default 'pending',
  alter column status set not null,
  alter column retry_count set default 0,
  alter column retry_count set not null,
  alter column created_at set default now(),
  alter column created_at set not null,
  alter column updated_at set default now(),
  alter column updated_at set not null;

do $$
begin
  if to_regclass('public.tenants') is not null
     and not exists (
       select 1
       from pg_constraint
       where conname = 'ad_platform_exports_tenant_fk'
         and conrelid = 'public.ad_platform_exports'::regclass
     ) then
    alter table public.ad_platform_exports
      add constraint ad_platform_exports_tenant_fk
      foreign key (tenant_id)
      references public.tenants (id)
      on delete cascade;
  end if;
end
$$;

do $$
begin
  if to_regclass('public.orders') is not null
     and not exists (
       select 1
       from pg_constraint
       where conname = 'ad_platform_exports_order_fk'
         and conrelid = 'public.ad_platform_exports'::regclass
     ) then
    alter table public.ad_platform_exports
      add constraint ad_platform_exports_order_fk
      foreign key (order_id)
      references public.orders (id)
      on delete set null;
  end if;
end
$$;

do $$
begin
  if to_regclass('public.attribution_results') is not null
     and not exists (
       select 1
       from pg_constraint
       where conname = 'ad_platform_exports_attribution_result_fk'
         and conrelid = 'public.ad_platform_exports'::regclass
     ) then
    alter table public.ad_platform_exports
      add constraint ad_platform_exports_attribution_result_fk
      foreign key (attribution_result_id)
      references public.attribution_results (id)
      on delete set null;
  end if;
end
$$;

create index if not exists idx_ad_platform_exports_tenant_id
  on public.ad_platform_exports (tenant_id);

create index if not exists idx_ad_platform_exports_platform_status
  on public.ad_platform_exports (platform, status);

create index if not exists idx_ad_platform_exports_order_id
  on public.ad_platform_exports (order_id);

create index if not exists idx_ad_platform_exports_attribution_result_id
  on public.ad_platform_exports (attribution_result_id);

create index if not exists idx_ad_platform_exports_payload_hash
  on public.ad_platform_exports (payload_hash);

create unique index if not exists idx_ad_platform_exports_tenant_platform_order_unique
  on public.ad_platform_exports (tenant_id, platform, order_id)
  where order_id is not null;

alter table public.ad_platform_exports enable row level security;
alter table public.ad_platform_exports force row level security;

drop policy if exists ad_platform_exports_select_tenant_members on public.ad_platform_exports;
create policy ad_platform_exports_select_tenant_members
on public.ad_platform_exports
for select
to authenticated
using (public.is_tenant_member(tenant_id));

drop policy if exists ad_platform_exports_service_role_all on public.ad_platform_exports;
create policy ad_platform_exports_service_role_all
on public.ad_platform_exports
for all
to service_role
using (true)
with check (true);

revoke all on table public.ad_platform_exports from public;
revoke all on table public.ad_platform_exports from anon;
revoke all on table public.ad_platform_exports from authenticated;
grant select on table public.ad_platform_exports to authenticated;
grant select, insert, update, delete on table public.ad_platform_exports to service_role;

commit;
