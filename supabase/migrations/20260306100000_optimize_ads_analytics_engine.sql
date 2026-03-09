-- 20260306100000_optimize_ads_analytics_engine.sql
-- Incremental optimization for analytics engine and decision intelligence.

begin;

-- Rebuild dependency chain from top to bottom.
drop view if exists public.ad_insight_feed;
drop view if exists public.ad_profit_projection;
drop view if exists public.ad_profit_radar;
drop view if exists public.ad_decision_engine;
drop materialized view if exists public.ad_performance_mv;

-- Heavy calculations are centralized in the materialized view.
create materialized view public.ad_performance_mv as
with settings_by_platform as (
  select
    acs.tenant_id,
    acs.platform,
    avg(acs.average_ticket)::numeric(14, 2) as average_ticket
  from public.account_settings acs
  group by acs.tenant_id, acs.platform
),
metrics_rollup as (
  select
    amd.tenant_id,
    amd.ad_id,
    max(coalesce(a.name, 'ad-' || left(amd.ad_id::text, 8))) as ad_name,
    max(amd.platform) as platform,
    max(amd.campaign_id) as campaign_id,
    max(amd.external_ad_id) as external_ad_id,
    sum(case when amd.date >= (current_date - interval '6 day')::date then coalesce(amd.spend, 0) else 0 end)::numeric(14, 2) as spend_7d,
    sum(case when amd.date >= (current_date - interval '6 day')::date then coalesce(amd.conversions, 0) else 0 end)::int as conversions_7d,
    sum(case when amd.date >= (current_date - interval '6 day')::date then coalesce(amd.revenue, 0) else 0 end)::numeric(14, 2) as measured_revenue_7d,
    sum(case when amd.date >= (current_date - interval '6 day')::date then coalesce(amd.sales_count, 0) else 0 end)::int as sales_count_7d,
    sum(case when amd.date >= (current_date - interval '6 day')::date then coalesce(amd.clicks, 0) else 0 end)::int as clicks_7d,
    sum(case when amd.date >= (current_date - interval '6 day')::date then coalesce(amd.impressions, 0) else 0 end)::int as impressions_7d,
    sum(case when amd.date >= (current_date - interval '29 day')::date then coalesce(amd.spend, 0) else 0 end)::numeric(14, 2) as spend_30d,
    sum(case when amd.date >= (current_date - interval '29 day')::date then coalesce(amd.conversions, 0) else 0 end)::int as conversions_30d,
    sum(case when amd.date >= (current_date - interval '29 day')::date then coalesce(amd.revenue, 0) else 0 end)::numeric(14, 2) as revenue_30d,
    sum(case when amd.date >= (current_date - interval '29 day')::date then coalesce(amd.sales_count, 0) else 0 end)::int as sales_count_30d,
    sum(case when amd.date >= (current_date - interval '29 day')::date then coalesce(amd.clicks, 0) else 0 end)::int as clicks_30d,
    sum(case when amd.date >= (current_date - interval '29 day')::date then coalesce(amd.impressions, 0) else 0 end)::int as impressions_30d,
    max(amd.date) as latest_metric_date,
    now() as refreshed_at
  from public.ad_metrics_daily amd
  left join public.ads a
    on a.id = amd.ad_id
   and a.tenant_id = amd.tenant_id
  group by amd.tenant_id, amd.ad_id
),
with_tickets as (
  select
    mr.*,
    coalesce(
      sbp.average_ticket,
      case
        when mr.conversions_30d > 0 then (mr.revenue_30d / nullif(mr.conversions_30d, 0))::numeric(14, 2)
        else 0::numeric(14, 2)
      end,
      0::numeric(14, 2)
    ) as average_ticket
  from metrics_rollup mr
  left join settings_by_platform sbp
    on sbp.tenant_id = mr.tenant_id
   and sbp.platform = mr.platform
)
select
  wt.tenant_id,
  wt.ad_id,
  wt.ad_name,
  wt.platform,
  wt.campaign_id,
  wt.external_ad_id,
  wt.latest_metric_date,
  wt.refreshed_at,
  wt.average_ticket,
  wt.spend_7d,
  wt.conversions_7d,
  wt.sales_count_7d,
  wt.clicks_7d,
  wt.impressions_7d,
  (wt.conversions_7d::numeric * wt.average_ticket)::numeric(14, 2) as revenue_7d,
  case
    when wt.spend_7d > 0
      then ((wt.conversions_7d::numeric * wt.average_ticket) / nullif(wt.spend_7d, 0))::numeric(14, 6)
    else 0::numeric(14, 6)
  end as roi,
  ((wt.conversions_7d::numeric * wt.average_ticket) - wt.spend_7d)::numeric(14, 2) as profit_7d,
  case
    when wt.average_ticket > 0
      then (wt.spend_7d / nullif(wt.average_ticket, 0))::numeric(14, 6)
    else 0::numeric(14, 6)
  end as test_strength,
  wt.measured_revenue_7d,
  wt.spend_30d,
  wt.conversions_30d,
  wt.sales_count_30d,
  wt.clicks_30d,
  wt.impressions_30d,
  wt.revenue_30d,
  case
    when wt.spend_30d > 0 then (wt.revenue_30d / nullif(wt.spend_30d, 0))::numeric(14, 6)
    else 0::numeric(14, 6)
  end as roi_30d,
  (wt.revenue_30d - wt.spend_30d)::numeric(14, 2) as profit_30d
