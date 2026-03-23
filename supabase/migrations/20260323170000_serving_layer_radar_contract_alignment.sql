-- 20260323170000_serving_layer_radar_contract_alignment.sql
-- Objective: keep legacy contract stable while exposing canonical ad-level columns.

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
      nullif(to_jsonb(ar) ->> 'campaign_id', ''),
      nullif(ar.metadata ->> 'campaign_id', '')
    ) as campaign_id,
    coalesce(o.created_at, ar.created_at, now())::date as computed_date,
    coalesce(
      ar.attributed_revenue,
      (coalesce((to_jsonb(o) ->> 'revenue')::numeric, 0::numeric) * coalesce(ar.credit, 0::numeric))::numeric(14, 2),
      0::numeric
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
    j.*,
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
  -- Legacy-first (must preserve names/order/types for dependent views).
  s.tenant_id,
  s.ad_id as ad_account_id,
  s.external_ad_id as account_ref,
  s.ad_name as account_name,
  s.platform,
  'active'::text as status,
  s.spend_7d as investment_7d,
  s.revenue_attributed_7d as revenue_7d,
  s.conversions_7d,
  s.roas_7d as roi,
  s.profit_7d_calc as profit_7d,
  s.test_strength,
  case
    when s.test_strength >= 10 then 'high'
    when s.test_strength >= 3 then 'medium'
    else 'low'
  end as confidence_score,
  case
    when s.test_strength >= 10 then 'high'
    when s.test_strength >= 3 then 'medium'
    else 'low'
  end as confidence,
  s.spend_30d as investment_30d,
  s.revenue_attributed_30d as revenue_30d,
  s.conversions_30d,
  s.roas_30d as roi_30d,
  s.profit_30d_calc as profit_30d,

  -- Canonical ad-level contract (new columns appended).
  s.external_ad_id,
  s.ad_id,
  s.campaign_id,
  s.revenue_attributed_7d as revenue_attributed,
  s.spend_7d as spend,
  s.roas_7d as roas,
  case
    when s.roas_7d >= 3 then 'scale'
    when s.roas_7d >= 1.8 then 'adjust'
    else 'pause'
  end as decision,
  case
    when s.roas_7d >= 3 then 'scale_zone'
    when s.roas_7d >= 1.8 then 'adjust_zone'
    else 'pause_zone'
  end as radar_zone,
  s.average_ticket,
  s.attribution_confidence_score
from scored s;
