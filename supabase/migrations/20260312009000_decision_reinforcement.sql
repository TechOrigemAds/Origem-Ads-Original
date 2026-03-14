begin;

create table if not exists public.decision_reinforcement_stats (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  action_type text,
  evaluation_window text,
  total_decisions integer,
  successful_decisions integer,
  failed_decisions integer,
  success_rate numeric,
  avg_delta_roas numeric,
  avg_delta_profit numeric,
  created_at timestamptz default now()
);

alter table public.decision_reinforcement_stats
  add column if not exists tenant_id uuid references public.tenants(id) on delete cascade,
  add column if not exists action_type text,
  add column if not exists evaluation_window text,
  add column if not exists total_decisions integer,
  add column if not exists successful_decisions integer,
  add column if not exists failed_decisions integer,
  add column if not exists success_rate numeric,
  add column if not exists avg_delta_roas numeric,
  add column if not exists avg_delta_profit numeric,
  add column if not exists created_at timestamptz default now();

create index if not exists idx_reinforcement_tenant
  on public.decision_reinforcement_stats(tenant_id);

create index if not exists idx_reinforcement_action
  on public.decision_reinforcement_stats(action_type);

alter table public.decision_reinforcement_stats enable row level security;
alter table public.decision_reinforcement_stats force row level security;

drop policy if exists decision_reinforcement_stats_select
  on public.decision_reinforcement_stats;
create policy decision_reinforcement_stats_select
  on public.decision_reinforcement_stats
  for select
  to authenticated
  using (public.is_tenant_member(tenant_id));

drop policy if exists decision_reinforcement_stats_insert
  on public.decision_reinforcement_stats;
create policy decision_reinforcement_stats_insert
  on public.decision_reinforcement_stats
  for insert
  to authenticated
  with check (public.is_tenant_member(tenant_id));

create or replace function public.compute_decision_reinforcement()
returns integer
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_processed integer := 0;
begin
  with grouped as (
    select
      e.tenant_id,
      e.action_type,
      e.evaluation_window,
      count(*)::integer as total_decisions,
      count(*) filter (where e.delta_profit > 0)::integer as successful_decisions,
      count(*) filter (where e.delta_profit <= 0)::integer as failed_decisions,
      case
        when count(*) = 0 then 0
        else (count(*) filter (where e.delta_profit > 0))::numeric / count(*)::numeric
      end as success_rate,
      avg(e.delta_roas) as avg_delta_roas,
      avg(e.delta_profit) as avg_delta_profit
    from public.decision_outcome_evaluations e
    group by e.tenant_id, e.action_type, e.evaluation_window
  ),
  inserted as (
    insert into public.decision_reinforcement_stats (
      tenant_id,
      action_type,
      evaluation_window,
      total_decisions,
      successful_decisions,
      failed_decisions,
      success_rate,
      avg_delta_roas,
      avg_delta_profit,
      created_at
    )
    select
      g.tenant_id,
      g.action_type,
      g.evaluation_window,
      g.total_decisions,
      g.successful_decisions,
      g.failed_decisions,
      g.success_rate,
      g.avg_delta_roas,
      g.avg_delta_profit,
      now()
    from grouped g
    returning 1
  )
  select count(*) into v_processed from inserted;

  return v_processed;
end;
$$;

create or replace function public.run_decision_reinforcement()
returns integer
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  return public.compute_decision_reinforcement();
end;
$$;

revoke all on function public.compute_decision_reinforcement() from public;
grant execute on function public.compute_decision_reinforcement() to authenticated, service_role;

revoke all on function public.run_decision_reinforcement() from public;
grant execute on function public.run_decision_reinforcement() to authenticated, service_role;

grant select on public.decision_reinforcement_stats to authenticated;
grant select, insert, update, delete on public.decision_reinforcement_stats to service_role;

commit;
