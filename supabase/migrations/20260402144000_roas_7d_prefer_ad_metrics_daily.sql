drop materialized view if exists public.roas_7d_legacy_pre_metrics;

alter materialized view if exists public.roas_7d
  rename to roas_7d_legacy_pre_metrics;

create materialized view if not exists public.roas_7d as
with sales_window as (
  select
    sda.tenant_id,
    sda.ad_id,
    sum(sda.confirmed_sales)::int as sales_7d,
    sum(sda.net_revenue)::numeric(14, 2) as revenue_7d
  from public.sales_daily_agg sda
  where sda.day >= (current_date - interval '6 day')::date
  group by sda.tenant_id, sda.ad_id
),
canonical_spend_daily as (
  select
    amd.tenant_id,
    amd.ad_id,
    amd.date as day,
    coalesce(amd.spend, 0)::numeric as spend
  from public.ad_metrics_daily amd
  where amd.date >= (current_date - interval '6 day')::date
),
compatibility_spend_daily as (
  select
    d.tenant_id,
    d.ad_id,
    coalesce(d.date, d.recorded_at) as day,
    coalesce(d.spend, 0)::numeric as spend
  from public.ad_spend_daily d
  where coalesce(d.date, d.recorded_at) >= (current_date - interval '6 day')::date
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
    sum(d.spend)::numeric(14, 2) as spend_7d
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
  coalesce(sw.sales_7d, 0)::int as sales_7d,
  coalesce(sw.revenue_7d, 0)::numeric(14, 2) as revenue_7d,
  coalesce(spw.spend_7d, 0)::numeric(14, 2) as spend_7d,
  case
    when coalesce(spw.spend_7d, 0) > 0
      then (coalesce(sw.revenue_7d, 0) / spw.spend_7d)::numeric(14, 6)
    else 0::numeric
  end as roas_7d
from keys k
left join sales_window sw
  on sw.tenant_id = k.tenant_id
 and sw.ad_id = k.ad_id
left join spend_window spw
  on spw.tenant_id = k.tenant_id
 and spw.ad_id = k.ad_id;

create unique index if not exists idx_roas_7d_tenant_ad
  on public.roas_7d (tenant_id, ad_id);

revoke all on public.roas_7d from public;
revoke all on public.roas_7d from anon;
revoke all on public.roas_7d from authenticated;
grant select on public.roas_7d to service_role;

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

drop materialized view if exists public.roas_7d_legacy_pre_metrics;
