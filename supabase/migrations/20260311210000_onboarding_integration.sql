begin;

create table if not exists public.integration_readiness (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  has_ad_account boolean not null default false,
  has_pixel boolean not null default false,
  has_whatsapp_sales boolean not null default false,
  has_order_tracking boolean not null default false,
  has_admin_access boolean not null default false,
  integration_status text not null default 'not_ready',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id)
);

alter table public.integration_readiness
  add column if not exists tenant_id uuid,
  add column if not exists has_ad_account boolean default false,
  add column if not exists has_pixel boolean default false,
  add column if not exists has_whatsapp_sales boolean default false,
  add column if not exists has_order_tracking boolean default false,
  add column if not exists has_admin_access boolean default false,
  add column if not exists integration_status text default 'not_ready',
  add column if not exists created_at timestamptz default now(),
  add column if not exists updated_at timestamptz default now();

update public.integration_readiness
set
  has_ad_account = coalesce(has_ad_account, false),
  has_pixel = coalesce(has_pixel, false),
  has_whatsapp_sales = coalesce(has_whatsapp_sales, false),
  has_order_tracking = coalesce(has_order_tracking, false),
  has_admin_access = coalesce(has_admin_access, false),
  integration_status = coalesce(nullif(integration_status, ''), 'not_ready'),
  created_at = coalesce(created_at, now()),
  updated_at = coalesce(updated_at, now())
where has_ad_account is null
   or has_pixel is null
   or has_whatsapp_sales is null
   or has_order_tracking is null
   or has_admin_access is null
   or integration_status is null
   or integration_status = ''
   or created_at is null
   or updated_at is null;

alter table public.integration_readiness
  alter column tenant_id set not null,
  alter column has_ad_account set not null,
  alter column has_ad_account set default false,
  alter column has_pixel set not null,
  alter column has_pixel set default false,
  alter column has_whatsapp_sales set not null,
  alter column has_whatsapp_sales set default false,
  alter column has_order_tracking set not null,
  alter column has_order_tracking set default false,
  alter column has_admin_access set not null,
  alter column has_admin_access set default false,
  alter column integration_status set not null,
  alter column integration_status set default 'not_ready',
  alter column created_at set not null,
  alter column created_at set default now(),
  alter column updated_at set not null,
  alter column updated_at set default now();

create index if not exists idx_integration_readiness_tenant
  on public.integration_readiness(tenant_id);

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'integration_readiness_status_check'
      and conrelid = 'public.integration_readiness'::regclass
  ) then
    alter table public.integration_readiness
      add constraint integration_readiness_status_check
      check (integration_status in ('not_ready', 'partial', 'ready'));
  end if;
end
$$;

create or replace function public.tg_integration_readiness_set_updated_at_v1()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_integration_readiness_set_updated_at_v1
  on public.integration_readiness;

create trigger trg_integration_readiness_set_updated_at_v1
before update on public.integration_readiness
for each row
execute function public.tg_integration_readiness_set_updated_at_v1();

alter table public.integration_readiness enable row level security;
alter table public.integration_readiness force row level security;

drop policy if exists integration_readiness_tenant_select
  on public.integration_readiness;
create policy integration_readiness_tenant_select
  on public.integration_readiness
  for select
  to authenticated
  using (public.is_tenant_member(tenant_id));

drop policy if exists integration_readiness_tenant_insert
  on public.integration_readiness;
create policy integration_readiness_tenant_insert
  on public.integration_readiness
  for insert
  to authenticated
  with check (public.is_tenant_member(tenant_id));

drop policy if exists integration_readiness_tenant_update
  on public.integration_readiness;
create policy integration_readiness_tenant_update
  on public.integration_readiness
  for update
  to authenticated
  using (public.is_tenant_member(tenant_id))
  with check (public.is_tenant_member(tenant_id));

drop policy if exists integration_readiness_service_role_all
  on public.integration_readiness;
create policy integration_readiness_service_role_all
  on public.integration_readiness
  for all
  to service_role
  using (true)
  with check (true);

create or replace function public.save_integration_readiness(
  p_has_ad_account boolean default false,
  p_has_pixel boolean default false,
  p_has_whatsapp_sales boolean default false,
  p_has_order_tracking boolean default false,
  p_has_admin_access boolean default false
)
returns text
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_tenant uuid;
  v_score int := 0;
  v_status text := 'not_ready';
begin
  v_tenant := public.get_user_tenant();

  if v_tenant is null then
    raise exception 'tenant_not_found';
  end if;

  v_score :=
    (case when coalesce(p_has_ad_account, false) then 1 else 0 end) +
    (case when coalesce(p_has_pixel, false) then 1 else 0 end) +
    (case when coalesce(p_has_whatsapp_sales, false) then 1 else 0 end) +
    (case when coalesce(p_has_order_tracking, false) then 1 else 0 end) +
    (case when coalesce(p_has_admin_access, false) then 1 else 0 end);

  if v_score >= 4 then
    v_status := 'ready';
  elseif v_score >= 2 then
    v_status := 'partial';
  else
    v_status := 'not_ready';
  end if;

  insert into public.integration_readiness (
    tenant_id,
    has_ad_account,
    has_pixel,
    has_whatsapp_sales,
    has_order_tracking,
    has_admin_access,
    integration_status,
    updated_at
  )
  values (
    v_tenant,
    coalesce(p_has_ad_account, false),
    coalesce(p_has_pixel, false),
    coalesce(p_has_whatsapp_sales, false),
    coalesce(p_has_order_tracking, false),
    coalesce(p_has_admin_access, false),
    v_status,
    now()
  )
  on conflict (tenant_id)
  do update set
    has_ad_account = excluded.has_ad_account,
    has_pixel = excluded.has_pixel,
    has_whatsapp_sales = excluded.has_whatsapp_sales,
    has_order_tracking = excluded.has_order_tracking,
    has_admin_access = excluded.has_admin_access,
    integration_status = excluded.integration_status,
    updated_at = now();

  return v_status;
end;
$$;

revoke all on function public.save_integration_readiness(boolean, boolean, boolean, boolean, boolean) from public;
grant execute on function public.save_integration_readiness(boolean, boolean, boolean, boolean, boolean) to authenticated, service_role;

grant select on public.integration_readiness to authenticated;
grant select, insert, update, delete on public.integration_readiness to service_role;

grant execute on function public.tg_integration_readiness_set_updated_at_v1() to service_role;

commit;