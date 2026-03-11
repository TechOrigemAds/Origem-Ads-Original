begin;

create table if not exists public.onboarding_sync_runs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  sync_mode text not null default 'assisted',
  sync_status text not null default 'queued',
  confidence_level text not null default 'low',
  sync_summary jsonb not null default '{}'::jsonb,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id)
);

alter table public.onboarding_sync_runs
  add column if not exists tenant_id uuid,
  add column if not exists sync_mode text default 'assisted',
  add column if not exists sync_status text default 'queued',
  add column if not exists confidence_level text default 'low',
  add column if not exists sync_summary jsonb default '{}'::jsonb,
  add column if not exists started_at timestamptz,
  add column if not exists completed_at timestamptz,
  add column if not exists created_at timestamptz default now(),
  add column if not exists updated_at timestamptz default now();

update public.onboarding_sync_runs
set
  sync_mode = coalesce(nullif(sync_mode, ''), 'assisted'),
  sync_status = coalesce(nullif(sync_status, ''), 'queued'),
  confidence_level = coalesce(nullif(confidence_level, ''), 'low'),
  sync_summary = coalesce(sync_summary, '{}'::jsonb),
  created_at = coalesce(created_at, now()),
  updated_at = coalesce(updated_at, now())
where
  sync_mode is null
  or sync_mode = ''
  or sync_status is null
  or sync_status = ''
  or confidence_level is null
  or confidence_level = ''
  or sync_summary is null
  or created_at is null
  or updated_at is null;

alter table public.onboarding_sync_runs
  alter column tenant_id set not null,
  alter column sync_mode set not null,
  alter column sync_mode set default 'assisted',
  alter column sync_status set not null,
  alter column sync_status set default 'queued',
  alter column confidence_level set not null,
  alter column confidence_level set default 'low',
  alter column sync_summary set not null,
  alter column sync_summary set default '{}'::jsonb,
  alter column created_at set not null,
  alter column created_at set default now(),
  alter column updated_at set not null,
  alter column updated_at set default now();

create index if not exists idx_onboarding_sync_runs_tenant
  on public.onboarding_sync_runs(tenant_id);

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'onboarding_sync_runs_mode_check'
      and conrelid = 'public.onboarding_sync_runs'::regclass
  ) then
    alter table public.onboarding_sync_runs
      add constraint onboarding_sync_runs_mode_check
      check (sync_mode in ('assisted', 'guided', 'accelerated'));
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'onboarding_sync_runs_status_check'
      and conrelid = 'public.onboarding_sync_runs'::regclass
  ) then
    alter table public.onboarding_sync_runs
      add constraint onboarding_sync_runs_status_check
      check (sync_status in ('queued', 'running', 'completed'));
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'onboarding_sync_runs_confidence_check'
      and conrelid = 'public.onboarding_sync_runs'::regclass
  ) then
    alter table public.onboarding_sync_runs
      add constraint onboarding_sync_runs_confidence_check
      check (confidence_level in ('low', 'medium', 'high'));
  end if;
end
$$;

create or replace function public.tg_onboarding_sync_runs_set_updated_at_v1()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_onboarding_sync_runs_set_updated_at_v1
  on public.onboarding_sync_runs;

create trigger trg_onboarding_sync_runs_set_updated_at_v1
before update on public.onboarding_sync_runs
for each row
execute function public.tg_onboarding_sync_runs_set_updated_at_v1();

alter table public.onboarding_sync_runs enable row level security;
alter table public.onboarding_sync_runs force row level security;

drop policy if exists onboarding_sync_runs_tenant_select
  on public.onboarding_sync_runs;
create policy onboarding_sync_runs_tenant_select
  on public.onboarding_sync_runs
  for select
  to authenticated
  using (public.is_tenant_member(tenant_id));

drop policy if exists onboarding_sync_runs_tenant_insert
  on public.onboarding_sync_runs;
create policy onboarding_sync_runs_tenant_insert
  on public.onboarding_sync_runs
  for insert
  to authenticated
  with check (public.is_tenant_member(tenant_id));

drop policy if exists onboarding_sync_runs_tenant_update
  on public.onboarding_sync_runs;
create policy onboarding_sync_runs_tenant_update
  on public.onboarding_sync_runs
  for update
  to authenticated
  using (public.is_tenant_member(tenant_id))
  with check (public.is_tenant_member(tenant_id));

drop policy if exists onboarding_sync_runs_service_role_all
  on public.onboarding_sync_runs;
create policy onboarding_sync_runs_service_role_all
  on public.onboarding_sync_runs
  for all
  to service_role
  using (true)
  with check (true);

create or replace function public.start_onboarding_sync(
  p_sync_mode text,
  p_confidence_level text,
  p_sync_summary jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_tenant uuid;
  v_mode text;
  v_confidence text;
begin
  v_tenant := public.get_user_tenant();

  if v_tenant is null then
    raise exception 'tenant_not_found';
  end if;

  v_mode := lower(coalesce(nullif(btrim(p_sync_mode), ''), 'assisted'));
  v_confidence := lower(coalesce(nullif(btrim(p_confidence_level), ''), 'low'));

  if v_mode not in ('assisted', 'guided', 'accelerated') then
    raise exception 'invalid_sync_mode';
  end if;

  if v_confidence not in ('low', 'medium', 'high') then
    raise exception 'invalid_confidence_level';
  end if;

  insert into public.onboarding_sync_runs (
    tenant_id,
    sync_mode,
    sync_status,
    confidence_level,
    sync_summary,
    started_at,
    completed_at,
    updated_at
  )
  values (
    v_tenant,
    v_mode,
    'completed',
    v_confidence,
    coalesce(p_sync_summary, '{}'::jsonb),
    now(),
    now(),
    now()
  )
  on conflict (tenant_id)
  do update set
    sync_mode = excluded.sync_mode,
    sync_status = excluded.sync_status,
    confidence_level = excluded.confidence_level,
    sync_summary = excluded.sync_summary,
    started_at = excluded.started_at,
    completed_at = excluded.completed_at,
    updated_at = now();
end;
$$;

revoke all on function public.start_onboarding_sync(text, text, jsonb) from public;
grant execute on function public.start_onboarding_sync(text, text, jsonb) to authenticated, service_role;

grant select on public.onboarding_sync_runs to authenticated;
grant select, insert, update, delete on public.onboarding_sync_runs to service_role;

grant execute on function public.tg_onboarding_sync_runs_set_updated_at_v1() to service_role;

commit;