from with_tickets wt;

-- Support concurrent refresh path used by refresh_ads_analytics_engine().
create unique index if not exists idx_ad_performance_mv_tenant_ad
  on public.ad_performance_mv (tenant_id, ad_id);

create index if not exists idx_ad_performance_mv_tenant_platform
  on public.ad_performance_mv (tenant_id, platform);

create view public.ad_decision_engine as
select
  apm.tenant_id,
  apm.ad_id,
  apm.ad_name,
  apm.platform,
  (current_date - interval '6 day')::date as period_start,
  current_date as period_end,
  apm.average_ticket,
  apm.spend_7d,
  apm.conversions_7d,
  apm.sales_count_7d,
  apm.clicks_7d,
  apm.impressions_7d,
  apm.revenue_7d,
  apm.roi,
  apm.profit_7d,
  apm.test_strength,
  apm.spend_30d,
  apm.conversions_30d,
  apm.sales_count_30d,
  apm.clicks_30d,
  apm.impressions_30d,
  apm.revenue_30d,
  apm.roi_30d,
  apm.profit_30d as gross_profit_30d,
  case
    when apm.roi > 2 and apm.test_strength > 3 then 'scale'
    when apm.roi >= 1 and apm.test_strength > 1 then 'adjust'
    when apm.roi < 1 and apm.spend_7d > 0 then 'pause'
    else 'observe'
  end as decision,
  case
    when apm.test_strength >= 10 then 'high'
    when apm.test_strength >= 3 then 'medium'
    else 'low'
  end as confidence_score,
  case
    when apm.test_strength >= 10 then 'high'
    when apm.test_strength >= 3 then 'medium'
    else 'low'
  end as confidence,
  (
    'ROI ' || round(apm.roi::numeric, 2)::text ||
    'x com R$' || round(apm.profit_7d::numeric, 2)::text ||
    ' de lucro nos ultimos 7 dias'
  ) as reason,
  (
    'ROI ' || round(apm.roi::numeric, 2)::text ||
    'x com R$' || round(apm.profit_7d::numeric, 2)::text ||
    ' de lucro nos ultimos 7 dias'
  ) as rationale
from public.ad_performance_mv apm;

