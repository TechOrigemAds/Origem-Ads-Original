begin;

create table if not exists public.decision_recommendation_weights (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  action_type text,
  evaluation_window text,
  base_weight numeric,
  adaptive_weight numeric,
  confidence_score numeric,
  avg_delta_profit numeric,
  last_updated timestamptz not null default now(),
  created_at timestamptz not null default now()
);

alter table public.decision_recommendation_weights
  add column if not exists id uuid default gen_random_uuid(),
  add column if not exists tenant_id uuid,
  add column if not exists action_type text,
  add column if not exists evaluation_window text,
  add column if not exists base_weight numeric,
  add column if not exists adaptive_weight numeric,
  add column if not exists confidence_score numeric,
  add column if not exists avg_delta_profit numeric,
  add column if not exists last_updated timestamptz default now(),
  add column if not exists created_at timestamptz default now();

alter table public.decision_recommendation_weights
  alter column tenant_id set not null,
  alter column last_updated set not null,
  alter column created_at set not null;

create index if not exists idx_recommendation_weights_tenant
  on public.decision_recommendation_weights (tenant_id);

create index if not exists idx_recommendation_weights_action
  on public.decision_recommendation_weights (action_type);

create unique index if not exists idx_recommendation_weights_unique
  on public.decision_recommendation_weights (tenant_id, action_type, evaluation_window);

alter table public.decision_recommendation_weights enable row level security;
alter table public.decision_recommendation_weights force row level security;

drop policy if exists decision_recommendation_weights_select on public.decision_recommendation_weights;
create policy decision_recommendation_weights_select
on public.decision_recommendation_weights
for select
to authenticated
using (public.is_tenant_member(tenant_id));

drop policy if exists decision_recommendation_weights_insert on public.decision_recommendation_weights;
create policy decision_recommendation_weights_insert
on public.decision_recommendation_weights
for insert
to authenticated
with check (public.is_tenant_member(tenant_id));

create or replace function public.update_recommendation_weights()
returns integer
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_processed integer := 0;
  v_source_exists boolean := to_regclass('public.decision_recommendation_rankings') is not null;
begin
  if not v_source_exists then
    return 0;
  end if;

  with source_rows as (
    select
      r.tenant_id,
      r.action_type,
      r.evaluation_window,
      1::numeric as base_weight,
      coalesce(1::numeric, 1) * coalesce(r.confidence_score, 0) as adaptive_weight,
      r.confidence_score,
      r.avg_delta_profit
    from public.decision_recommendation_rankings r
  ), upserted as (
    insert into public.decision_recommendation_weights (
      tenant_id,
      action_type,
      evaluation_window,
      base_weight,
      adaptive_weight,
      confidence_score,
      avg_delta_profit,
      last_updated,
      created_at
    )
    select
      sr.tenant_id,
      sr.action_type,
      sr.evaluation_window,
      sr.base_weight,
      sr.adaptive_weight,
      sr.confidence_score,
      sr.avg_delta_profit,
      now(),
      now()
    from source_rows sr
    on conflict (tenant_id, action_type, evaluation_window)
    do update
      set base_weight = excluded.base_weight,
          adaptive_weight = excluded.adaptive_weight,
          confidence_score = excluded.confidence_score,
          avg_delta_profit = excluded.avg_delta_profit,
          last_updated = now()
    returning 1
  )
  select count(*)::integer into v_processed from upserted;

  return coalesce(v_processed, 0);
end;
$$;

create or replace function public.run_recommendation_weight_update()
returns integer
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  return public.update_recommendation_weights();
end;
$$;

revoke all on function public.update_recommendation_weights() from public;
revoke all on function public.run_recommendation_weight_update() from public;
grant execute on function public.update_recommendation_weights() to authenticated, service_role;
grant execute on function public.run_recommendation_weight_update() to authenticated, service_role;

commit;
