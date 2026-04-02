drop materialized view if exists public.ad_profit_radar_mv_legacy_pre_metrics;

alter materialized view if exists public.ad_profit_radar_mv
  rename to ad_profit_radar_mv_legacy_pre_metrics;

create materialized view if not exists public.ad_profit_radar_mv as
with canonical_spend_daily as (
  select
    amd.tenant_id,
    amd.ad_id,
    amd.date as recorded_at,
    coalesce(amd.spend, 0)::numeric as spend
  from public.ad_metrics_daily amd
),
compatibility_spend_daily as (
  select
    d.tenant_id,
    d.ad_id,
    coalesce(d.date, d.recorded_at) as recorded_at,
    coalesce(d.spend, 0)::numeric as spend
  from public.ad_spend_daily d
  where not exists (
    select 1
    from public.ad_metrics_daily amd
    where amd.tenant_id = d.tenant_id
      and amd.ad_id = d.ad_id
      and amd.date = coalesce(d.date, d.recorded_at)
  )
),
spend_source as (
  select * from canonical_spend_daily
  union all
  select * from compatibility_spend_daily
)
select
  e.tenant_id,
  e.ad_id::text as external_ad_id,
  coalesce(
    sum(
      case
        when e.created_at >= now() - interval '7 days' then coalesce(e.revenue, 0)
        else null
      end
    ),
    0
  ) as revenue_7d,
  coalesce(
    sum(
      case
        when sd.recorded_at >= now() - interval '7 days' then sd.spend
        else null
      end
    ),
    0
  ) as spend_7d,
  case
    when coalesce(
      sum(
        case
          when sd.recorded_at >= now() - interval '7 days' then sd.spend
          else null
        end
      ),
      0
    ) = 0 then null::numeric
    else (
      coalesce(
        sum(
          case
            when e.created_at >= now() - interval '7 days' then coalesce(e.revenue, 0)
            else null
          end
        ),
        0
      ) / coalesce(
        sum(
          case
            when sd.recorded_at >= now() - interval '7 days' then sd.spend
            else null
          end
        ),
        0
      )
    )
  end as roi_7d,
  (
    coalesce(
      sum(
        case
          when e.created_at >= now() - interval '7 days' then coalesce(e.revenue, 0)
          else null
        end
      ),
      0
    ) - coalesce(
      sum(
        case
          when sd.recorded_at >= now() - interval '7 days' then sd.spend
          else null
        end
      ),
      0
    )
  ) as profit_7d,
  coalesce(
    sum(
      case
        when e.created_at >= now() - interval '30 days' then coalesce(e.revenue, 0)
        else null
      end
    ),
    0
  ) as revenue_30d,
  coalesce(
    sum(
      case
        when sd.recorded_at >= now() - interval '30 days' then sd.spend
        else null
      end
    ),
    0
  ) as spend_30d,
  case
    when coalesce(
      sum(
        case
          when sd.recorded_at >= now() - interval '7 days' then sd.spend
          else null
        end
      ),
      0
    ) = 0 then 'adjust'::text
    when (
      coalesce(
        sum(
          case
            when e.created_at >= now() - interval '7 days' then coalesce(e.revenue, 0)
            else null
          end
        ),
        0
      ) / coalesce(
        sum(
          case
            when sd.recorded_at >= now() - interval '7 days' then sd.spend
            else null
          end
        ),
        0
      )
    ) > 2.5 then 'scale'::text
    when (
      coalesce(
        sum(
          case
            when e.created_at >= now() - interval '7 days' then coalesce(e.revenue, 0)
            else null
          end
        ),
        0
      ) / coalesce(
        sum(
          case
            when sd.recorded_at >= now() - interval '7 days' then sd.spend
            else null
          end
        ),
        0
      )
    ) > 1.2 then 'adjust'::text
    else 'pause'::text
  end as decision,
  least(
    1.0,
    greatest(
      0.0,
      case
        when count(distinct e.id) > 5 then 1.0
        else count(distinct e.id)::numeric / 5::numeric
      end
    )
  ) as confidence_score,
  case
    when (
      coalesce(
        sum(
          case
            when e.created_at >= now() - interval '7 days' then coalesce(e.revenue, 0)
            else null
          end
        ),
        0
      ) - coalesce(
        sum(
          case
            when sd.recorded_at >= now() - interval '7 days' then sd.spend
            else null
          end
        ),
        0
      )
    ) > coalesce(a.average_ticket, 0) * 0.1 then 'hot'::text
    when (
      coalesce(
        sum(
          case
            when e.created_at >= now() - interval '7 days' then coalesce(e.revenue, 0)
            else null
          end
        ),
        0
      ) - coalesce(
        sum(
          case
            when sd.recorded_at >= now() - interval '7 days' then sd.spend
            else null
          end
        ),
        0
      )
    ) > coalesce(a.average_ticket, 0) * 0.02 then 'warm'::text
    else 'cold'::text
  end as radar_zone,
  count(distinct e.id) filter (where e.created_at >= now() - interval '7 days') as clicks_7d
