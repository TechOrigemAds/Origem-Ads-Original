-- public.ad_profit_radar_v2.sql
-- Conservative, MVP-safe version: uses simple_attribution for revenue, ad_metrics_daily for spend, preserves all columns of ad_profit_radar, does NOT replace the original view.

create or replace view public.ad_profit_radar_v2 as
with spend_agg as (
  select
    amd.tenant_id,
    coalesce(amd.external_ad_id, amd.ad_id::text) as external_ad_id,
    max(amd.campaign_id) as campaign_id,
    max(amd.platform) as platform,
    sum(case when amd.date >= (current_date - interval '6 day')::date then amd.spend else 0 end)::numeric(14,2) as spend_7d,
    sum(case when amd.date >= (current_date - interval '29 day')::date then amd.spend else 0 end)::numeric(14,2) as spend_30d,
    sum(case when amd.date >= (current_date - interval '6 day')::date then amd.conversions else 0 end)::int as conversions_7d,
    sum(case when amd.date >= (current_date - interval '29 day')::date then amd.conversions else 0 end)::int as conversions_30d,
    max(amd.ad_id) as ad_id
  from public.ad_metrics_daily amd
  group by amd.tenant_id, coalesce(amd.external_ad_id, amd.ad_id::text)
),
revenue_agg_7d as (
  select
    sa.tenant_id,
    sa.external_ad_id,
    sum(sa.revenue)::numeric(14,2) as revenue_attributed_7d
  from public.simple_attribution sa
  where sa.attributed_at >= (current_date - interval '6 day')::date
  group by sa.tenant_id, sa.external_ad_id
),
revenue_agg_30d as (
  select
    sa.tenant_id,
    sa.external_ad_id,
    sum(sa.revenue)::numeric(14,2) as revenue_attributed_30d
  from public.simple_attribution sa
  where sa.attributed_at >= (current_date - interval '29 day')::date
  group by sa.tenant_id, sa.external_ad_id
),
joined as (
  select
    s.tenant_id,
    s.ad_id,
    s.external_ad_id,
    s.campaign_id,
    s.platform,
    s.spend_7d,
    s.spend_30d,
    s.conversions_7d,
    s.conversions_30d,
    coalesce(r7.revenue_attributed_7d, 0)::numeric(14,2) as revenue_attributed_7d,
    coalesce(r30.revenue_attributed_30d, 0)::numeric(14,2) as revenue_attributed_30d
  from spend_agg s
  left join revenue_agg_7d r7
    on r7.tenant_id = s.tenant_id and r7.external_ad_id = s.external_ad_id
  left join revenue_agg_30d r30
    on r30.tenant_id = s.tenant_id and r30.external_ad_id = s.external_ad_id
)
select
  j.tenant_id,
  j.external_ad_id,
  j.campaign_id,
  j.revenue_attributed_7d as revenue_attributed,
  j.spend_7d as spend,
  case when j.spend_7d > 0 then (j.revenue_attributed_7d / nullif(j.spend_7d, 0))::numeric(14,6) else 0::numeric(14,6) end as roas,
  (j.revenue_attributed_7d - j.spend_7d)::numeric(14,2) as profit_7d,
  j.spend_30d as investment_30d,
  j.revenue_attributed_30d as revenue_30d,
  j.conversions_7d,
  j.conversions_30d,
  case when j.spend_30d > 0 then (j.revenue_attributed_30d / nullif(j.spend_30d, 0))::numeric(14,6) else 0::numeric(14,6) end as roi_30d,
  (j.revenue_attributed_30d - j.spend_30d)::numeric(14,2) as profit_30d
from joined j;

-- Notas:
-- - ad_id (UUID) e external_ad_id (TEXT) podem divergir: simple_attribution usa ce.ad_id (tracking), ad_metrics_daily pode ter ambos.
-- - O join é feito por tenant_id + external_ad_id (string), garantindo compatibilidade máxima sem perder granularidade.
-- - Nenhuma coluna da ad_profit_radar original é removida; consumidores podem migrar para v2 sem risco.