create view public.ad_profit_radar as
select
  aa.tenant_id,
  aa.id as ad_account_id,
  coalesce(aa.account_id, aa.external_account_id, aa.id::text) as account_ref,
  aa.account_name,
  aa.platform,
  aa.status,
  coalesce(sum(apm.spend_7d), 0)::numeric(14, 2) as investment_7d,
  coalesce(sum(apm.revenue_7d), 0)::numeric(14, 2) as revenue_7d,
  coalesce(sum(apm.conversions_7d), 0)::int as conversions_7d,
  case
    when coalesce(sum(apm.spend_7d), 0) > 0
      then (coalesce(sum(apm.revenue_7d), 0) / nullif(sum(apm.spend_7d), 0))::numeric(14, 6)
    else 0::numeric(14, 6)
  end as roi,
  coalesce(sum(apm.profit_7d), 0)::numeric(14, 2) as profit_7d,
  case
    when coalesce(avg(apm.average_ticket), 0) > 0
      then (coalesce(sum(apm.spend_7d), 0) / nullif(avg(apm.average_ticket), 0))::numeric(14, 6)
    else 0::numeric(14, 6)
  end as test_strength,
  case
    when (
      case
        when coalesce(avg(apm.average_ticket), 0) > 0
          then (coalesce(sum(apm.spend_7d), 0) / nullif(avg(apm.average_ticket), 0))
        else 0::numeric
      end
    ) >= 10 then 'high'
    when (
      case
        when coalesce(avg(apm.average_ticket), 0) > 0
          then (coalesce(sum(apm.spend_7d), 0) / nullif(avg(apm.average_ticket), 0))
        else 0::numeric
      end
    ) >= 3 then 'medium'
    else 'low'
  end as confidence_score,
  case
    when (
      case
        when coalesce(avg(apm.average_ticket), 0) > 0
          then (coalesce(sum(apm.spend_7d), 0) / nullif(avg(apm.average_ticket), 0))
        else 0::numeric
      end
    ) >= 10 then 'high'
    when (
      case
        when coalesce(avg(apm.average_ticket), 0) > 0
          then (coalesce(sum(apm.spend_7d), 0) / nullif(avg(apm.average_ticket), 0))
        else 0::numeric
      end
    ) >= 3 then 'medium'
    else 'low'
  end as confidence,
  coalesce(sum(apm.spend_30d), 0)::numeric(14, 2) as investment_30d,
  coalesce(sum(apm.revenue_30d), 0)::numeric(14, 2) as revenue_30d,
  coalesce(sum(apm.conversions_30d), 0)::int as conversions_30d,
  case
    when coalesce(sum(apm.spend_30d), 0) > 0
      then (coalesce(sum(apm.revenue_30d), 0) / nullif(sum(apm.spend_30d), 0))::numeric(14, 6)
    else 0::numeric(14, 6)
  end as roi_30d,
  coalesce(sum(apm.profit_30d), 0)::numeric(14, 2) as profit_30d
from public.ad_accounts aa
left join public.ad_performance_mv apm
  on apm.tenant_id = aa.tenant_id
 and apm.platform = aa.platform
group by
  aa.tenant_id,
  aa.id,
  aa.account_id,
  aa.external_account_id,
  aa.account_name,
  aa.platform,
  aa.status;

create view public.ad_profit_projection as
with account_ticket as (
  select
    aa.tenant_id,
    aa.id as ad_account_id,
    coalesce(avg(apm.average_ticket), 0)::numeric(14, 2) as average_ticket
  from public.ad_accounts aa
  left join public.ad_performance_mv apm
    on apm.tenant_id = aa.tenant_id
   and apm.platform = aa.platform
  group by aa.tenant_id, aa.id
)
select
  apr.tenant_id,
  apr.ad_account_id,
  apr.platform,
  apr.account_name,
  at.average_ticket,
  apr.conversions_7d,
  apr.revenue_7d,
  apr.investment_7d,
  apr.conversions_30d,
  apr.revenue_30d,
  apr.investment_30d,
  apr.roi,
  apr.profit_7d,
  apr.test_strength,
  apr.confidence_score,
  ((apr.conversions_7d::numeric / 7::numeric) * 30::numeric)::numeric(14, 2) as projected_conversions_30d,
  (((apr.conversions_7d::numeric / 7::numeric) * 30::numeric) * at.average_ticket)::numeric(14, 2) as projected_revenue_30d,
  ((((apr.conversions_7d::numeric / 7::numeric) * 30::numeric) * at.average_ticket) - apr.investment_30d)::numeric(14, 2) as projected_profit_30d
from public.ad_profit_radar apr
left join account_ticket at
  on at.tenant_id = apr.tenant_id
 and at.ad_account_id = apr.ad_account_id;

