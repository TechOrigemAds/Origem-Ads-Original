begin;

create table if not exists public.decision_recommendation_rankings (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  action_type text,
  evaluation_window text,
  confidence_score numeric,
  avg_delta_profit numeric,
  ranking_score numeric,
  created_at timestamptz not null default now()
);

alter table public.decision_recommendation_rankings
  add column if not exists id uuid default gen_random_uuid(),
  add column if not exists tenant_id uuid,
  add column if not exists action_type text,
  add column if not exists evaluation_window text,
  add column if not exists confidence_score numeric,
  add column if not exists avg_delta_profit numeric,
  add column if not exists ranking_score numeric,
  add column if not exists created_at timestamptz default now();

alter table public.decision_recommendation_rankings
  alter column tenant_id set not null,
  alter column created_at set not null;

create index if not exists idx_recommendation_rankings_tenant
  on public.decision_recommendation_rankings (tenant_id);

create index if not exists idx_recommendation_rankings_action
  on public.decision_recommendation_rankings (action_type);

create unique index if not exists idx_recommendation_rankings_unique
  on public.decision_recommendation_rankings (tenant_id, action_type, evaluation_window);

alter table public.decision_recommendation_rankings enable row level security;
alter table public.decision_recommendation_rankings force row level security;

drop policy if exists decision_recommendation_rankings_select on public.decision_recommendation_rankings;
create policy decision_recommendation_rankings_select
on public.decision_recommendation_rankings
for select
to authenticated
using (public.is_tenant_member(tenant_id));

drop policy if exists decision_recommendation_rankings_insert on public.decision_recommendation_rankings;
create policy decision_recommendation_rankings_insert
on public.decision_recommendation_rankings
for insert
to authenticated
with check (public.is_tenant_member(tenant_id));

create or replace function public.compute_recommendation_rankings()
returns integer
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_processed integer := 0;
  v_confidence_exists boolean := to_regclass('public.decision_confidence_scores') is not null;
  v_reinforcement_exists boolean := to_regclass('public.decision_reinforcement_stats') is not null;
begin
  if not v_confidence_exists or not v_reinforcement_exists then
    return 0;
  end if;

  with source_rows as (
    select
      c.tenant_id,
      c.action_type,
      c.evaluation_window,
      c.confidence_score,
      r.avg_delta_profit,
      coalesce(c.confidence_score, 0) * coalesce(r.avg_delta_profit, 0) as ranking_score
    from public.decision_confidence_scores c
    join public.decision_reinforcement_stats r
      on r.tenant_id = c.tenant_id
     and r.action_type = c.action_type
     and r.evaluation_window = c.evaluation_window
  ), upserted as (
    insert into public.decision_recommendation_rankings (
      tenant_id,
      action_type,
      evaluation_window,
      confidence_score,
      avg_delta_profit,
      ranking_score,
      created_at
    )
    select
      sr.tenant_id,
      sr.action_type,
      sr.evaluation_window,
      sr.confidence_score,
      sr.avg_delta_profit,
      sr.ranking_score,
      now()
    from source_rows sr
    on conflict (tenant_id, action_type, evaluation_window)
    do update
      set confidence_score = excluded.confidence_score,
          avg_delta_profit = excluded.avg_delta_profit,
          ranking_score = excluded.ranking_score,
          created_at = now()
    returning 1
  )
  select count(*)::integer into v_processed from upserted;

  return coalesce(v_processed, 0);
end;
$$;

create or replace function public.run_recommendation_ranking()
returns integer
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  return public.compute_recommendation_rankings();
end;
$$;

revoke all on function public.compute_recommendation_rankings() from public;
revoke all on function public.run_recommendation_ranking() from public;
grant execute on function public.compute_recommendation_rankings() to authenticated, service_role;
grant execute on function public.run_recommendation_ranking() to authenticated, service_role;

commit;
