-- 20260308_finalize_profit_radar_layer.sql
-- Incremental aggregated-layer consolidation with API compatibility preservation.
-- Conservative decision: ad_attributed_revenue_v now exposes computed_date and is
-- used as the revenue source for profit radar windows.

create or replace view public.ad_attributed_revenue_v as
with attributed as (
  select
    ar.tenant_id,
    ar.external_ad_id,
    coalesce(
      nullif(to_jsonb(ar) ->> 'campaign_id', ''),
      nullif(ar.metadata ->> 'campaign_id', '')
    ) as campaign_id,
    ar.order_id,
    (coalesce((to_jsonb(o) ->> 'revenue')::numeric, 0::numeric) * coalesce(ar.credit, 0::numeric))::numeric(14, 2) as revenue_attributed,
    coalesce(ar.confidence_score, 0)::numeric(6, 5) as confidence_score,
    coalesce(ar.created_at, now()) as computed_at
  from public.attribution_results ar
  left join public.orders o
    on o.id = ar.order_id
   and o.tenant_id = ar.tenant_id
  where ar.external_ad_id is not null
    and btrim(ar.external_ad_id) <> ''
)
select
  a.tenant_id,
  a.external_ad_id,
  a.campaign_id,
  a.order_id,
  a.revenue_attributed,
  a.confidence_score,
  a.computed_at,
  a.computed_at::date as computed_date
from attributed a;

-- ad_profit_radar changes its column order/name contract in this migration.
-- Recreate the direct dependent view first, then recreate ad_profit_radar
-- explicitly instead of relying on CREATE OR REPLACE to rename columns.
drop view if exists public.ad_profit_projection;
drop view if exists public.ad_profit_radar;

create view public.ad_profit_radar as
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
rev_7d as (
  select
    ar.tenant_id,
    ar.external_ad_id,
    max(ar.campaign_id) as campaign_id,
    sum(coalesce(ar.revenue_attributed, 0))::numeric(14, 2) as revenue_attributed_7d,
    avg(coalesce(ar.confidence_score, 0))::numeric(6, 5) as attribution_confidence_score
  from public.ad_attributed_revenue_v ar
  where ar.computed_date >= (current_date - interval '6 day')::date
  group by ar.tenant_id, ar.external_ad_id
),
rev_30d as (
  select
    ar.tenant_id,
    ar.external_ad_id,
    max(ar.campaign_id) as campaign_id,
    sum(coalesce(ar.revenue_attributed, 0))::numeric(14, 2) as revenue_attributed_30d
  from public.ad_attributed_revenue_v ar
  where ar.computed_date >= (current_date - interval '29 day')::date
  group by ar.tenant_id, ar.external_ad_id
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
  s.tenant_id,
  s.external_ad_id,
  s.campaign_id,
  s.revenue_attributed_7d as revenue_attributed,
  s.spend_7d as spend,
  s.roas_7d as roas,
  s.profit_7d_calc as profit_7d,
  coalesce(
    de.decision,
    case
      when s.roas_7d >= 3 then 'scale'
      when s.roas_7d >= 1.8 then 'adjust'
      else 'pause'
    end
  ) as decision,
  coalesce(
    de.confidence_score,
    case
      when s.test_strength >= 10 then 'high'
      when s.test_strength >= 3 then 'medium'
      else 'low'
    end
  ) as confidence_score,
  case
    when s.roas_7d >= 3 then 'scale_zone'
    when s.roas_7d >= 1.8 then 'adjust_zone'
    else 'pause_zone'
  end as radar_zone,

  -- Legacy compatibility for /api/radar and /api/analyze.
  s.external_ad_id as ad_account_id,
  s.external_ad_id as account_ref,
  s.ad_name as account_name,
  s.platform,
  'active'::text as status,
  s.spend_7d as investment_7d,
  s.revenue_attributed_7d as revenue_7d,
  s.conversions_7d,
  s.spend_30d as investment_30d,
  s.revenue_attributed_30d as revenue_30d,
  s.conversions_30d,
  s.roas_30d as roi_30d,
  s.profit_30d_calc as profit_30d,
  s.average_ticket,
  s.test_strength,
  coalesce(
    de.confidence,
    case
      when s.test_strength >= 10 then 'high'
      when s.test_strength >= 3 then 'medium'
      else 'low'
    end
  ) as confidence
from scored s
left join public.ad_decision_engine de
  on de.tenant_id = s.tenant_id
 and de.ad_id = s.ad_id;
create view public.ad_profit_projection as
select
  apr.tenant_id,
  apr.ad_account_id,
  apr.platform,
  apr.account_name,
  coalesce(apr.average_ticket, 0)::numeric(14, 2) as average_ticket,
  coalesce(apr.conversions_7d, 0)::int as conversions_7d,
  coalesce(apr.revenue_7d, 0)::numeric(14, 2) as revenue_7d,
  coalesce(apr.investment_7d, 0)::numeric(14, 2) as investment_7d,
  coalesce(apr.conversions_30d, 0)::int as conversions_30d,
  coalesce(apr.revenue_30d, 0)::numeric(14, 2) as revenue_30d,
  coalesce(apr.investment_30d, 0)::numeric(14, 2) as investment_30d,
  ((coalesce(apr.conversions_7d, 0)::numeric / 7::numeric) * 30::numeric)::numeric(14, 2) as projected_conversions_30d,
  (((coalesce(apr.conversions_7d, 0)::numeric / 7::numeric) * 30::numeric) * coalesce(apr.average_ticket, 0))::numeric(14, 2) as projected_revenue_30d,
  ((((coalesce(apr.conversions_7d, 0)::numeric / 7::numeric) * 30::numeric) * coalesce(apr.average_ticket, 0)) - coalesce(apr.investment_30d, 0))::numeric(14, 2) as projected_profit_30d
from public.ad_profit_radar apr;