from public.events e
left join spend_source sd
  on e.ad_id::text = sd.ad_id::text
 and sd.tenant_id = e.tenant_id
left join public.account_settings a
  on a.tenant_id = e.tenant_id
group by e.tenant_id, e.ad_id, a.average_ticket;

grant select on public.ad_profit_radar_mv to anon;
grant select on public.ad_profit_radar_mv to authenticated;
grant select on public.ad_profit_radar_mv to service_role;

create or replace view public.ad_insight_feed_v2 as
select
  tenant_id,
  external_ad_id,
  insight_type,
  severity,
  message
from (
  select
    ad_profit_radar_mv.tenant_id,
    ad_profit_radar_mv.external_ad_id,
    'money_leak'::text as insight_type,
    'high'::text as severity,
    format('Pause: ROI %.2f', ad_profit_radar_mv.roi_7d) as message
  from public.ad_profit_radar_mv
  where ad_profit_radar_mv.roi_7d is not null
    and ad_profit_radar_mv.roi_7d < 1

  union all

  select
    ad_profit_radar_mv.tenant_id,
    ad_profit_radar_mv.external_ad_id,
    'spend_without_conversion'::text as insight_type,
    'high'::text as severity,
    'Stop: spend no conversions'::text as message
  from public.ad_profit_radar_mv
  where ad_profit_radar_mv.spend_7d is not null
    and ad_profit_radar_mv.spend_7d > 0
    and ad_profit_radar_mv.roi_7d is null

  union all

  select
    ad_profit_radar_mv.tenant_id,
    ad_profit_radar_mv.external_ad_id,
    'performance_drop'::text as insight_type,
    'medium'::text as severity,
    format('Drop: profit %.2f', ad_profit_radar_mv.profit_7d) as message
  from public.ad_profit_radar_mv
  where ad_profit_radar_mv.profit_7d is not null
    and ad_profit_radar_mv.profit_7d < 0

  union all

  select
    ad_profit_radar_mv.tenant_id,
    ad_profit_radar_mv.external_ad_id,
    'scale_opportunity'::text as insight_type,
    'low'::text as severity,
    format(
      'Scale: %.2f conf %.0f%%',
      ad_profit_radar_mv.roi_7d,
      coalesce(ad_profit_radar_mv.confidence_score, 0.0) * 100
    ) as message
  from public.ad_profit_radar_mv
  where ad_profit_radar_mv.roi_7d is not null
    and ad_profit_radar_mv.roi_7d > 2.5
    and coalesce(ad_profit_radar_mv.confidence_score, 0) > 0.8

  union all

  select
    ad_profit_radar_mv.tenant_id,
    ad_profit_radar_mv.external_ad_id,
    'projection_opportunity'::text as insight_type,
    'low'::text as severity,
    'Hot radar: scale now'::text as message
  from public.ad_profit_radar_mv
  where ad_profit_radar_mv.radar_zone = 'hot'
) s;

drop materialized view if exists public.ad_profit_radar_mv_legacy_pre_metrics;
