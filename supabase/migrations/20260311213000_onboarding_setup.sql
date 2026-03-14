begin;

create table if not exists public.onboarding_setups (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  setup_mode text not null default 'assisted',
  recommended_actions jsonb not null default '[]'::jsonb,
  goal_snapshot text,
  integration_status_snapshot text,
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id)
);

alter table public.onboarding_setups
  add column if not exists tenant_id uuid,
  add column if not exists setup_mode text default 'assisted',
  add column if not exists recommended_actions jsonb default '[]'::jsonb,
  add column if not exists goal_snapshot text,
  add column if not exists integration_status_snapshot text,
  add column if not exists confirmed_at timestamptz,
  add column if not exists created_at timestamptz default now(),
  add column if not exists updated_at timestamptz default now();

update public.onboarding_setups
set
  setup_mode = coalesce(nullif(setup_mode, ''), 'assisted'),
  recommended_actions = coalesce(recommended_actions, '[]'::jsonb),
  created_at = coalesce(created_at, now()),
  updated_at = coalesce(updated_at, now())
where
  setup_mode is null
  or setup_mode = ''
  or recommended_actions is null
  or created_at is null
  or updated_at is null;

alter table public.onboarding_setups
  alter column tenant_id set not null,
  alter column setup_mode set not null,
  alter column setup_mode set default 'assisted',
  alter column recommended_actions set not null,
  alter column recommended_actions set default '[]'::jsonb,
  alter column created_at set not null,
  alter column created_at set default now(),
  alter column updated_at set not null,
  alter column updated_at set default now();

create index if not exists idx_onboarding_setups_tenant
  on public.onboarding_setups(tenant_id);

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'onboarding_setups_mode_check'
      and conrelid = 'public.onboarding_setups'::regclass
  ) then
    alter table public.onboarding_setups
      add constraint onboarding_setups_mode_check
      check (setup_mode in ('assisted', 'guided', 'accelerated'));
  end if;
end
$$;

create or replace function public.tg_onboarding_setups_set_updated_at_v1()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_onboarding_setups_set_updated_at_v1
  on public.onboarding_setups;

create trigger trg_onboarding_setups_set_updated_at_v1
before update on public.onboarding_setups
for each row
execute function public.tg_onboarding_setups_set_updated_at_v1();

alter table public.onboarding_setups enable row level security;
alter table public.onboarding_setups force row level security;

drop policy if exists onboarding_setups_tenant_select
  on public.onboarding_setups;
create policy onboarding_setups_tenant_select
  on public.onboarding_setups
  for select
  to authenticated
  using (public.is_tenant_member(tenant_id));

drop policy if exists onboarding_setups_tenant_insert
  on public.onboarding_setups;
create policy onboarding_setups_tenant_insert
  on public.onboarding_setups
  for insert
  to authenticated
  with check (public.is_tenant_member(tenant_id));

drop policy if exists onboarding_setups_tenant_update
  on public.onboarding_setups;
create policy onboarding_setups_tenant_update
  on public.onboarding_setups
  for update
  to authenticated
  using (public.is_tenant_member(tenant_id))
  with check (public.is_tenant_member(tenant_id));

drop policy if exists onboarding_setups_service_role_all
  on public.onboarding_setups;
create policy onboarding_setups_service_role_all
  on public.onboarding_setups
  for all
  to service_role
  using (true)
  with check (true);

create or replace function public.save_onboarding_setup(
  p_setup_mode text,
  p_recommended_actions jsonb,
  p_goal_snapshot text default null,
  p_integration_status_snapshot text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_tenant uuid;
  v_mode text;
begin
  v_tenant := public.get_user_tenant();

  if v_tenant is null then
    raise exception 'tenant_not_found';
  end if;

  v_mode := lower(coalesce(nullif(btrim(p_setup_mode), ''), 'assisted'));

  if v_mode not in ('assisted', 'guided', 'accelerated') then
    raise exception 'invalid_setup_mode';
  end if;

  insert into public.onboarding_setups (
    tenant_id,
    setup_mode,
    recommended_actions,
    goal_snapshot,
    integration_status_snapshot,
    confirmed_at,
    updated_at
  )
  values (
    v_tenant,
    v_mode,
    coalesce(p_recommended_actions, '[]'::jsonb),
    p_goal_snapshot,
    p_integration_status_snapshot,
    now(),
    now()
  )
  on conflict (tenant_id)
  do update set
    setup_mode = excluded.setup_mode,
    recommended_actions = excluded.recommended_actions,
    goal_snapshot = excluded.goal_snapshot,
    integration_status_snapshot = excluded.integration_status_snapshot,
    confirmed_at = now(),
    updated_at = now();
end;
$$;

revoke all on function public.save_onboarding_setup(text, jsonb, text, text) from public;
grant execute on function public.save_onboarding_setup(text, jsonb, text, text) to authenticated, service_role;

grant select on public.onboarding_setups to authenticated;
grant select, insert, update, delete on public.onboarding_setups to service_role;

grant execute on function public.tg_onboarding_setups_set_updated_at_v1() to service_role;

commit;