create view public.ad_insight_feed as
with base as (
  select
    de.tenant_id,
    de.ad_id,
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
),
anomaly_insights as (
  select
    b.tenant_id,
    b.ad_id,
    b.ad_name,
    b.platform,
    b.period_start,
    b.period_end,
    b.decision,
    b.confidence,
    b.confidence_score,
    b.roi,
    b.roi_30d,
    b.revenue_7d,
    b.revenue_30d,
    b.spend_7d,
    b.spend_30d,
    b.conversions_7d,
    b.conversions_30d,
    b.average_ticket,
    b.profit_7d,
    b.gross_profit_30d,
    b.test_strength,
    'money_leak'::text as insight_type,
    'Este anuncio esta operando com ROI negativo e pode estar queimando dinheiro.'::text as recommendation,
    b.rationale,
    now() as generated_at
  from base b
  where b.roi < 1
    and b.spend_7d > b.average_ticket

  union all

  select
    b.tenant_id,
    b.ad_id,
    b.ad_name,
    b.platform,
    b.period_start,
    b.period_end,
    b.decision,
    b.confidence,
    b.confidence_score,
    b.roi,
    b.roi_30d,
    b.revenue_7d,
    b.revenue_30d,
    b.spend_7d,
    b.spend_30d,
    b.conversions_7d,
    b.conversions_30d,
    b.average_ticket,
    b.profit_7d,
    b.gross_profit_30d,
    b.test_strength,
    'spend_without_conversion'::text as insight_type,
    'Este anuncio ja gastou mais que o ticket medio sem gerar vendas.'::text as recommendation,
    b.rationale,
    now() as generated_at
  from base b
  where b.spend_7d > b.average_ticket
    and b.conversions_7d = 0

  union all

  select
    b.tenant_id,
    b.ad_id,
    b.ad_name,
    b.platform,
    b.period_start,
    b.period_end,
    b.decision,
    b.confidence,
    b.confidence_score,
    b.roi,
    b.roi_30d,
    b.revenue_7d,
    b.revenue_30d,
    b.spend_7d,
    b.spend_30d,
    b.conversions_7d,
    b.conversions_30d,
    b.average_ticket,
    b.profit_7d,
    b.gross_profit_30d,
    b.test_strength,
    'performance_drop'::text as insight_type,
    'O desempenho deste anuncio caiu significativamente na ultima semana.'::text as recommendation,
    b.rationale,
    now() as generated_at
  from base b
  where b.roi_30d > 0
    and b.roi < (b.roi_30d * 0.6)
),
decision_insights as (
  select
    b.tenant_id,
    b.ad_id,
    b.ad_name,
    b.platform,
    b.period_start,
    b.period_end,
    b.decision,
    b.confidence,
    b.confidence_score,
    b.roi,
    b.roi_30d,
    b.revenue_7d,
    b.revenue_30d,
    b.spend_7d,
    b.spend_30d,
    b.conversions_7d,
    b.conversions_30d,
    b.average_ticket,
    b.profit_7d,
    b.gross_profit_30d,
    b.test_strength,
    case
      when b.decision = 'scale' then 'opportunity'
      when b.decision = 'adjust' then 'optimization'
      when b.decision = 'pause' then 'risk'
      else 'observe'
    end as insight_type,
    case
      when b.decision = 'scale' then 'Escalar investimento mantendo monitoramento de ROI e lucro.'
      when b.decision = 'adjust' then 'Ajustar criativo, oferta ou segmentacao antes de aumentar verba.'
      when b.decision = 'pause' then 'Pausar e realocar investimento para proteger margem.'
      else 'Observar por mais dados antes de tomar uma acao definitiva.'
    end as recommendation,
    b.rationale,
    now() as generated_at
  from base b
)
select * from anomaly_insights
union all
select * from decision_insights;

-- Requested index additions on source metrics table.
create index if not exists idx_metrics_tenant_date
  on public.ad_metrics_daily (tenant_id, date desc);

create index if not exists idx_metrics_tenant_ad
  on public.ad_metrics_daily (tenant_id, ad_id);

create index if not exists idx_metrics_ad_date
  on public.ad_metrics_daily (ad_id, date desc);

commit;
