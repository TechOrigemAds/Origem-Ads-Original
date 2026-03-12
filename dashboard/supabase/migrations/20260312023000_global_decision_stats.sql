begin;

create table if not exists public.global_decision_stats (
  id uuid primary key default gen_random_uuid(),
  action_type text,
  evaluation_window text,
  global_success_rate numeric,
  global_avg_delta_profit numeric,
  global_avg_delta_roas numeric,
  sample_size integer,
  stat_source text not null default 'global_learning',
  created_at timestamptz not null default now()
);

alter table public.global_decision_stats
  add column if not exists id uuid default gen_random_uuid(),
  add column if not exists action_type text,
  add column if not exists evaluation_window text,
  add column if not exists global_success_rate numeric,
  add column if not exists global_avg_delta_profit numeric,
  add column if not exists global_avg_delta_roas numeric,
  add column if not exists sample_size integer,
  add column if not exists stat_source text default 'global_learning',
  add column if not exists created_at timestamptz default now();

alter table public.global_decision_stats
  alter column stat_source set not null,
  alter column created_at set not null;

create index if not exists idx_global_decision_stats_action
  on public.global_decision_stats (action_type);

create index if not exists idx_global_decision_stats_window
  on public.global_decision_stats (evaluation_window);

create unique index if not exists idx_global_decision_stats_unique
  on public.global_decision_stats (action_type, evaluation_window);

alter table public.global_decision_stats enable row level security;
alter table public.global_decision_stats force row level security;

drop policy if exists global_decision_stats_select on public.global_decision_stats;
create policy global_decision_stats_select
on public.global_decision_stats
for select
to authenticated
using (true);

drop policy if exists global_decision_stats_insert on public.global_decision_stats;
create policy global_decision_stats_insert
on public.global_decision_stats
for insert
to authenticated
with check (true);

create or replace function public.compute_global_decision_stats()
returns integer
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_processed integer := 0;
  v_source_exists boolean := to_regclass('public.decision_outcome_evaluations') is not null;
begin
  if not v_source_exists then
    return 0;
  end if;

  with aggregated as (
    select
      doe.action_type,
      doe.evaluation_window,
      count(*)::integer as sample_size,
      (count(*) filter (where coalesce(doe.delta_profit, 0) > 0)::numeric / nullif(count(*), 0)::numeric) as global_success_rate,
      avg(doe.delta_profit)::numeric as global_avg_delta_profit,
      avg(doe.delta_roas)::numeric as global_avg_delta_roas,
      'global_learning'::text as stat_source
    from public.decision_outcome_evaluations doe
    group by doe.action_type, doe.evaluation_window
  ), upserted as (
    insert into public.global_decision_stats (
      action_type,
      evaluation_window,
      global_success_rate,
      global_avg_delta_profit,
      global_avg_delta_roas,
      sample_size,
      stat_source,
      created_at
    )
    select
      a.action_type,
      a.evaluation_window,
      a.global_success_rate,
      a.global_avg_delta_profit,
      a.global_avg_delta_roas,
      a.sample_size,
      a.stat_source,
      now()
    from aggregated a
    on conflict (action_type, evaluation_window)
    do update
      set global_success_rate = excluded.global_success_rate,
          global_avg_delta_profit = excluded.global_avg_delta_profit,
          global_avg_delta_roas = excluded.global_avg_delta_roas,
          sample_size = excluded.sample_size,
          stat_source = excluded.stat_source,
          created_at = now()
    returning 1
  )
  select count(*)::integer into v_processed from upserted;

  return coalesce(v_processed, 0);
end;
$$;

create or replace function public.run_global_decision_stats()
returns integer
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  return public.compute_global_decision_stats();
end;
$$;

revoke all on function public.compute_global_decision_stats() from public;
revoke all on function public.run_global_decision_stats() from public;
grant execute on function public.compute_global_decision_stats() to authenticated, service_role;
grant execute on function public.run_global_decision_stats() to authenticated, service_role;

commit;
