begin;

create table if not exists public.decision_outcome_evaluations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  decision_outcome_id uuid references public.decision_outcomes(id) on delete set null,
  ad_id text,
  campaign_id text,
  action_type text,
  baseline_roas numeric,
  baseline_profit numeric,
  current_roas numeric,
  current_profit numeric,
  delta_roas numeric,
  delta_profit numeric,
  evaluation_window text,
  source text default 'outcome_evaluator',
  created_at timestamptz default now()
);

alter table public.decision_outcome_evaluations
  add column if not exists tenant_id uuid references public.tenants(id) on delete cascade,
  add column if not exists decision_outcome_id uuid references public.decision_outcomes(id) on delete set null,
  add column if not exists ad_id text,
  add column if not exists campaign_id text,
  add column if not exists action_type text,
  add column if not exists baseline_roas numeric,
  add column if not exists baseline_profit numeric,
  add column if not exists current_roas numeric,
  add column if not exists current_profit numeric,
  add column if not exists delta_roas numeric,
  add column if not exists delta_profit numeric,
  add column if not exists evaluation_window text,
  add column if not exists source text default 'outcome_evaluator',
  add column if not exists created_at timestamptz default now();

create index if not exists idx_outcome_eval_tenant
  on public.decision_outcome_evaluations(tenant_id);

create index if not exists idx_outcome_eval_action
  on public.decision_outcome_evaluations(action_type);

create unique index if not exists idx_outcome_eval_unique_window
  on public.decision_outcome_evaluations(decision_outcome_id, evaluation_window);

alter table public.decision_outcome_evaluations enable row level security;
alter table public.decision_outcome_evaluations force row level security;

drop policy if exists decision_outcome_evaluations_select
  on public.decision_outcome_evaluations;
create policy decision_outcome_evaluations_select
  on public.decision_outcome_evaluations
  for select
  to authenticated
  using (public.is_tenant_member(tenant_id));

drop policy if exists decision_outcome_evaluations_insert
  on public.decision_outcome_evaluations;
create policy decision_outcome_evaluations_insert
  on public.decision_outcome_evaluations
  for insert
  to authenticated
  with check (public.is_tenant_member(tenant_id));

create or replace function public.evaluate_decision_outcomes()
returns integer
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_evaluated integer := 0;
begin
  with candidates as (
    select
      o.id as decision_outcome_id,
      o.tenant_id,
      o.ad_id,
      o.campaign_id,
      o.action_type,
      o.roas_snapshot as baseline_roas,
      o.profit_snapshot as baseline_profit
    from public.decision_outcomes o
    where o.created_at < now() - interval '24 hours'
      and not exists (
        select 1
        from public.decision_outcome_evaluations e
        where e.decision_outcome_id = o.id
          and e.evaluation_window = '24h'
      )
  ),
  enriched as (
    select
      c.*,
      case
        when m.spend is null then null
        when m.spend = 0 then 0
        else m.revenue / m.spend
      end as current_roas,
      case
        when m.revenue is null or m.spend is null then null
        else m.revenue - m.spend
      end as current_profit
    from candidates c
    left join lateral (
      select d.revenue, d.spend
      from public.ad_metrics_daily d
      where d.tenant_id = c.tenant_id
        and c.ad_id is not null
        and btrim(c.ad_id) <> ''
        and d.ad_id::text = c.ad_id
      order by d.date desc
      limit 1
    ) m on true
  ),
  inserted as (
    insert into public.decision_outcome_evaluations (
      tenant_id,
      decision_outcome_id,
      ad_id,
      campaign_id,
      action_type,
      baseline_roas,
      baseline_profit,
      current_roas,
      current_profit,
      delta_roas,
      delta_profit,
      evaluation_window,
      source,
      created_at
    )
    select
      e.tenant_id,
      e.decision_outcome_id,
      e.ad_id,
      e.campaign_id,
      e.action_type,
      e.baseline_roas,
      e.baseline_profit,
      e.current_roas,
      e.current_profit,
      case
        when e.current_roas is null or e.baseline_roas is null then null
        else e.current_roas - e.baseline_roas
      end as delta_roas,
      case
        when e.current_profit is null or e.baseline_profit is null then null
        else e.current_profit - e.baseline_profit
      end as delta_profit,
      '24h',
      'outcome_evaluator',
      now()
    from enriched e
    returning 1
  )
  select count(*) into v_evaluated from inserted;

  return v_evaluated;
end;
$$;

create or replace function public.run_decision_outcome_evaluation()
returns integer
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  return public.evaluate_decision_outcomes();
end;
$$;

revoke all on function public.evaluate_decision_outcomes() from public;
grant execute on function public.evaluate_decision_outcomes() to authenticated, service_role;

revoke all on function public.run_decision_outcome_evaluation() from public;
grant execute on function public.run_decision_outcome_evaluation() to authenticated, service_role;

grant select on public.decision_outcome_evaluations to authenticated;
grant select, insert, update, delete on public.decision_outcome_evaluations to service_role;

commit;
