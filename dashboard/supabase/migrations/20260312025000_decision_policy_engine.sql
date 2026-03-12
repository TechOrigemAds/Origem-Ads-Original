begin;

create table if not exists public.decision_policy_engine (
  id uuid primary key default gen_random_uuid(),
  action_type text,
  evaluation_window text,
  min_confidence_required numeric,
  min_sample_size integer,
  policy_weight numeric,
  is_recommendation_enabled boolean not null default true,
  policy_source text not null default 'policy_engine',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.decision_policy_engine
  add column if not exists id uuid default gen_random_uuid(),
  add column if not exists action_type text,
  add column if not exists evaluation_window text,
  add column if not exists min_confidence_required numeric,
  add column if not exists min_sample_size integer,
  add column if not exists policy_weight numeric,
  add column if not exists is_recommendation_enabled boolean default true,
  add column if not exists policy_source text default 'policy_engine',
  add column if not exists created_at timestamptz default now(),
  add column if not exists updated_at timestamptz default now();

alter table public.decision_policy_engine
  alter column is_recommendation_enabled set not null,
  alter column policy_source set not null,
  alter column created_at set not null,
  alter column updated_at set not null;

create index if not exists idx_decision_policy_action
  on public.decision_policy_engine (action_type);

create index if not exists idx_decision_policy_window
  on public.decision_policy_engine (evaluation_window);

create unique index if not exists idx_decision_policy_unique
  on public.decision_policy_engine (action_type, evaluation_window);

alter table public.decision_policy_engine enable row level security;
alter table public.decision_policy_engine force row level security;

drop policy if exists decision_policy_engine_select on public.decision_policy_engine;
create policy decision_policy_engine_select
on public.decision_policy_engine
for select
to authenticated
using (true);

drop policy if exists decision_policy_engine_insert on public.decision_policy_engine;
create policy decision_policy_engine_insert
on public.decision_policy_engine
for insert
to authenticated
with check (true);

create or replace function public.tg_set_decision_policy_engine_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_decision_policy_engine_updated_at on public.decision_policy_engine;
create trigger trg_decision_policy_engine_updated_at
before update on public.decision_policy_engine
for each row execute function public.tg_set_decision_policy_engine_updated_at();

create or replace function public.update_decision_policy()
returns integer
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_processed integer := 0;
  v_confidence_exists boolean := to_regclass('public.decision_confidence_scores') is not null;
  v_global_exists boolean := to_regclass('public.global_decision_stats') is not null;
begin
  if not v_confidence_exists or not v_global_exists then
    return 0;
  end if;

  with confidence_agg as (
    select
      c.action_type,
      c.evaluation_window,
      avg(c.confidence_score)::numeric as confidence_score,
      sum(coalesce(c.sample_size, 0))::integer as sample_size
    from public.decision_confidence_scores c
    group by c.action_type, c.evaluation_window
  ), source_rows as (
    select
      ca.action_type,
      ca.evaluation_window,
      coalesce(ca.confidence_score, 0) as min_confidence_required,
      coalesce(ca.sample_size, 0) as min_sample_size,
      coalesce(ca.confidence_score, 0) * coalesce(gs.global_success_rate, 0) as policy_weight,
      (
        coalesce(ca.confidence_score, 0) >= 0.2
        and coalesce(ca.sample_size, 0) >= 3
        and coalesce(gs.global_success_rate, 0) >= 0.3
      ) as is_recommendation_enabled,
      'policy_engine'::text as policy_source
    from confidence_agg ca
    join public.global_decision_stats gs
      on gs.action_type = ca.action_type
     and gs.evaluation_window = ca.evaluation_window
  ), upserted as (
    insert into public.decision_policy_engine (
      action_type,
      evaluation_window,
      min_confidence_required,
      min_sample_size,
      policy_weight,
      is_recommendation_enabled,
      policy_source,
      created_at,
      updated_at
    )
    select
      sr.action_type,
      sr.evaluation_window,
      sr.min_confidence_required,
      sr.min_sample_size,
      sr.policy_weight,
      sr.is_recommendation_enabled,
      sr.policy_source,
      now(),
      now()
    from source_rows sr
    on conflict (action_type, evaluation_window)
    do update
      set min_confidence_required = excluded.min_confidence_required,
          min_sample_size = excluded.min_sample_size,
          policy_weight = excluded.policy_weight,
          is_recommendation_enabled = excluded.is_recommendation_enabled,
          policy_source = excluded.policy_source,
          updated_at = now(),
          created_at = now()
    returning 1
  )
  select count(*)::integer into v_processed from upserted;

  return coalesce(v_processed, 0);
end;
$$;

create or replace function public.run_policy_update()
returns integer
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  return public.update_decision_policy();
end;
$$;

revoke all on function public.update_decision_policy() from public;
revoke all on function public.run_policy_update() from public;
grant execute on function public.update_decision_policy() to authenticated, service_role;
grant execute on function public.run_policy_update() to authenticated, service_role;

commit;
