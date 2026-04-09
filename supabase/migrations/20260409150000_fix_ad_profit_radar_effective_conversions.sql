-- 20260409150000_fix_ad_profit_radar_effective_conversions.sql
-- Incremental and idempotent: keep ad_profit_radar contract, but prevent revenue/conversion divergence.

begin;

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
    ar.order_id,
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
    count(distinct a.order_id)::int as attributed_conversions_7d,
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
    sum(coalesce(a.revenue_attributed, 0))::numeric(14, 2) as revenue_attributed_30d,
    count(distinct a.order_id)::int as attributed_conversions_30d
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
    coalesce(r7.attributed_conversions_7d, 0)::int as attributed_conversions_7d,
    coalesce(r30.attributed_conversions_30d, 0)::int as attributed_conversions_30d,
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
    greatest(j.conversions_7d, j.attributed_conversions_7d)::int as conversions_7d_effective,
    greatest(j.conversions_30d, j.attributed_conversions_30d)::int as conversions_30d_effective,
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
  conversions_7d_effective as conversions_7d,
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
  conversions_30d_effective as conversions_30d,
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

grant select on public.ad_profit_radar to authenticated, service_role;

commit;
