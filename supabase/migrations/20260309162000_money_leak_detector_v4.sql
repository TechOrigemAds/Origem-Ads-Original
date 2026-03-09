-- 20260309162000_money_leak_detector_v4.sql
-- Money Leak Detector v4: Profit Leak + Auto-Insights (March 2026)
-- Incremental and backward-compatible rollout for radar insights.

begin;

create or replace function public.refresh_ads_analytics_engine_after_metrics()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  begin
    perform public.refresh_ads_analytics_engine();
  exception
    when undefined_function then
      null;
    when others then
      begin
        perform public.refresh_analytics_views();
      exception
        when others then
          null;
      end;
  end;

  return null;
end;
$$;

drop trigger if exists trg_refresh_ads_analytics_engine_after_metrics on public.ad_metrics_daily;
create trigger trg_refresh_ads_analytics_engine_after_metrics
after insert or update or delete on public.ad_metrics_daily
for each statement
execute function public.refresh_ads_analytics_engine_after_metrics();

create or replace view public.ad_insight_feed
with (security_invoker = true)
as
with radar_base as (
  select
    apr.tenant_id,
    coalesce(
      nullif(to_jsonb(apr) ->> 'external_ad_id', ''),
      nullif(to_jsonb(apr) ->> 'account_ref', ''),
      nullif(to_jsonb(apr) ->> 'ad_account_id', '')
    ) as external_ad_id,
    coalesce(nullif(to_jsonb(apr) ->> 'platform', ''), 'unknown') as platform,
    coalesce(nullif(to_jsonb(apr) ->> 'radar_zone', ''), '') as radar_zone,
    coalesce(nullif(to_jsonb(apr) ->> 'profit_7d', '')::numeric, 0::numeric) as profit_7d,
    coalesce(nullif(to_jsonb(apr) ->> 'roi', '')::numeric, 0::numeric) as roi,
    coalesce(nullif(to_jsonb(apr) ->> 'conversions_7d', '')::int, 0) as conversions_7d,
    coalesce(
      nullif(to_jsonb(apr) ->> 'spend_7d', '')::numeric,
      nullif(to_jsonb(apr) ->> 'investment_7d', '')::numeric,
      0::numeric
    ) as spend_7d,
    coalesce(nullif(to_jsonb(apr) ->> 'latest_metric_date', '')::date, current_date) as metric_date
  from public.ad_profit_radar apr
),
decision_base as (
  select
    de.tenant_id,
    de.ad_id,
    coalesce(apm.external_ad_id, de.ad_id::text) as external_ad_id,
    de.ad_name,
    de.platform,
    de.period_start,
    de.period_end,
    de.decision,
    de.confidence,
    de.confidence_score,
    de.roi,
    de.roi_30d,
    de.revenue_7d,
    de.revenue_30d,
    de.spend_7d,
    de.spend_30d,
    de.conversions_7d,
    de.conversions_30d,
    de.average_ticket,
    de.profit_7d,
    de.gross_profit_30d,
    de.test_strength,
    de.reason,
    de.rationale
  from public.ad_decision_engine de
  left join public.ad_performance_mv apm
    on apm.tenant_id = de.tenant_id
   and apm.ad_id = de.ad_id
),
tenant_avg as (
  select
    rb.tenant_id,
    avg(rb.profit_7d)::numeric(14, 2) as avg_profit_7d_30d
  from radar_base rb
  where rb.metric_date >= (current_date - interval '30 day')::date
  group by rb.tenant_id
),
auto_insights as (
  select
    rb.tenant_id,
    rb.external_ad_id,
    rb.platform,
    'moneyleak'::text as insight_type,
    case
      when abs(rb.profit_7d) > 500 then 'high'
      when abs(rb.profit_7d) > 100 then 'medium'
      else 'low'
    end as severity,
    concat(
      'Anuncio queimando R$ ',
      round(abs(rb.profit_7d)::numeric, 2)::text,
      ' em 7d (ROI ',
      round(rb.roi::numeric, 2)::text,
      'x)'
    ) as message,
    abs(rb.profit_7d)::numeric(14, 2) as gap_value,
    rb.profit_7d,
    rb.roi,
    rb.spend_7d,
    rb.conversions_7d
  from radar_base rb
  where rb.profit_7d < 0
    and rb.spend_7d > 0
    and (
      rb.radar_zone in ('money_leak', 'losing_money')
      or rb.radar_zone = ''
    )
    and rb.metric_date >= (current_date - interval '14 day')::date

  union all

  select
    rb.tenant_id,
    rb.external_ad_id,
    rb.platform,
    'spendwithoutconversion'::text as insight_type,
    'high'::text as severity,
    concat('R$ ', round(rb.spend_7d::numeric, 2)::text, ' gastos sem 1 venda em 7d') as message,
    rb.spend_7d::numeric(14, 2) as gap_value,
    rb.profit_7d,
    rb.roi,
    rb.spend_7d,
    rb.conversions_7d
  from radar_base rb
  where rb.conversions_7d = 0
    and rb.spend_7d > 100

  union all

  select
    rb.tenant_id,
    rb.external_ad_id,
    rb.platform,
    'performancedrop'::text as insight_type,
    'medium'::text as severity,
    'Queda acima de 30% em profit vs media do tenant'::text as message,
    rb.profit_7d::numeric(14, 2) as gap_value,
    rb.profit_7d,
    rb.roi,
    rb.spend_7d,
    rb.conversions_7d
  from radar_base rb
  join tenant_avg ta
    on ta.tenant_id = rb.tenant_id
  where rb.profit_7d < (0.7 * ta.avg_profit_7d_30d)
),
auto_insights_enriched as (
  select
    ai.tenant_id,
    db.ad_id,
    coalesce(db.ad_name, 'Ad ' || left(ai.external_ad_id, 8)) as ad_name,
    ai.platform,
    db.period_start,
    db.period_end,
    coalesce(db.decision, 'observe') as decision,
    coalesce(db.confidence, 'low') as confidence,
    coalesce(db.confidence_score, 'low') as confidence_score,
    coalesce(db.roi, ai.roi, 0)::numeric(14, 6) as roi,
    coalesce(db.roi_30d, 0)::numeric(14, 6) as roi_30d,
    coalesce(db.revenue_7d, 0)::numeric(14, 2) as revenue_7d,
    coalesce(db.revenue_30d, 0)::numeric(14, 2) as revenue_30d,
    coalesce(db.spend_7d, ai.spend_7d, 0)::numeric(14, 2) as spend_7d,
    coalesce(db.spend_30d, 0)::numeric(14, 2) as spend_30d,
    coalesce(db.conversions_7d, ai.conversions_7d, 0)::int as conversions_7d,
    coalesce(db.conversions_30d, 0)::int as conversions_30d,
    coalesce(db.average_ticket, 0)::numeric(14, 2) as average_ticket,
    coalesce(db.profit_7d, ai.profit_7d, 0)::numeric(14, 2) as profit_7d,
    coalesce(db.gross_profit_30d, 0)::numeric(14, 2) as gross_profit_30d,
    coalesce(db.test_strength, 0)::numeric(14, 6) as test_strength,
    ai.insight_type,
    ai.message as recommendation,
    coalesce(db.rationale, ai.message) as rationale,
    now() as generated_at,
    ai.severity,
    ai.message,
    ai.gap_value::numeric(14, 2) as gap_value,
    now() as created_at,
    ai.external_ad_id
  from auto_insights ai
  left join decision_base db
    on db.tenant_id = ai.tenant_id
   and db.external_ad_id = ai.external_ad_id
),
decision_insights as (
  select
    db.tenant_id,
    db.ad_id,
    db.ad_name,
    db.platform,
    db.period_start,
    db.period_end,
    db.decision,
    db.confidence,
    db.confidence_score,
    db.roi,
    db.roi_30d,
    db.revenue_7d,
    db.revenue_30d,
    db.spend_7d,
    db.spend_30d,
    db.conversions_7d,
    db.conversions_30d,
    db.average_ticket,
    db.profit_7d,
    db.gross_profit_30d,
    db.test_strength,
    case
      when db.decision = 'scale' then 'scale_opportunity'
      when db.decision = 'adjust' then 'optimization'
      when db.decision = 'pause' then 'risk'
      else 'observe'
    end as insight_type,
    case
      when db.decision = 'scale' then 'Escalar investimento mantendo monitoramento de ROI e lucro.'
      when db.decision = 'adjust' then 'Ajustar criativo, oferta ou segmentacao antes de aumentar verba.'
      when db.decision = 'pause' then 'Pausar e realocar investimento para proteger margem.'
      else 'Observar por mais dados antes de tomar uma acao definitiva.'
    end as recommendation,
    db.rationale,
    now() as generated_at,
    case
      when db.decision = 'pause' then 'high'
      when db.decision = 'adjust' then 'medium'
      else 'low'
    end as severity,
    coalesce(db.reason, db.rationale, 'Insight de decisao automatica') as message,
    abs(coalesce(db.profit_7d, 0))::numeric(14, 2) as gap_value,
    now() as created_at,
    db.external_ad_id
  from decision_base db
)
select * from auto_insights_enriched
union all
select * from decision_insights;

