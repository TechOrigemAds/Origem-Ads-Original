begin;

create table if not exists public.onboarding_insights (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  headline text not null,
  summary text not null,
  next_action text not null,
  confidence_level text not null default 'low',
  setup_mode_snapshot text,
  goal_snapshot text,
  integration_status_snapshot text,
  sync_status_snapshot text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id)
);

alter table public.onboarding_insights
  add column if not exists tenant_id uuid,
  add column if not exists headline text,
  add column if not exists summary text,
  add column if not exists next_action text,
  add column if not exists confidence_level text default 'low',
  add column if not exists setup_mode_snapshot text,
  add column if not exists goal_snapshot text,
  add column if not exists integration_status_snapshot text,
  add column if not exists sync_status_snapshot text,
  add column if not exists created_at timestamptz default now(),
  add column if not exists updated_at timestamptz default now();

update public.onboarding_insights
set
  headline = coalesce(nullif(headline, ''), 'Origem Ads preparou sua leitura inicial.'),
  summary = coalesce(nullif(summary, ''), 'Seu onboarding foi concluido e o contexto inicial ja esta disponivel.'),
  next_action = coalesce(nullif(next_action, ''), 'Abra o dashboard para revisar os proximos passos.'),
  confidence_level = coalesce(nullif(confidence_level, ''), 'low'),
  created_at = coalesce(created_at, now()),
  updated_at = coalesce(updated_at, now())
where
  headline is null
  or headline = ''
  or summary is null
  or summary = ''
  or next_action is null
  or next_action = ''
  or confidence_level is null
  or confidence_level = ''
  or created_at is null
  or updated_at is null;

alter table public.onboarding_insights
  alter column tenant_id set not null,
  alter column headline set not null,
  alter column summary set not null,
  alter column next_action set not null,
  alter column confidence_level set not null,
  alter column confidence_level set default 'low',
  alter column created_at set not null,
  alter column created_at set default now(),
  alter column updated_at set not null,
  alter column updated_at set default now();

create index if not exists idx_onboarding_insights_tenant
  on public.onboarding_insights(tenant_id);

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'onboarding_insights_confidence_check'
      and conrelid = 'public.onboarding_insights'::regclass
  ) then
    alter table public.onboarding_insights
      add constraint onboarding_insights_confidence_check
      check (confidence_level in ('low', 'medium', 'high'));
  end if;
end
$$;

create or replace function public.tg_onboarding_insights_set_updated_at_v1()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_onboarding_insights_set_updated_at_v1
  on public.onboarding_insights;

create trigger trg_onboarding_insights_set_updated_at_v1
before update on public.onboarding_insights
for each row
execute function public.tg_onboarding_insights_set_updated_at_v1();

alter table public.onboarding_insights enable row level security;
alter table public.onboarding_insights force row level security;

drop policy if exists onboarding_insights_tenant_select
  on public.onboarding_insights;
create policy onboarding_insights_tenant_select
  on public.onboarding_insights
  for select
  to authenticated
  using (public.is_tenant_member(tenant_id));

drop policy if exists onboarding_insights_tenant_insert
  on public.onboarding_insights;
create policy onboarding_insights_tenant_insert
  on public.onboarding_insights
  for insert
  to authenticated
  with check (public.is_tenant_member(tenant_id));

drop policy if exists onboarding_insights_tenant_update
  on public.onboarding_insights;
create policy onboarding_insights_tenant_update
  on public.onboarding_insights
  for update
  to authenticated
  using (public.is_tenant_member(tenant_id))
  with check (public.is_tenant_member(tenant_id));

drop policy if exists onboarding_insights_service_role_all
  on public.onboarding_insights;
create policy onboarding_insights_service_role_all
  on public.onboarding_insights
  for all
  to service_role
  using (true)
  with check (true);

create or replace function public.save_onboarding_insight(
  p_headline text,
  p_summary text,
  p_next_action text,
  p_confidence_level text,
  p_setup_mode_snapshot text default null,
  p_goal_snapshot text default null,
  p_integration_status_snapshot text default null,
  p_sync_status_snapshot text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_tenant uuid;
  v_confidence text;
begin
  v_tenant := public.get_user_tenant();

  if v_tenant is null then
    raise exception 'tenant_not_found';
  end if;

  v_confidence := lower(coalesce(nullif(btrim(p_confidence_level), ''), 'low'));

  if v_confidence not in ('low', 'medium', 'high') then
    raise exception 'invalid_confidence_level';
  end if;

  insert into public.onboarding_insights (
    tenant_id,
    headline,
    summary,
    next_action,
    confidence_level,
    setup_mode_snapshot,
    goal_snapshot,
    integration_status_snapshot,
    sync_status_snapshot,
    updated_at
  )
  values (
    v_tenant,
    coalesce(nullif(btrim(p_headline), ''), 'Origem Ads preparou sua leitura inicial.'),
    coalesce(nullif(btrim(p_summary), ''), 'Seu onboarding foi concluido e o contexto inicial ja esta disponivel.'),
    coalesce(nullif(btrim(p_next_action), ''), 'Abra o dashboard para revisar os proximos passos.'),
    v_confidence,
    p_setup_mode_snapshot,
    p_goal_snapshot,
    p_integration_status_snapshot,
    p_sync_status_snapshot,
    now()
  )
  on conflict (tenant_id)
  do update set
    headline = excluded.headline,
    summary = excluded.summary,
    next_action = excluded.next_action,
    confidence_level = excluded.confidence_level,
    setup_mode_snapshot = excluded.setup_mode_snapshot,
    goal_snapshot = excluded.goal_snapshot,
    integration_status_snapshot = excluded.integration_status_snapshot,
    sync_status_snapshot = excluded.sync_status_snapshot,
    updated_at = now();
end;
$$;

revoke all on function public.save_onboarding_insight(text, text, text, text, text, text, text, text) from public;
grant execute on function public.save_onboarding_insight(text, text, text, text, text, text, text, text) to authenticated, service_role;

grant select on public.onboarding_insights to authenticated;
grant select, insert, update, delete on public.onboarding_insights to service_role;

grant execute on function public.tg_onboarding_insights_set_updated_at_v1() to service_role;

commit;