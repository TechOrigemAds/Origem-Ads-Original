create or replace view public.attribution_tracking_health_v as
with classified as (
  select
    ar.tenant_id,
    ar.id as attribution_id,
    ar.tracking_id as attribution_tracking_id,
    ar.order_id,
    o.id as order_match_id,
    o.external_order_id,
    o.tracking_id as order_tracking_id,
    case
      when ar.tracking_id is not null then null
      when ar.order_id is null then 'order_id_null'
      when o.id is null then 'order_id_sem_match_em_orders'
      when o.external_order_id is null then 'orders.external_order_id_null'
      when o.external_order_id not like 'trk:%' then 'orders.external_order_id_sem_padrao_trk'
      when o.tracking_id is null or btrim(o.tracking_id) = '' then 'orders.tracking_id_null_pos_backfill'
      else 'causa_nao_classificada'
    end as break_cause
  from public.attribution_results ar
  left join public.orders o
    on o.id = ar.order_id
   and o.tenant_id = ar.tenant_id
)
select
  tenant_id,
  count(*)::bigint as attribution_total,
  count(attribution_tracking_id)::bigint as attribution_with_tracking_id,
  count(*) filter (where attribution_tracking_id is null)::bigint as attribution_without_tracking_id,
  count(*) filter (
    where attribution_tracking_id is null
      and break_cause in (
        'order_id_null',
        'order_id_sem_match_em_orders',
        'orders.external_order_id_null',
        'orders.external_order_id_sem_padrao_trk',
        'orders.tracking_id_null_pos_backfill',
        'causa_nao_classificada'
      )
  )::bigint as broken_attribution_count
from classified
group by tenant_id;
