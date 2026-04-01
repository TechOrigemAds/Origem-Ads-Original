-- Backfill conservador e idempotente de tracking_id canônico

-- 1) orders.tracking_id via external_order_id legado (somente quando seguro)
update public.orders
set tracking_id = nullif(substring(external_order_id from 5), '')
where tracking_id is null
  and external_order_id like 'trk:%'
  and nullif(substring(external_order_id from 5), '') is not null;

-- 2) attribution_results.tracking_id via join seguro com orders.id
update public.attribution_results ar
set tracking_id = o.tracking_id
from public.orders o
where ar.tracking_id is null
  and ar.order_id is not null
  and o.id = ar.order_id
  and o.tenant_id = ar.tenant_id
  and o.tracking_id is not null
  and nullif(btrim(o.tracking_id), '') is not null;
