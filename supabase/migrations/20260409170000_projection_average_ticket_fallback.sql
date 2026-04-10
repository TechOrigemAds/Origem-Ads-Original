-- 20260409170000_projection_average_ticket_fallback.sql
-- Preserve current contract of ad_profit_projection.
-- Only change: projection uses effective_average_ticket fallback when average_ticket is zero/missing.

create or replace view public.ad_profit_projection as
with base as (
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
    case
      when coalesce(apr.average_ticket, 0) > 0 then coalesce(apr.average_ticket, 0)::numeric
      when coalesce(apr.conversions_7d, 0) > 0 then (
        coalesce(apr.revenue_7d, 0)::numeric / nullif(coalesce(apr.conversions_7d, 0)::numeric, 0)
      )
      else 0::numeric
    end as effective_average_ticket
  from public.ad_profit_radar apr
)
select
  b.tenant_id,
  b.ad_account_id,
  b.platform,
  b.account_name,
  b.average_ticket,
  b.conversions_7d,
  b.revenue_7d,
  b.investment_7d,
  b.conversions_30d,
  b.revenue_30d,
  b.investment_30d,
  b.roi,
  b.profit_7d,
  b.test_strength,
  b.confidence_score,
  ((b.conversions_7d::numeric / 7::numeric) * 30::numeric)::numeric(14, 2) as projected_conversions_30d,
  ((((b.conversions_7d::numeric / 7::numeric) * 30::numeric) * b.effective_average_ticket)::numeric(14, 2)) as projected_revenue_30d,
  (((((b.conversions_7d::numeric / 7::numeric) * 30::numeric) * b.effective_average_ticket) - b.investment_30d)::numeric(14, 2)) as projected_profit_30d
from base b;

grant select on public.ad_profit_projection to authenticated, service_role;
