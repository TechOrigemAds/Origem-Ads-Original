drop materialized view if exists public.roas_30d_legacy_pre_metrics;

alter materialized view if exists public.roas_30d
  rename to roas_30d_legacy_pre_metrics;

create materialized view if not exists public.roas_30d as
with sales_window as (
  select
    sda.tenant_id,
    sda.ad_id,
    sum(sda.confirmed_sales)::int as sales_30d,
    sum(sda.net_revenue)::numeric(14, 2) as revenue_30d
  from public.sales_daily_agg sda
  where sda.day >= (current_date - interval '29 day')::date
  group by sda.tenant_id, sda.ad_id
),
canonical_spend_daily as (
  select
    amd.tenant_id,
    amd.ad_id,
    amd.date as day,
    coalesce(amd.spend, 0)::numeric as spend
  from public.ad_metrics_daily amd
  where amd.date >= (current_date - interval '29 day')::date
),
compatibility_spend_daily as (
  select
    d.tenant_id,
    d.ad_id,
    coalesce(d.date, d.recorded_at) as day,
    coalesce(d.spend, 0)::numeric as spend
  from public.ad_spend_daily d
  where coalesce(d.date, d.recorded_at) >= (current_date - interval '29 day')::date
    and not exists (
      select 1
      from public.ad_metrics_daily amd
      where amd.tenant_id = d.tenant_id
        and amd.ad_id = d.ad_id
        and amd.date = coalesce(d.date, d.recorded_at)
    )
),
spend_window as (
  select
    d.tenant_id,
    d.ad_id,
    sum(d.spend)::numeric(14, 2) as spend_30d
  from (
    select * from canonical_spend_daily
    union all
    select * from compatibility_spend_daily
  ) d
  group by d.tenant_id, d.ad_id
),
keys as (
  select sw.tenant_id, sw.ad_id
  from sales_window sw
  union
  select spw.tenant_id, spw.ad_id
  from spend_window spw
)
select
  k.tenant_id,
  k.ad_id,
  coalesce(sw.sales_30d, 0)::int as sales_30d,
  coalesce(sw.revenue_30d, 0)::numeric(14, 2) as revenue_30d,
  coalesce(spw.spend_30d, 0)::numeric(14, 2) as spend_30d,
  case
    when coalesce(spw.spend_30d, 0) > 0
      then (coalesce(sw.revenue_30d, 0) / spw.spend_30d)::numeric(14, 6)
    else 0::numeric
  end as roas_30d
from keys k
left join sales_window sw
  on sw.tenant_id = k.tenant_id
 and sw.ad_id = k.ad_id
left join spend_window spw
  on spw.tenant_id = k.tenant_id
 and spw.ad_id = k.ad_id;

create unique index if not exists idx_roas_30d_tenant_ad
  on public.roas_30d (tenant_id, ad_id);

revoke all on public.roas_30d from public;
revoke all on public.roas_30d from anon;
revoke all on public.roas_30d from authenticated;
grant select on public.roas_30d to service_role;

create or replace view public.ad_decision_full as
select
  d.tenant_id,
  d.ad_id,
  a.name as ad_name,
  d.decision,
  d.confidence,
  d.total_sales,
  d.total_clicks,
  d.approval_rate,
  d.net_revenue,
  d.fatigue_score,
  coalesce(r7.roas_7d, d.roas_7d, 0)::numeric(14, 6) as roas_7d,
  coalesce(r30.roas_30d, d.roas_30d, 0)::numeric(14, 6) as roas_30d,
  d.calculated_at,
  concat(
    'ROAS ',
    round(coalesce(r30.roas_30d, d.roas_30d, 0), 1),
    'x | Sales ',
    coalesce(d.total_sales, 0),
    ' | Approval ',
    round(coalesce(d.approval_rate, 0) * 100, 0),
    '%'
  ) as explanation
from public.ad_decisions d
join public.ads a
  on a.id = d.ad_id
 and a.tenant_id = d.tenant_id
left join public.roas_7d r7
  on r7.tenant_id = d.tenant_id
 and r7.ad_id = d.ad_id
left join public.roas_30d r30
  on r30.tenant_id = d.tenant_id
 and r30.ad_id = d.ad_id;

