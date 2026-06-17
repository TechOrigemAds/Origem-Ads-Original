-- 20260323170100_recreate_radar_view_dependents_after_contract_alignment_compat.sql
-- Compat: recreate dependent views dropped by 20260323165900, adapted to the
-- new ad_profit_radar column contract established by 20260323170000.
-- Definitions sourced from historical migrations with minimal adaptation.

begin;

-- 1. adprofitradar — from 20260309162000 (uses to_jsonb, resilient to column order)
create view public.adprofitradar
with (security_invoker = true)
as
select
  apr.tenant_id as tenantid,
  coalesce(
    nullif(to_jsonb(apr) ->> 'external_ad_id', ''),
    nullif(to_jsonb(apr) ->> 'account_ref', ''),
    nullif(to_jsonb(apr) ->> 'ad_account_id', '')
  ) as externaladid,
  coalesce(nullif(to_jsonb(apr) ->> 'platform', ''), 'unknown') as platform,
  coalesce(nullif(to_jsonb(apr) ->> 'radar_zone', ''), '') as radar_zone,
  coalesce(nullif(to_jsonb(apr) ->> 'profit_7d', '')::numeric, 0::numeric) as profit_7d,
  coalesce(nullif(to_jsonb(apr) ->> 'roi', '')::numeric, 0::numeric) as roi,
  coalesce(
    nullif(to_jsonb(apr) ->> 'spend_7d', '')::numeric,
    nullif(to_jsonb(apr) ->> 'investment_7d', '')::numeric,
    0::numeric
  ) as spend_7d,
  coalesce(nullif(to_jsonb(apr) ->> 'conversions_7d', '')::int, 0) as conversions_7d,
  coalesce(nullif(to_jsonb(apr) ->> 'latest_metric_date', '')::date, current_date) as date
from public.ad_profit_radar apr;

revoke all on public.adprofitradar from public;
grant select on public.adprofitradar to authenticated, service_role;

-- 2. ad_profit_projection — column contract from 20260409113000 (18 cols)
--    so that later CREATE OR REPLACE VIEW in 20260409113000 and 20260409170000
--    can replace without column rename errors.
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
  coalesce(apr.roi, 0)::numeric(14, 6) as roi,
  coalesce(apr.profit_7d, 0)::numeric(14, 2) as profit_7d,
  coalesce(apr.test_strength, 0)::numeric(14, 6) as test_strength,
  coalesce(apr.confidence_score, 'low')::text as confidence_score,
  ((coalesce(apr.conversions_7d, 0)::numeric / 7::numeric) * 30::numeric)::numeric(14, 2) as projected_conversions_30d,
  (((coalesce(apr.conversions_7d, 0)::numeric / 7::numeric) * 30::numeric) * coalesce(apr.average_ticket, 0))::numeric(14, 2) as projected_revenue_30d,
  ((((coalesce(apr.conversions_7d, 0)::numeric / 7::numeric) * 30::numeric) * coalesce(apr.average_ticket, 0)) - coalesce(apr.investment_30d, 0))::numeric(14, 2) as projected_profit_30d
from public.ad_profit_radar apr;

grant select on public.ad_profit_projection to authenticated, service_role;

-- 3. confidence_scores — from 20260309182000 (sources adprofitradar via to_jsonb)
create view public.confidence_scores
with (security_invoker = true)
as
with base as (
  select
    apr.*,
    coalesce(nullif(to_jsonb(apr) ->> 'spend_7d', '')::numeric, 0::numeric) as spend_7d_base,
    coalesce(nullif(to_jsonb(apr) ->> 'clicks_7d', '')::numeric, 0::numeric) as clicks_7d_base,
    coalesce(nullif(to_jsonb(apr) ->> 'revenue_gap', '')::numeric, 0::numeric) as revenue_gap_base,
    coalesce(
      nullif(to_jsonb(apr) ->> 'expected_revenue', '')::numeric,
      greatest(coalesce(nullif(to_jsonb(apr) ->> 'spend_7d', '')::numeric, 0::numeric), 1::numeric)
    ) as expected_revenue_base
  from public.adprofitradar apr
)
select
  b.*,
  least(
    1.0::numeric,
    greatest(
      0.0::numeric,
      (
        (coalesce(b.spend_7d_base, 0)::numeric / 100::numeric) +
        (coalesce(b.clicks_7d_base, 0)::numeric / 20::numeric) +
        (
          1::numeric - (
            abs(coalesce(b.revenue_gap_base, 0)::numeric) /
            nullif(greatest(coalesce(b.expected_revenue_base, 1::numeric), 1::numeric), 0::numeric)
          )
        )
      ) / 3::numeric
    )
  )::numeric(6, 5) as confidence_score
from base b
where
  coalesce(
    nullif(auth.jwt() ->> 'role', ''),
    nullif(current_setting('request.jwt.claim.role', true), '')
  ) = 'service_role'
  or b.tenantid::text = coalesce(
    nullif(auth.jwt() ->> 'tenantid', ''),
    nullif(auth.jwt() ->> 'tenant_id', ''),
    nullif(current_setting('request.jwt.claim.tenantid', true), ''),
    nullif(current_setting('request.jwt.claim.tenant_id', true), '')
  );

grant select on public.confidence_scores to authenticated, service_role;

-- 4. delayed_revenue_projection — from 20260309182000 (sources adprofitradar + conversion_delay_distribution)
create view public.delayed_revenue_projection
with (security_invoker = true)
as
with dist as (
  select
    cdd.tenantid,
    cdd.delay_bucket,
    cdd.conv_count,
    cdd.avg_ticket,
    (sum(cdd.conv_count) over (partition by cdd.tenantid))::numeric as total_conv
  from public.conversion_delay_distribution cdd
)
select
  ade.tenantid,
  ade.externaladid,
  coalesce(
    sum(
      coalesce(nullif(to_jsonb(ade) ->> 'clicks_7d', '')::numeric, 0::numeric) *
      (
        coalesce(dist.conv_count, 0)::numeric /
        nullif(coalesce(dist.total_conv, 0)::numeric, 0::numeric)
      ) *
      coalesce(dist.avg_ticket, 0::numeric)
    ),
    0::numeric
  )::numeric(14, 2) as predicted_revenue_7d
from public.adprofitradar ade
left join dist
  on dist.tenantid = ade.tenantid
where
  coalesce(
    nullif(auth.jwt() ->> 'role', ''),
    nullif(current_setting('request.jwt.claim.role', true), '')
  ) = 'service_role'
  or ade.tenantid::text = coalesce(
    nullif(auth.jwt() ->> 'tenantid', ''),
    nullif(auth.jwt() ->> 'tenant_id', ''),
    nullif(current_setting('request.jwt.claim.tenantid', true), ''),
    nullif(current_setting('request.jwt.claim.tenant_id', true), '')
  )
group by ade.tenantid, ade.externaladid;

grant select on public.delayed_revenue_projection to authenticated, service_role;

-- 5. adinsightfeed — from 20260309174000 (sources adprofitradar + ad_profit_projection)
create view public.adinsightfeed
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

revoke all on public.adinsightfeed from public;
grant select on public.adinsightfeed to authenticated, service_role;

-- 6. ad_insight_feed — from 20260309170000 (sources adinsightfeed)
create view public.ad_insight_feed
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

revoke all on public.ad_insight_feed from public;
grant select on public.ad_insight_feed to authenticated, service_role;

commit;
