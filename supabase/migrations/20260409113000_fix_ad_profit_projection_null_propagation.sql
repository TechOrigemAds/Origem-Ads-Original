-- 20260409113000_fix_ad_profit_projection_null_propagation.sql
-- Incremental and idempotent: prevents null propagation in projected fields.

begin;

create or replace view public.ad_profit_projection as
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
  ((((coalesce(apr.conversions_7d, 0)::numeric / 7::numeric) * 30::numeric) * coalesce(apr.average_ticket, 0))::numeric(14, 2)) as projected_revenue_30d,
  (((((coalesce(apr.conversions_7d, 0)::numeric / 7::numeric) * 30::numeric) * coalesce(apr.average_ticket, 0)) - coalesce(apr.investment_30d, 0))::numeric(14, 2)) as projected_profit_30d
from public.ad_profit_radar apr;

grant select on public.ad_profit_projection to authenticated, service_role;

commit;
