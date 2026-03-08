-- 20260305113000_create_ads_analytics_engine.sql
-- Origem Ads analytics engine using only views and materialized views.

drop view if exists public.ad_insight_feed;
drop view if exists public.ad_profit_projection;
drop view if exists public.ad_profit_radar;
drop view if exists public.ad_decision_engine;
drop materialized view if exists public.ad_performance_mv;

create materialized view public.ad_performance_mv as
select
  amd.tenant_id,
  amd.ad_id,
  coalesce(a.name, 'ad-' || left(amd.ad_id::text, 8)) as ad_name,
  amd.date,
  amd.platform,
  amd.campaign_id,
  amd.external_ad_id,
  coalesce(amd.spend, 0)::numeric(14, 2) as spend,
  coalesce(amd.revenue, 0)::numeric(14, 2) as revenue,
  coalesce(amd.conversions, 0)::int as conversions,
  coalesce(amd.sales_count, 0)::int as sales_count,
  coalesce(amd.clicks, 0)::int as clicks,
  coalesce(amd.impressions, 0)::int as impressions,
  case
    when coalesce(amd.spend, 0) > 0
      then (coalesce(amd.revenue, 0) / nullif(amd.spend, 0))::numeric(14, 6)
    else 0::numeric(14, 6)
  end as roi,
  (coalesce(amd.revenue, 0) - coalesce(amd.spend, 0))::numeric(14, 2) as gross_profit,
  case
    when coalesce(amd.conversions, 0) > 0
      then (coalesce(amd.spend, 0) / nullif(amd.conversions, 0))::numeric(14, 6)
    else 0::numeric(14, 6)
  end as cpa,
  case
    when coalesce(amd.clicks, 0) > 0
      then (coalesce(amd.spend, 0) / nullif(amd.clicks, 0))::numeric(14, 6)
    else 0::numeric(14, 6)
  end as cpc,
  case
    when coalesce(amd.impressions, 0) > 0
      then (coalesce(amd.clicks, 0)::numeric / nullif(amd.impressions, 0)::numeric)::numeric(14, 6)
    else 0::numeric(14, 6)
  end as ctr
from public.ad_metrics_daily amd
left join public.ads a
  on a.id = amd.ad_id
 and a.tenant_id = amd.tenant_id;

create view public.ad_decision_engine as
with rollup_30d as (
  select
    apm.tenant_id,
    apm.ad_id,
    max(apm.ad_name) as ad_name,
    max(apm.platform) as platform,
    sum(apm.spend)::numeric(14, 2) as spend_30d,
    sum(apm.revenue)::numeric(14, 2) as revenue_30d,
    sum(apm.conversions)::int as conversions_30d,
    sum(apm.clicks)::int as clicks_30d,
    sum(apm.impressions)::int as impressions_30d
  from public.ad_performance_mv apm
  where apm.date >= (current_date - interval '29 day')::date
  group by apm.tenant_id, apm.ad_id
),
metrics as (
  select
    r.*,
    case
      when r.spend_30d > 0 then (r.revenue_30d / nullif(r.spend_30d, 0))::numeric(14, 6)
      else 0::numeric(14, 6)
    end as roi_30d,
    (r.revenue_30d - r.spend_30d)::numeric(14, 2) as gross_profit_30d
  from rollup_30d r
)
select
  m.tenant_id,
  m.ad_id,
  m.ad_name,
  m.platform,
  (current_date - interval '29 day')::date as period_start,
  current_date as period_end,
  m.spend_30d,
  m.revenue_30d,
  m.conversions_30d,
  m.clicks_30d,
  m.impressions_30d,
  m.roi_30d,
  m.gross_profit_30d,
  case
    when m.roi_30d >= 2 and m.conversions_30d >= 5 then 'scale'
    when m.roi_30d >= 1 and m.conversions_30d >= 1 then 'adjust'
    else 'pause'
  end as decision,
  case
    when m.conversions_30d >= 20 and m.spend_30d >= 1000 then 'high'
    when m.conversions_30d >= 8 and m.spend_30d >= 300 then 'medium'
    else 'low'
  end as confidence,
  case
    when m.roi_30d >= 2 and m.conversions_30d >= 5 then 'High ROI with consistent conversions.'
    when m.roi_30d >= 1 and m.conversions_30d >= 1 then 'Profitable but still unstable; adjust budget and creative.'
    else 'Low ROI or weak conversion volume; protect margin and pause.'
  end as rationale
from metrics m;