create or replace view public.ad_profit_radar as
with perf as (
  select
    apm.tenant_id,
    apm.ad_id,
    coalesce(nullif(apm.external_ad_id, ''), apm.ad_id::text) as external_ad_id,
    apm.campaign_id,
    coalesce(apm.ad_name, 'ad-' || left(apm.ad_id::text, 8)) as ad_name,
    apm.platform,
    coalesce(apm.average_ticket, 0)::numeric(14, 2) as average_ticket,
    coalesce(apm.test_strength, 0)::numeric(14, 6) as test_strength,
    coalesce(apm.spend_7d, 0)::numeric(14, 2) as spend_7d,
    coalesce(apm.spend_30d, 0)::numeric(14, 2) as spend_30d,
    coalesce(apm.conversions_7d, 0)::int as conversions_7d,
    coalesce(apm.conversions_30d, 0)::int as conversions_30d
  from public.ad_performance_mv apm
),
attributed as (
  select
    ar.tenant_id,
    ar.external_ad_id,
    coalesce(
      nullif(to_jsonb(ar.*)->>'campaign_id', ''),
      nullif(ar.metadata->>'campaign_id', '')
    ) as campaign_id,
    coalesce(o.created_at, ar.created_at, now())::date as computed_date,
    coalesce(
      ar.attributed_revenue,
      (coalesce((to_jsonb(o.*)->>'revenue')::numeric, 0) * coalesce(ar.credit, 0))::numeric(14, 2),
      0
    )::numeric(14, 2) as revenue_attributed,
    coalesce(ar.confidence_score, 0)::numeric(6, 5) as attribution_confidence_score
  from public.attribution_results ar
  left join public.orders o
    on o.id = ar.order_id
   and o.tenant_id = ar.tenant_id
  where ar.external_ad_id is not null
    and btrim(ar.external_ad_id) <> ''
),
rev_7d as (
  select
    a.tenant_id,
    a.external_ad_id,
    max(a.campaign_id) as campaign_id,
    sum(coalesce(a.revenue_attributed, 0))::numeric(14, 2) as revenue_attributed_7d,
    avg(coalesce(a.attribution_confidence_score, 0))::numeric(6, 5) as attribution_confidence_score
  from attributed a
  where a.computed_date >= (current_date - interval '6 day')::date
  group by a.tenant_id, a.external_ad_id
),
rev_30d as (
  select
    a.tenant_id,
    a.external_ad_id,
    max(a.campaign_id) as campaign_id,
    sum(coalesce(a.revenue_attributed, 0))::numeric(14, 2) as revenue_attributed_30d
  from attributed a
  where a.computed_date >= (current_date - interval '29 day')::date
  group by a.tenant_id, a.external_ad_id
),
joined as (
  select
    p.tenant_id,
    p.ad_id,
    p.external_ad_id,
    coalesce(p.campaign_id, r7.campaign_id, r30.campaign_id) as campaign_id,
    p.ad_name,
    p.platform,
    p.average_ticket,
    p.test_strength,
    p.spend_7d,
    p.spend_30d,
    p.conversions_7d,
    p.conversions_30d,
    coalesce(r7.revenue_attributed_7d, 0)::numeric(14, 2) as revenue_attributed_7d,
    coalesce(r30.revenue_attributed_30d, 0)::numeric(14, 2) as revenue_attributed_30d,
    coalesce(r7.attribution_confidence_score, 0)::numeric(6, 5) as attribution_confidence_score
  from perf p
  left join rev_7d r7
    on r7.tenant_id = p.tenant_id
   and r7.external_ad_id = p.external_ad_id
  left join rev_30d r30
    on r30.tenant_id = p.tenant_id
   and r30.external_ad_id = p.external_ad_id
),
scored as (
  select
    j.tenant_id,
    j.ad_id,
    j.external_ad_id,
    j.campaign_id,
    j.ad_name,
    j.platform,
    j.average_ticket,
    j.test_strength,
    j.spend_7d,
    j.spend_30d,
    j.conversions_7d,
    j.conversions_30d,
    j.revenue_attributed_7d,
    j.revenue_attributed_30d,
    j.attribution_confidence_score,
    case
      when j.spend_7d > 0 then (j.revenue_attributed_7d / nullif(j.spend_7d, 0))::numeric(14, 6)
      else 0::numeric(14, 6)
    end as roas_7d,
    (j.revenue_attributed_7d - j.spend_7d)::numeric(14, 2) as profit_7d_calc,
    case
      when j.spend_30d > 0 then (j.revenue_attributed_30d / nullif(j.spend_30d, 0))::numeric(14, 6)
      else 0::numeric(14, 6)
    end as roas_30d,
    (j.revenue_attributed_30d - j.spend_30d)::numeric(14, 2) as profit_30d_calc
  from joined j
)
select
  tenant_id,
  ad_id as ad_account_id,
  external_ad_id as account_ref,
  ad_name as account_name,
  platform,
  'active'::text as status,
  spend_7d as investment_7d,
  revenue_attributed_7d as revenue_7d,
  conversions_7d,
  roas_7d as roi,
  profit_7d_calc as profit_7d,
  test_strength,
  case
    when test_strength >= 10 then 'high'
    when test_strength >= 3 then 'medium'
    else 'low'
  end as confidence_score,
  case
    when test_strength >= 10 then 'high'
    when test_strength >= 3 then 'medium'
    else 'low'
  end as confidence,
  spend_30d as investment_30d,
  revenue_attributed_30d as revenue_30d,
  conversions_30d,
  roas_30d as roi_30d,
  profit_30d_calc as profit_30d,
  external_ad_id,
  ad_id,
  campaign_id,
  revenue_attributed_7d as revenue_attributed,
  spend_7d as spend,
  roas_7d as roas,
  case
    when roas_7d >= 3 then 'scale'
    when roas_7d >= 1.8 then 'adjust'
    else 'pause'
  end as decision,
  case
    when roas_7d >= 3 then 'scale_zone'
    when roas_7d >= 1.8 then 'adjust_zone'
    else 'pause_zone'
  end as radar_zone,
  average_ticket,
  attribution_confidence_score
from scored s;

drop materialized view if exists public.roas_30d_legacy_pre_metrics;
