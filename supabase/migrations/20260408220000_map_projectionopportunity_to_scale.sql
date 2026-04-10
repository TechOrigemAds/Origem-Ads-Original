-- 20260408220000_map_projectionopportunity_to_scale.sql
-- Incremental, idempotent: expands semantic decision mapping in public.ad_insight_feed.

begin;

create or replace view public.ad_insight_feed
with (security_invoker = true)
as
select
  i.tenantid::uuid as tenant_id,
  null::uuid as ad_id,
  null::text as ad_name,
  i.platform::text as platform,
  null::date as period_start,
  null::date as period_end,
  case
    when i.insighttype = 'spendwithoutconversion' then 'PAUSE'
    when i.insighttype = 'moneyleak' and i.severity = 'high' then 'PAUSE'
    when i.insighttype = 'moneyleak' then 'ADJUST'
    when i.insighttype = 'performancedrop' then 'ADJUST'
    when i.insighttype in (
      'scaleopportunity',
      'scale_opportunity',
      'projectionopportunity',
      'projection_opportunity'
    ) then 'SCALE'
    else 'OBSERVE'
  end::text as decision,
  case
    when i.severity = 'high' then 'high'
    when i.severity = 'medium' then 'medium'
    else 'low'
  end::text as confidence,
  case
    when i.severity = 'high' then 'high'
    when i.severity = 'medium' then 'medium'
    else 'low'
  end::text as confidence_score,
  null::numeric(14, 6) as roi,
  null::numeric(14, 6) as roi_30d,
  null::numeric(14, 2) as revenue_7d,
  null::numeric(14, 2) as revenue_30d,
  case
    when i.insighttype = 'spendwithoutconversion' then i.gap_value::numeric(14, 2)
    else null::numeric(14, 2)
  end as spend_7d,
  null::numeric(14, 2) as spend_30d,
  case
    when i.insighttype = 'spendwithoutconversion' then 0::int
    else null::int
  end as conversions_7d,
  null::int as conversions_30d,
  null::numeric(14, 2) as average_ticket,
  case
    when i.insighttype in ('moneyleak', 'performancedrop') then (-abs(i.gap_value))::numeric(14, 2)
    else null::numeric(14, 2)
  end as profit_7d,
  null::numeric(14, 2) as gross_profit_30d,
  null::numeric(14, 6) as test_strength,
  i.insighttype::text as insight_type,
  i.message::text as recommendation,
  i.message::text as rationale,
  i.created_at::timestamptz as generated_at,
  i.severity::text as severity,
  i.message::text as message,
  i.gap_value::numeric(14, 2) as gap_value,
  i.created_at::timestamptz as created_at,
  i.externaladid::text as external_ad_id
from public.adinsightfeed i;

grant select on public.ad_insight_feed to authenticated, service_role;

commit;
