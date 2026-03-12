begin;

create table if not exists public.decision_feature_store (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  ad_id text,
  campaign_id text,
  roas_7d numeric,
  roas_30d numeric,
  profit_7d numeric,
  profit_30d numeric,
  spend_7d numeric,
  spend_30d numeric,
  decision_success_rate numeric,
  feature_source text not null default 'feature_store',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.decision_feature_store
  add column if not exists id uuid default gen_random_uuid(),
  add column if not exists tenant_id uuid,
  add column if not exists ad_id text,
  add column if not exists campaign_id text,
  add column if not exists roas_7d numeric,
  add column if not exists roas_30d numeric,
  add column if not exists profit_7d numeric,
  add column if not exists profit_30d numeric,
  add column if not exists spend_7d numeric,
  add column if not exists spend_30d numeric,
  add column if not exists decision_success_rate numeric,
  add column if not exists feature_source text default 'feature_store',
  add column if not exists created_at timestamptz default now(),
  add column if not exists updated_at timestamptz default now();

alter table public.decision_feature_store
  alter column tenant_id set not null,
  alter column feature_source set not null,
  alter column created_at set not null,
  alter column updated_at set not null;

create index if not exists idx_feature_store_tenant
  on public.decision_feature_store (tenant_id);

create index if not exists idx_feature_store_ad
  on public.decision_feature_store (ad_id);

create index if not exists idx_feature_store_campaign
  on public.decision_feature_store (campaign_id);

create unique index if not exists idx_feature_store_unique
  on public.decision_feature_store (tenant_id, ad_id, campaign_id);

alter table public.decision_feature_store enable row level security;
alter table public.decision_feature_store force row level security;

drop policy if exists decision_feature_store_select on public.decision_feature_store;
create policy decision_feature_store_select
on public.decision_feature_store
for select
to authenticated
using (public.is_tenant_member(tenant_id));

drop policy if exists decision_feature_store_insert on public.decision_feature_store;
create policy decision_feature_store_insert
on public.decision_feature_store
for insert
to authenticated
with check (public.is_tenant_member(tenant_id));

create or replace function public.tg_set_decision_feature_store_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_decision_feature_store_updated_at on public.decision_feature_store;
create trigger trg_decision_feature_store_updated_at
before update on public.decision_feature_store
for each row execute function public.tg_set_decision_feature_store_updated_at();

create or replace function public.compute_decision_features()
returns integer
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_processed integer := 0;
  v_ad_metrics_exists boolean := to_regclass('public.ad_metrics_daily') is not null;
  v_reinforcement_exists boolean := to_regclass('public.decision_reinforcement_stats') is not null;
begin
  if not v_ad_metrics_exists or not v_reinforcement_exists then
    return 0;
  end if;

  with performance_rollup as (
    select
      amd.tenant_id,
      amd.ad_id::text as ad_id,
      a.campaign_id::text as campaign_id,
      coalesce(sum(case when amd.date >= current_date - 6 then amd.spend else 0 end), 0)::numeric as spend_7d,
      coalesce(sum(case when amd.date >= current_date - 29 then amd.spend else 0 end), 0)::numeric as spend_30d,
      coalesce(sum(case when amd.date >= current_date - 6 then (amd.revenue - amd.spend) else 0 end), 0)::numeric as profit_7d,
      coalesce(sum(case when amd.date >= current_date - 29 then (amd.revenue - amd.spend) else 0 end), 0)::numeric as profit_30d,
      coalesce(sum(case when amd.date >= current_date - 6 then amd.revenue else 0 end), 0)::numeric as revenue_7d,
      coalesce(sum(case when amd.date >= current_date - 29 then amd.revenue else 0 end), 0)::numeric as revenue_30d
    from public.ad_metrics_daily amd
    left join public.ads a
      on a.id = amd.ad_id
     and a.tenant_id = amd.tenant_id
    group by amd.tenant_id, amd.ad_id::text, a.campaign_id::text
  ), reinforcement_rollup as (
    select
      drs.tenant_id,
      avg(drs.success_rate)::numeric as decision_success_rate
    from public.decision_reinforcement_stats drs
    group by drs.tenant_id
  ), source_rows as (
    select
      pr.tenant_id,
      pr.ad_id,
      pr.campaign_id,
      case when pr.spend_7d = 0 then 0 else pr.revenue_7d / nullif(pr.spend_7d, 0) end as roas_7d,
      case when pr.spend_30d = 0 then 0 else pr.revenue_30d / nullif(pr.spend_30d, 0) end as roas_30d,
      pr.profit_7d,
      pr.profit_30d,
      pr.spend_7d,
      pr.spend_30d,
      rr.decision_success_rate,
      'feature_store'::text as feature_source
    from performance_rollup pr
    left join reinforcement_rollup rr
      on rr.tenant_id = pr.tenant_id
  ), upserted as (
    insert into public.decision_feature_store (
      tenant_id,
      ad_id,
      campaign_id,
      roas_7d,
      roas_30d,
      profit_7d,
      profit_30d,
      spend_7d,
      spend_30d,
      decision_success_rate,
      feature_source,
      created_at,
      updated_at
    )
    select
      sr.tenant_id,
      sr.ad_id,
      sr.campaign_id,
      sr.roas_7d,
      sr.roas_30d,
      sr.profit_7d,
      sr.profit_30d,
      sr.spend_7d,
      sr.spend_30d,
      sr.decision_success_rate,
      sr.feature_source,
      now(),
      now()
    from source_rows sr
    on conflict (tenant_id, ad_id, campaign_id)
    do update
      set roas_7d = excluded.roas_7d,
          roas_30d = excluded.roas_30d,
          profit_7d = excluded.profit_7d,
          profit_30d = excluded.profit_30d,
          spend_7d = excluded.spend_7d,
          spend_30d = excluded.spend_30d,
          decision_success_rate = excluded.decision_success_rate,
          feature_source = excluded.feature_source,
          updated_at = now()
    returning 1
  )
  select count(*)::integer into v_processed from upserted;

  return coalesce(v_processed, 0);
end;
$$;

create or replace function public.run_feature_generation()
returns integer
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  return public.compute_decision_features();
end;
$$;

revoke all on function public.compute_decision_features() from public;
revoke all on function public.run_feature_generation() from public;
grant execute on function public.compute_decision_features() to authenticated, service_role;
grant execute on function public.run_feature_generation() to authenticated, service_role;

commit;