create or replace view public.adinsightfeed
with (security_invoker = true)
as
select
  i.tenant_id as tenantid,
  coalesce(i.external_ad_id, i.ad_id::text) as externaladid,
  i.platform,
  i.insight_type as insighttype,
  i.severity,
  i.message,
  i.gap_value::numeric(14, 2) as gap_value,
  i.created_at
from public.ad_insight_feed i
where
  coalesce(
    nullif(auth.jwt() ->> 'role', ''),
    nullif(current_setting('request.jwt.claim.role', true), '')
  ) = 'service_role'
  or i.tenant_id::text = coalesce(
    nullif(auth.jwt() ->> 'tenantid', ''),
    nullif(auth.jwt() ->> 'tenant_id', ''),
    nullif(current_setting('request.jwt.claim.tenantid', true), ''),
    nullif(current_setting('request.jwt.claim.tenant_id', true), '')
  );

create or replace view public.adprofitradar
with (security_invoker = true)
as
select
  apr.tenant_id as tenantid,
  coalesce(
    nullif(to_jsonb(apr) ->> 'external_ad_id', ''),
    nullif(to_jsonb(apr) ->> 'account_ref', ''),
    nullif(to_jsonb(apr) ->> 'ad_account_id', '')
  ) as externaladid,
  coalesce(nullif(to_jsonb(apr) ->> 'platform', ''), 'unknown') as platform,
  coalesce(nullif(to_jsonb(apr) ->> 'radar_zone', ''), '') as radar_zone,
  coalesce(nullif(to_jsonb(apr) ->> 'profit_7d', '')::numeric, 0::numeric) as profit_7d,
  coalesce(nullif(to_jsonb(apr) ->> 'roi', '')::numeric, 0::numeric) as roi,
  coalesce(
    nullif(to_jsonb(apr) ->> 'spend_7d', '')::numeric,
    nullif(to_jsonb(apr) ->> 'investment_7d', '')::numeric,
    0::numeric
  ) as spend_7d,
  coalesce(nullif(to_jsonb(apr) ->> 'conversions_7d', '')::int, 0) as conversions_7d,
  coalesce(nullif(to_jsonb(apr) ->> 'latest_metric_date', '')::date, current_date) as date
from public.ad_profit_radar apr;

revoke all on function public.refresh_ads_analytics_engine_after_metrics() from public;
grant execute on function public.refresh_ads_analytics_engine_after_metrics() to service_role;

revoke all on public.adinsightfeed from public;
revoke all on public.adprofitradar from public;
grant select on public.adinsightfeed to authenticated, service_role;
grant select on public.adprofitradar to authenticated, service_role;

commit;
