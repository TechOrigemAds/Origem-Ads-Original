-- 20260309174000_money_leak_v5.sql
-- Money Leak Detector v5: adds scale/projection opportunities and moneyleak fallback.
-- Incremental and idempotent: only updates public.adinsightfeed.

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
  -- MoneyLeak: negative profit with explicit radar_zone or fallback when zone is missing.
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
  where profit_7d < 0
    and date >= current_date - interval '14 days'
    and (
      radar_zone in ('money_leak', 'losing_money')
      or (coalesce(radar_zone, '') = '' and spend_7d >= 100)
    )

  union all

  -- SpendWithoutConversion: high spend and zero conversion.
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

  -- PerformanceDrop: drop >30% vs tenant average over 30 days.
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

  union all

  -- ScaleOpportunity: high ROI with low spend.
  select
    tenantid,
    externaladid,
    platform,
    'scaleopportunity'::text as insighttype,
    'high'::text as severity,
    concat(
      'ROI ',
      round(coalesce(roi, 0)::numeric, 2)::text,
      ' mas so R$ ',
      round(spend_7d::numeric, 2)::text,
      ' em 7d - escale!'
    )::text as message,
    greatest((spend_7d * (roi - 1) * 3)::numeric(14, 2), 0::numeric(14, 2)) as gap_value,
    now()::timestamptz as created_at
  from public.adprofitradar
  where roi > 3
    and spend_7d < 200
    and spend_7d > 0

  union all

  -- ProjectionOpportunity: positive 30d projected profit.
  select
    app.tenant_id as tenantid,
    coalesce(app.ad_account_id::text, app.account_name, 'projection-opportunity')::text as externaladid,
    coalesce(app.platform, 'other')::text as platform,
    'projectionopportunity'::text as insighttype,
    case
      when app.projected_profit_30d > 500 then 'high'
      when app.projected_profit_30d > 100 then 'medium'
      else 'low'
    end::text as severity,
    concat(
      'Projecao positiva de R$ ',
      round(app.projected_profit_30d::numeric, 2)::text,
      ' nos proximos 30d'
    )::text as message,
    round(app.projected_profit_30d::numeric, 2)::numeric(14, 2) as gap_value,
    now()::timestamptz as created_at
  from public.ad_profit_projection app
  where coalesce(app.projected_profit_30d, 0) > 0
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

grant select on public.adinsightfeed to authenticated, service_role;

commit;
