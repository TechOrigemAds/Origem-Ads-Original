-- 20260409133000_align_adinsightfeed_growth_source_canonical.sql
-- Incremental and idempotent: keep adinsightfeed contract, but source growth/risk from canonical ad_profit_radar.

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
  select
    radar.tenant_id as tenantid,
    radar.external_ad_id::text as externaladid,
    coalesce(radar.platform, 'other')::text as platform,
    'moneyleak'::text as insighttype,
    case
      when abs(coalesce(radar.profit_7d, 0)) > 500 then 'high'
      when abs(coalesce(radar.profit_7d, 0)) > 100 then 'medium'
      else 'low'
    end::text as severity,
    concat(
      'Anuncio queimando R$ ',
      round(abs(coalesce(radar.profit_7d, 0))::numeric, 2)::text,
      ' em 7d (ROI ',
      round(coalesce(radar.roi, 0)::numeric, 2)::text,
      'x)'
    )::text as message,
    abs(coalesce(radar.profit_7d, 0))::numeric(14, 2) as gap_value,
    now()::timestamptz as created_at
  from public.ad_profit_radar radar
  where coalesce(radar.profit_7d, 0) < 0
    and (
      radar.radar_zone in ('money_leak', 'losing_money')
      or (coalesce(radar.radar_zone, '') = '' and coalesce(radar.spend, radar.investment_7d, 0) >= 100)
    )

  union all

  select
    radar.tenant_id as tenantid,
    radar.external_ad_id::text as externaladid,
    coalesce(radar.platform, 'other')::text as platform,
    'spendwithoutconversion'::text as insighttype,
    'high'::text as severity,
    concat('R$ ', round(coalesce(radar.spend, radar.investment_7d, 0)::numeric, 2)::text, ' gastos sem 1 venda em 7d')::text as message,
    coalesce(radar.spend, radar.investment_7d, 0)::numeric(14, 2) as gap_value,
    now()::timestamptz as created_at
  from public.ad_profit_radar radar
  where coalesce(radar.conversions_7d, 0) = 0
    and coalesce(radar.spend, radar.investment_7d, 0) > 100

  union all

  select
    base.tenant_id as tenantid,
    base.external_ad_id::text as externaladid,
    coalesce(base.platform, 'other')::text as platform,
    'performancedrop'::text as insighttype,
    'medium'::text as severity,
    'Queda 35% em profit vs media da conta'::text as message,
    coalesce(base.profit_7d, 0)::numeric(14, 2) as gap_value,
    now()::timestamptz as created_at
  from public.ad_profit_radar base
  where coalesce(base.profit_7d, 0) < 0.7 * (
    select avg(coalesce(ref.profit_7d, 0))
    from public.ad_profit_radar ref
    where ref.tenant_id = base.tenant_id
  )

  union all

  select
    radar.tenant_id as tenantid,
    radar.external_ad_id::text as externaladid,
    coalesce(radar.platform, 'other')::text as platform,
    'scaleopportunity'::text as insighttype,
    'high'::text as severity,
    concat(
      'ROI ',
      round(coalesce(radar.roi, 0)::numeric, 2)::text,
      ' mas so R$ ',
      round(coalesce(radar.spend, radar.investment_7d, 0)::numeric, 2)::text,
      ' em 7d - escale!'
    )::text as message,
    greatest(
      (
        coalesce(radar.spend, radar.investment_7d, 0) *
        (coalesce(radar.roi, 0) - 1) *
        3
      )::numeric(14, 2),
      0::numeric(14, 2)
    ) as gap_value,
    now()::timestamptz as created_at
  from public.ad_profit_radar radar
  where coalesce(radar.roi, 0) > 3
    and coalesce(radar.spend, radar.investment_7d, 0) < 200
    and coalesce(radar.spend, radar.investment_7d, 0) > 0

  union all

  select
    proj.tenant_id as tenantid,
    coalesce(proj.ad_account_id::text, proj.account_name, 'projection-opportunity')::text as externaladid,
    coalesce(proj.platform, 'other')::text as platform,
    'projectionopportunity'::text as insighttype,
    case
      when coalesce(proj.projected_profit_30d, 0) > 500 then 'high'
      when coalesce(proj.projected_profit_30d, 0) > 100 then 'medium'
      else 'low'
    end::text as severity,
    concat(
      'Projecao positiva de R$ ',
      round(coalesce(proj.projected_profit_30d, 0)::numeric, 2)::text,
      ' nos proximos 30d'
    )::text as message,
    round(coalesce(proj.projected_profit_30d, 0)::numeric, 2)::numeric(14, 2) as gap_value,
    now()::timestamptz as created_at
  from public.ad_profit_projection proj
  where coalesce(proj.projected_profit_30d, 0) > 0
) as insights
where
  coalesce(
    nullif(auth.jwt() ->> 'role', ''),
    nullif(current_setting('request.jwt.claim.role', true), '')
  ) = 'service_role'
  or insights.tenantid::text = coalesce(
    nullif(auth.jwt() ->> 'tenantid', ''),
    nullif(auth.jwt() ->> 'tenant_id', ''),
    nullif(current_setting('request.jwt.claim.tenantid', true), ''),
    nullif(current_setting('request.jwt.claim.tenant_id', true), '')
  )
order by created_at desc;

grant select on public.adinsightfeed to authenticated, service_role;

commit;