create view public.ad_profit_radar as
with account_perf as (
  select
    aa.tenant_id,
    aa.id as ad_account_id,
    coalesce(aa.account_id, aa.external_account_id, aa.id::text) as account_ref,
    aa.account_name,
    aa.platform,
    aa.status,
    sum(apm.spend)::numeric(14, 2) as investment_30d,
    sum(apm.revenue)::numeric(14, 2) as revenue_30d,
    sum(apm.conversions)::int as conversions_30d
  from public.ad_accounts aa
  left join public.ad_performance_mv apm
    on apm.tenant_id = aa.tenant_id
   and apm.platform = aa.platform
   and apm.date >= (current_date - interval '29 day')::date
  group by
    aa.tenant_id,
    aa.id,
    aa.account_id,
    aa.external_account_id,
    aa.account_name,
    aa.platform,
    aa.status
)
select
  ap.tenant_id,
  ap.ad_account_id,
  ap.account_ref,
  ap.account_name,
  ap.platform,
  ap.status,
  coalesce(ap.investment_30d, 0)::numeric(14, 2) as investment_30d,
  coalesce(ap.revenue_30d, 0)::numeric(14, 2) as revenue_30d,
  coalesce(ap.conversions_30d, 0)::int as conversions_30d,
  case
    when coalesce(ap.investment_30d, 0) > 0
      then (coalesce(ap.revenue_30d, 0) / nullif(ap.investment_30d, 0))::numeric(14, 6)
    else 0::numeric(14, 6)
  end as roi_30d,
  (coalesce(ap.revenue_30d, 0) - coalesce(ap.investment_30d, 0))::numeric(14, 2) as profit_30d
from account_perf ap;

create view public.ad_profit_projection as
with perf_window as (
  select
    aa.tenant_id,
    aa.id as ad_account_id,
    aa.platform,
    aa.account_name,
    sum(case when apm.date >= (current_date - interval '6 day')::date then apm.conversions else 0 end)::int as conversions_7d,
    sum(case when apm.date >= (current_date - interval '6 day')::date then apm.revenue else 0 end)::numeric(14, 2) as revenue_7d,
    sum(case when apm.date >= (current_date - interval '6 day')::date then apm.spend else 0 end)::numeric(14, 2) as investment_7d,
    sum(case when apm.date >= (current_date - interval '29 day')::date then apm.conversions else 0 end)::int as conversions_30d,
    sum(case when apm.date >= (current_date - interval '29 day')::date then apm.revenue else 0 end)::numeric(14, 2) as revenue_30d,
    sum(case when apm.date >= (current_date - interval '29 day')::date then apm.spend else 0 end)::numeric(14, 2) as investment_30d
  from public.ad_accounts aa
  left join public.ad_performance_mv apm
    on apm.tenant_id = aa.tenant_id
   and apm.platform = aa.platform
  group by aa.tenant_id, aa.id, aa.platform, aa.account_name
),
ticket as (
  select
    pw.*,
    coalesce(
      acs.average_ticket,
      case
        when pw.conversions_30d > 0 then (pw.revenue_30d / nullif(pw.conversions_30d, 0))::numeric(14, 2)
        else 0::numeric(14, 2)
      end,
      0::numeric(14, 2)
    ) as average_ticket
  from perf_window pw
  left join public.account_settings acs
    on acs.tenant_id = pw.tenant_id
   and acs.ad_account_id = pw.ad_account_id
   and acs.platform = pw.platform
)
select
  t.tenant_id,
  t.ad_account_id,
  t.platform,
  t.account_name,
  coalesce(t.average_ticket, 0)::numeric(14, 2) as average_ticket,
  coalesce(t.conversions_7d, 0)::int as conversions_7d,
  coalesce(t.revenue_7d, 0)::numeric(14, 2) as revenue_7d,
  coalesce(t.investment_7d, 0)::numeric(14, 2) as investment_7d,
  coalesce(t.conversions_30d, 0)::int as conversions_30d,
  coalesce(t.revenue_30d, 0)::numeric(14, 2) as revenue_30d,
  coalesce(t.investment_30d, 0)::numeric(14, 2) as investment_30d,
  ((coalesce(t.conversions_7d, 0)::numeric / 7::numeric) * 30::numeric)::numeric(14, 2) as projected_conversions_30d,
  (((coalesce(t.conversions_7d, 0)::numeric / 7::numeric) * 30::numeric) * coalesce(t.average_ticket, 0))::numeric(14, 2) as projected_revenue_30d,
  ((((coalesce(t.conversions_7d, 0)::numeric / 7::numeric) * 30::numeric) * coalesce(t.average_ticket, 0)) - coalesce(t.investment_30d, 0))::numeric(14, 2) as projected_profit_30d
from ticket t;

create view public.ad_insight_feed as
select
  de.tenant_id,
  de.ad_id,
  de.ad_name,
  de.platform,
  de.period_start,
  de.period_end,
  de.decision,
  de.confidence,
  de.roi_30d,
  de.revenue_30d,
  de.spend_30d,
  de.conversions_30d,
  de.gross_profit_30d,
  case
    when de.decision = 'scale' then 'opportunity'
    when de.decision = 'adjust' then 'optimization'
    else 'risk'
  end as insight_type,
  case
    when de.decision = 'scale' then 'Scale budget on this ad. ROI and conversion volume are strong.'
    when de.decision = 'adjust' then 'Adjust bid, creative, or audience to improve consistency before scaling.'
    else 'Pause this ad and reallocate budget to protect profit.'
  end as recommendation,
  de.rationale,
  now() as generated_at
from public.ad_decision_engine de;
