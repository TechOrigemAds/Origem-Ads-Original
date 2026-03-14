begin;

create table if not exists public.dashboard_handoffs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  onboarding_completed boolean not null default false,
  first_dashboard_seen_at timestamptz,
  handoff_dismissed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id)
);

alter table public.dashboard_handoffs
  add column if not exists tenant_id uuid,
  add column if not exists onboarding_completed boolean default false,
  add column if not exists first_dashboard_seen_at timestamptz,
  add column if not exists handoff_dismissed_at timestamptz,
  add column if not exists created_at timestamptz default now(),
  add column if not exists updated_at timestamptz default now();

update public.dashboard_handoffs
set
  onboarding_completed = coalesce(onboarding_completed, false),
  created_at = coalesce(created_at, now()),
  updated_at = coalesce(updated_at, now())
where
  onboarding_completed is null
  or created_at is null
  or updated_at is null;

alter table public.dashboard_handoffs
  alter column tenant_id set not null,
  alter column onboarding_completed set not null,
  alter column onboarding_completed set default false,
  alter column created_at set not null,
  alter column created_at set default now(),
  alter column updated_at set not null,
  alter column updated_at set default now();

create index if not exists idx_dashboard_handoffs_tenant
  on public.dashboard_handoffs(tenant_id);

create or replace function public.tg_dashboard_handoffs_set_updated_at_v1()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_dashboard_handoffs_set_updated_at_v1
  on public.dashboard_handoffs;

create trigger trg_dashboard_handoffs_set_updated_at_v1
before update on public.dashboard_handoffs
for each row
execute function public.tg_dashboard_handoffs_set_updated_at_v1();

alter table public.dashboard_handoffs enable row level security;
alter table public.dashboard_handoffs force row level security;

drop policy if exists dashboard_handoffs_tenant_select
  on public.dashboard_handoffs;
create policy dashboard_handoffs_tenant_select
  on public.dashboard_handoffs
  for select
  to authenticated
  using (public.is_tenant_member(tenant_id));

drop policy if exists dashboard_handoffs_tenant_insert
  on public.dashboard_handoffs;
create policy dashboard_handoffs_tenant_insert
  on public.dashboard_handoffs
  for insert
  to authenticated
  with check (public.is_tenant_member(tenant_id));

drop policy if exists dashboard_handoffs_tenant_update
  on public.dashboard_handoffs;
create policy dashboard_handoffs_tenant_update
  on public.dashboard_handoffs
  for update
  to authenticated
  using (public.is_tenant_member(tenant_id))
  with check (public.is_tenant_member(tenant_id));

drop policy if exists dashboard_handoffs_service_role_all
  on public.dashboard_handoffs;
create policy dashboard_handoffs_service_role_all
  on public.dashboard_handoffs
  for all
  to service_role
  using (true)
  with check (true);

create or replace function public.mark_dashboard_handoff_seen()
returns void
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_tenant uuid;
begin
  v_tenant := public.get_user_tenant();

  if v_tenant is null then
    raise exception 'tenant_not_found';
  end if;

  insert into public.dashboard_handoffs (
    tenant_id,
    onboarding_completed,
    first_dashboard_seen_at,
    updated_at
  )
  values (
    v_tenant,
    true,
    now(),
    now()
  )
  on conflict (tenant_id)
  do update set
    onboarding_completed = true,
    first_dashboard_seen_at = coalesce(public.dashboard_handoffs.first_dashboard_seen_at, now()),
    updated_at = now();
end;
$$;

revoke all on function public.mark_dashboard_handoff_seen() from public;
grant execute on function public.mark_dashboard_handoff_seen() to authenticated, service_role;

grant select on public.dashboard_handoffs to authenticated;
grant select, insert, update, delete on public.dashboard_handoffs to service_role;

grant execute on function public.tg_dashboard_handoffs_set_updated_at_v1() to service_role;

commit;