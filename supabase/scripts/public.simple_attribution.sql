-- public.simple_attribution.sql
-- VIEW determinística: 1 order -> 1 click elegível (mais recente por phone_hash)

create or replace view public.simple_attribution as
select
  o.tenant_id,
  o.id as order_id,
  ce.id as click_event_id,
  ce.ad_id as external_ad_id,
  tl.campaign_id,
  o.revenue,
  1.0 as credit,
  1.0 as confidence_score,
  'deterministic_phone_hash_last_click' as attribution_method,
  ce."timestamp" as attributed_at
from public.orders o
join public.click_events ce
  on ce.tenant_id = o.tenant_id
  and ce.phone_hash = o.phone_hash
  and ce."timestamp" <= o."timestamp"
  and ce."timestamp" = (
    select max(ce2."timestamp")
    from public.click_events ce2
    where ce2.tenant_id = o.tenant_id
      and ce2.phone_hash = o.phone_hash
      and ce2."timestamp" <= o."timestamp"
  )
left join public.tracking_links tl
  on ce.tracking_link_id = tl.id;
