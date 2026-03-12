begin;

create table if not exists public.decision_predictions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  ad_id text,
  campaign_id text,
  action_type text,
  predicted_delta_profit numeric,
  predicted_roas numeric,
  confidence_score numeric,
  decision_success_rate numeric,
  prediction_source text not null default 'prediction_engine',
  created_at timestamptz not null default now()
);

alter table public.decision_predictions
  add column if not exists id uuid default gen_random_uuid(),
  add column if not exists tenant_id uuid,
  add column if not exists ad_id text,
  add column if not exists campaign_id text,
  add column if not exists action_type text,
  add column if not exists predicted_delta_profit numeric,
  add column if not exists predicted_roas numeric,
  add column if not exists confidence_score numeric,
  add column if not exists decision_success_rate numeric,
  add column if not exists prediction_source text default 'prediction_engine',
  add column if not exists created_at timestamptz default now();

alter table public.decision_predictions
  alter column tenant_id set not null,
  alter column prediction_source set not null,
  alter column created_at set not null;

create index if not exists idx_decision_predictions_tenant
  on public.decision_predictions (tenant_id);

create index if not exists idx_decision_predictions_action
  on public.decision_predictions (action_type);

create index if not exists idx_decision_predictions_ad
  on public.decision_predictions (ad_id);

create unique index if not exists idx_decision_predictions_unique
  on public.decision_predictions (tenant_id, ad_id, campaign_id, action_type);

alter table public.decision_predictions enable row level security;
alter table public.decision_predictions force row level security;

drop policy if exists decision_predictions_select on public.decision_predictions;
create policy decision_predictions_select
on public.decision_predictions
for select
to authenticated
using (public.is_tenant_member(tenant_id));

drop policy if exists decision_predictions_insert on public.decision_predictions;
create policy decision_predictions_insert
on public.decision_predictions
for insert
to authenticated
with check (public.is_tenant_member(tenant_id));

create or replace function public.predict_decision_outcomes()
returns integer
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_processed integer := 0;
  v_feature_exists boolean := to_regclass('public.decision_feature_store') is not null;
  v_confidence_exists boolean := to_regclass('public.decision_confidence_scores') is not null;
  v_weights_exists boolean := to_regclass('public.decision_recommendation_weights') is not null;
begin
  if not v_feature_exists or not v_confidence_exists or not v_weights_exists then
    return 0;
  end if;

  with actions as (
    select unnest(array['scale_campaign'::text, 'review_campaign'::text]) as action_type
  ), source_rows as (
    select
      f.tenant_id,
      f.ad_id,
      f.campaign_id,
      a.action_type,
      coalesce(f.profit_7d, 0) * coalesce(w.adaptive_weight, 0) as predicted_delta_profit,
      coalesce(f.roas_7d, 0) * coalesce(c.confidence_score, 0) as predicted_roas,
      c.confidence_score,
      f.decision_success_rate,
      'prediction_engine'::text as prediction_source
    from public.decision_feature_store f
    cross join actions a
    left join public.decision_confidence_scores c
      on c.tenant_id = f.tenant_id
     and c.action_type = a.action_type
     and c.evaluation_window = '24h'
    left join public.decision_recommendation_weights w
      on w.tenant_id = f.tenant_id
     and w.action_type = a.action_type
     and w.evaluation_window = '24h'
  ), upserted as (
    insert into public.decision_predictions (
      tenant_id,
      ad_id,
      campaign_id,
      action_type,
      predicted_delta_profit,
      predicted_roas,
      confidence_score,
      decision_success_rate,
      prediction_source,
      created_at
    )
    select
      sr.tenant_id,
      sr.ad_id,
      sr.campaign_id,
      sr.action_type,
      sr.predicted_delta_profit,
      sr.predicted_roas,
      sr.confidence_score,
      sr.decision_success_rate,
      sr.prediction_source,
      now()
    from source_rows sr
    on conflict (tenant_id, ad_id, campaign_id, action_type)
    do update
      set predicted_delta_profit = excluded.predicted_delta_profit,
          predicted_roas = excluded.predicted_roas,
          confidence_score = excluded.confidence_score,
          decision_success_rate = excluded.decision_success_rate,
          prediction_source = excluded.prediction_source,
          created_at = now()
    returning 1
  )
  select count(*)::integer into v_processed from upserted;

  return coalesce(v_processed, 0);
end;
$$;

create or replace function public.run_decision_prediction()
returns integer
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  return public.predict_decision_outcomes();
end;
$$;

revoke all on function public.predict_decision_outcomes() from public;
revoke all on function public.run_decision_prediction() from public;
grant execute on function public.predict_decision_outcomes() to authenticated, service_role;
grant execute on function public.run_decision_prediction() to authenticated, service_role;

commit;
