-- 20260309170000_money_leak_v4.sql
-- Money Leak Detector v4: Profit Leak + Auto-Insights (March 2026)
-- Incremental, idempotent and backward-compatible rollout.

begin;

create or replace view public.adinsightfeed
with (security_invoker = true)
as
select
  tenantid,
  externaladid,
  platform,
  insighttype,
  severity,
  message,
  gap_value,
  created_at
from (
  -- MoneyLeak: negative profit and high spend
  select
    tenantid,
    externaladid,
    platform,
    'moneyleak'::text as insighttype,
    case
      when abs(profit_7d) > 500 then 'high'
      when abs(profit_7d) > 100 then 'medium'
      else 'low'
    end::text as severity,
    concat(
      'Anuncio queimando R$ ',
      round(abs(profit_7d)::numeric, 2)::text,
      ' em 7d (ROI ',
      round(coalesce(roi, 0)::numeric, 2)::text,
      'x)'
    )::text as message,
    abs(profit_7d)::numeric(14, 2) as gap_value,
    now()::timestamptz as created_at
  from public.adprofitradar
  where radar_zone in ('money_leak', 'losing_money')
    and profit_7d < 0
    and date >= current_date - interval '14 days'

  union all

  -- SpendWithoutConversion: high spend and zero conversion
  select
    tenantid,
    externaladid,
    platform,
    'spendwithoutconversion'::text as insighttype,
    'high'::text as severity,
    concat('R$ ', round(spend_7d::numeric, 2)::text, ' gastos sem 1 venda em 7d')::text as message,
    spend_7d::numeric(14, 2) as gap_value,
    now()::timestamptz as created_at
  from public.adprofitradar
  where conversions_7d = 0
    and spend_7d > 100

  union all

  -- PerformanceDrop: drop over 30% vs tenant average
  select
    ar1.tenantid,
    ar1.externaladid,
    ar1.platform,
    'performancedrop'::text as insighttype,
    'medium'::text as severity,
    'Queda 35% em profit vs media da conta'::text as message,
    ar1.profit_7d::numeric(14, 2) as gap_value,
    now()::timestamptz as created_at
  from public.adprofitradar ar1
  where ar1.profit_7d < 0.7 * (
    select avg(ar2.profit_7d)
    from public.adprofitradar ar2
    where ar2.tenantid = ar1.tenantid
      and ar2.date >= current_date - interval '30 days'
  )
) as leaks
where
  coalesce(
    nullif(auth.jwt() ->> 'role', ''),
    nullif(current_setting('request.jwt.claim.role', true), '')
  ) = 'service_role'
  or leaks.tenantid::text = coalesce(
    nullif(auth.jwt() ->> 'tenantid', ''),
    nullif(auth.jwt() ->> 'tenant_id', ''),
    nullif(current_setting('request.jwt.claim.tenantid', true), ''),
    nullif(current_setting('request.jwt.claim.tenant_id', true), '')
  )
order by created_at desc;

-- Compatibility wrapper for existing API consumers (/api/radar) expecting ad_insight_feed shape.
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
  null::text as decision,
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

grant select on public.adinsightfeed to authenticated, service_role;
grant select on public.ad_insight_feed to authenticated, service_role;

commit;
