-- Seed piloto idempotente para tenants de smoke de preview/comparison.
-- REGRA DESTE ARQUIVO: somente preparacao de dados. Nao executa refresh automaticamente.
-- Execute manualmente em ambiente de teste/homologacao quando quiser validar o fluxo.

begin;

with tenant_models as (
  select *
  from (
    values
      ('smoke_preview_none_01',              'f9f2a3d8-8c27-4d7e-9e52-8d250c750101'::uuid, 'NONE'),
      ('smoke_preview_partial_conv_01',      'f9f2a3d8-8c27-4d7e-9e52-8d250c750102'::uuid, 'PARTIAL_CONV'),
      ('smoke_preview_partial_sales_01',     'f9f2a3d8-8c27-4d7e-9e52-8d250c750103'::uuid, 'PARTIAL_SALES'),
      ('smoke_preview_nocomp_01',            'f9f2a3d8-8c27-4d7e-9e52-8d250c750104'::uuid, 'NOCOMP'),
      ('smoke_preview_full_01',              'f9f2a3d8-8c27-4d7e-9e52-8d250c750105'::uuid, 'FULL'),
      ('smoke_preview_actsub_full_01',       'f9f2a3d8-8c27-4d7e-9e52-8d250c750106'::uuid, 'ACTSUB_FULL')
  ) as t(tenant_name, tenant_id, model)
),
upsert_tenants as (
  insert into public.tenants (id, name, created_at)
  select tm.tenant_id, tm.tenant_name, now()
  from tenant_models tm
  on conflict (id) do update
    set name = excluded.name
  returning id
)
select count(*) from upsert_tenants;

insert into public.tracking_links (
  id,
  tenant_id,
  name,
  slug,
  destination_type,
  phone_number,
  prefill_message,
  active,
  metadata,
  created_at,
  updated_at
)
values
  ('4d1e802f-99e8-4d49-8bb7-ecfb306a0101'::uuid, 'f9f2a3d8-8c27-4d7e-9e52-8d250c750101'::uuid, 'Origem NONE A', 'smoke-none-a', 'whatsapp', '5511990000001', 'Oi, vim pelo link {ref}', true, '{"model":"NONE"}'::jsonb, now(), now()),

  ('4d1e802f-99e8-4d49-8bb7-ecfb306a0201'::uuid, 'f9f2a3d8-8c27-4d7e-9e52-8d250c750102'::uuid, 'Origem PCONV A', 'smoke-pconv-a', 'whatsapp', '5511990000002', 'Oi, vim pelo link {ref}', true, '{"model":"PARTIAL_CONV"}'::jsonb, now(), now()),
  ('4d1e802f-99e8-4d49-8bb7-ecfb306a0202'::uuid, 'f9f2a3d8-8c27-4d7e-9e52-8d250c750102'::uuid, 'Origem PCONV B', 'smoke-pconv-b', 'whatsapp', '5511990000003', 'Oi, vim pelo link {ref}', true, '{"model":"PARTIAL_CONV"}'::jsonb, now(), now()),

  ('4d1e802f-99e8-4d49-8bb7-ecfb306a0301'::uuid, 'f9f2a3d8-8c27-4d7e-9e52-8d250c750103'::uuid, 'Origem PSALES A', 'smoke-psales-a', 'whatsapp', '5511990000004', 'Oi, vim pelo link {ref}', true, '{"model":"PARTIAL_SALES"}'::jsonb, now(), now()),
  ('4d1e802f-99e8-4d49-8bb7-ecfb306a0302'::uuid, 'f9f2a3d8-8c27-4d7e-9e52-8d250c750103'::uuid, 'Origem PSALES B', 'smoke-psales-b', 'whatsapp', '5511990000005', 'Oi, vim pelo link {ref}', true, '{"model":"PARTIAL_SALES"}'::jsonb, now(), now()),

  ('4d1e802f-99e8-4d49-8bb7-ecfb306a0401'::uuid, 'f9f2a3d8-8c27-4d7e-9e52-8d250c750104'::uuid, 'Origem NOCOMP A', 'smoke-nocomp-a', 'whatsapp', '5511990000006', 'Oi, vim pelo link {ref}', true, '{"model":"NOCOMP"}'::jsonb, now(), now()),
  ('4d1e802f-99e8-4d49-8bb7-ecfb306a0402'::uuid, 'f9f2a3d8-8c27-4d7e-9e52-8d250c750104'::uuid, 'Origem NOCOMP B', 'smoke-nocomp-b', 'whatsapp', '5511990000007', 'Oi, vim pelo link {ref}', true, '{"model":"NOCOMP"}'::jsonb, now(), now()),

  ('4d1e802f-99e8-4d49-8bb7-ecfb306a0501'::uuid, 'f9f2a3d8-8c27-4d7e-9e52-8d250c750105'::uuid, 'Origem FULL A', 'smoke-full-a', 'whatsapp', '5511990000008', 'Oi, vim pelo link {ref}', true, '{"model":"FULL"}'::jsonb, now(), now()),
  ('4d1e802f-99e8-4d49-8bb7-ecfb306a0502'::uuid, 'f9f2a3d8-8c27-4d7e-9e52-8d250c750105'::uuid, 'Origem FULL B', 'smoke-full-b', 'whatsapp', '5511990000009', 'Oi, vim pelo link {ref}', true, '{"model":"FULL"}'::jsonb, now(), now()),

  ('4d1e802f-99e8-4d49-8bb7-ecfb306a0601'::uuid, 'f9f2a3d8-8c27-4d7e-9e52-8d250c750106'::uuid, 'Origem ACTSUB A', 'smoke-actsub-a', 'whatsapp', '5511990000010', 'Oi, vim pelo link {ref}', true, '{"model":"ACTSUB_FULL"}'::jsonb, now(), now()),
  ('4d1e802f-99e8-4d49-8bb7-ecfb306a0602'::uuid, 'f9f2a3d8-8c27-4d7e-9e52-8d250c750106'::uuid, 'Origem ACTSUB B', 'smoke-actsub-b', 'whatsapp', '5511990000011', 'Oi, vim pelo link {ref}', true, '{"model":"ACTSUB_FULL"}'::jsonb, now(), now())
on conflict (id) do update
set
  name = excluded.name,
  slug = excluded.slug,
  destination_type = excluded.destination_type,
  phone_number = excluded.phone_number,
  prefill_message = excluded.prefill_message,
  active = excluded.active,
  metadata = excluded.metadata,
  updated_at = now();

insert into public.ads (
  id,
  tenant_id,
  name,
  platform,
  destination_url,
  ad_spend,
  created_at
)
values
  ('ed2d1f17-8da7-46da-a1d8-7197d3550401'::uuid, 'f9f2a3d8-8c27-4d7e-9e52-8d250c750104'::uuid, 'NOCOMP AD A', 'meta', 'https://example.com/nocomp-a', 0, now()),

  ('ed2d1f17-8da7-46da-a1d8-7197d3550501'::uuid, 'f9f2a3d8-8c27-4d7e-9e52-8d250c750105'::uuid, 'FULL AD REVIEW', 'meta', 'https://example.com/full-review', 0, now()),
  ('ed2d1f17-8da7-46da-a1d8-7197d3550502'::uuid, 'f9f2a3d8-8c27-4d7e-9e52-8d250c750105'::uuid, 'FULL AD BEST', 'meta', 'https://example.com/full-best', 0, now()),

  ('ed2d1f17-8da7-46da-a1d8-7197d3550601'::uuid, 'f9f2a3d8-8c27-4d7e-9e52-8d250c750106'::uuid, 'ACTSUB AD REVIEW', 'meta', 'https://example.com/actsub-review', 0, now()),
  ('ed2d1f17-8da7-46da-a1d8-7197d3550602'::uuid, 'f9f2a3d8-8c27-4d7e-9e52-8d250c750106'::uuid, 'ACTSUB AD BEST', 'meta', 'https://example.com/actsub-best', 0, now())
on conflict (id) do update
set
  name = excluded.name,
  platform = excluded.platform,
  destination_url = excluded.destination_url;

insert into public.tracking_sessions (
  tenant_id,
  ad_id,
  tracking_id,
  utm_source,
  utm_campaign,
  created_at,
  expires_at
)
values
  ('f9f2a3d8-8c27-4d7e-9e52-8d250c750104'::uuid, 'ed2d1f17-8da7-46da-a1d8-7197d3550401'::uuid, 'trk_smoke_nocomp_01', 'meta', 'smoke_nocomp', now() - interval '1 day', now() + interval '6 days'),
  ('f9f2a3d8-8c27-4d7e-9e52-8d250c750105'::uuid, 'ed2d1f17-8da7-46da-a1d8-7197d3550501'::uuid, 'trk_smoke_full_review_01', 'meta', 'smoke_full', now() - interval '1 day', now() + interval '6 days'),
  ('f9f2a3d8-8c27-4d7e-9e52-8d250c750105'::uuid, 'ed2d1f17-8da7-46da-a1d8-7197d3550502'::uuid, 'trk_smoke_full_best_01', 'meta', 'smoke_full', now() - interval '1 day', now() + interval '6 days'),
  ('f9f2a3d8-8c27-4d7e-9e52-8d250c750106'::uuid, 'ed2d1f17-8da7-46da-a1d8-7197d3550601'::uuid, 'trk_smoke_actsub_review_01', 'meta', 'smoke_actsub', now() - interval '1 day', now() + interval '6 days'),
  ('f9f2a3d8-8c27-4d7e-9e52-8d250c750106'::uuid, 'ed2d1f17-8da7-46da-a1d8-7197d3550602'::uuid, 'trk_smoke_actsub_best_01', 'meta', 'smoke_actsub', now() - interval '1 day', now() + interval '6 days')
on conflict (tracking_id) do update
set
  tenant_id = excluded.tenant_id,
  ad_id = excluded.ad_id,
  utm_source = excluded.utm_source,
  utm_campaign = excluded.utm_campaign,
  expires_at = excluded.expires_at;

insert into public.click_events (
  id,
  tracking_link_id,
  tenant_id,
  click_id,
  ref_code,
  ad_id,
  utm_source,
  clicked_at,
  metadata
)
values
  ('3dc584b7-7ed3-4c79-95f4-8dece4cb0201'::uuid, '4d1e802f-99e8-4d49-8bb7-ecfb306a0201'::uuid, 'f9f2a3d8-8c27-4d7e-9e52-8d250c750102'::uuid, 'CLK_SMOKE_PCONV_01', 'ref_smoke_pconv_01', 'ad-smoke-pconv-01', 'meta', now() - interval '2 hours', '{"model":"PARTIAL_CONV"}'::jsonb),
  ('3dc584b7-7ed3-4c79-95f4-8dece4cb0301'::uuid, '4d1e802f-99e8-4d49-8bb7-ecfb306a0301'::uuid, 'f9f2a3d8-8c27-4d7e-9e52-8d250c750103'::uuid, 'CLK_SMOKE_PSALES_01', 'ref_smoke_psales_01', 'ad-smoke-psales-01', 'meta', now() - interval '2 hours', '{"model":"PARTIAL_SALES"}'::jsonb),
  ('3dc584b7-7ed3-4c79-95f4-8dece4cb0401'::uuid, '4d1e802f-99e8-4d49-8bb7-ecfb306a0401'::uuid, 'f9f2a3d8-8c27-4d7e-9e52-8d250c750104'::uuid, 'CLK_SMOKE_NOCOMP_01', 'ref_smoke_nocomp_01', 'ext-smoke-nocomp-a', 'meta', now() - interval '2 hours', '{"model":"NOCOMP"}'::jsonb),
  ('3dc584b7-7ed3-4c79-95f4-8dece4cb0501'::uuid, '4d1e802f-99e8-4d49-8bb7-ecfb306a0501'::uuid, 'f9f2a3d8-8c27-4d7e-9e52-8d250c750105'::uuid, 'CLK_SMOKE_FULL_REVIEW_01', 'ref_smoke_full_review_01', 'ext-smoke-full-a', 'meta', now() - interval '2 hours', '{"model":"FULL"}'::jsonb),
  ('3dc584b7-7ed3-4c79-95f4-8dece4cb0502'::uuid, '4d1e802f-99e8-4d49-8bb7-ecfb306a0502'::uuid, 'f9f2a3d8-8c27-4d7e-9e52-8d250c750105'::uuid, 'CLK_SMOKE_FULL_BEST_01', 'ref_smoke_full_best_01', 'ext-smoke-full-b', 'meta', now() - interval '2 hours', '{"model":"FULL"}'::jsonb),
  ('3dc584b7-7ed3-4c79-95f4-8dece4cb0601'::uuid, '4d1e802f-99e8-4d49-8bb7-ecfb306a0601'::uuid, 'f9f2a3d8-8c27-4d7e-9e52-8d250c750106'::uuid, 'CLK_SMOKE_ACTSUB_REVIEW_01', 'ref_smoke_actsub_review_01', 'ext-smoke-actsub-a', 'meta', now() - interval '2 hours', '{"model":"ACTSUB_FULL"}'::jsonb),
  ('3dc584b7-7ed3-4c79-95f4-8dece4cb0602'::uuid, '4d1e802f-99e8-4d49-8bb7-ecfb306a0602'::uuid, 'f9f2a3d8-8c27-4d7e-9e52-8d250c750106'::uuid, 'CLK_SMOKE_ACTSUB_BEST_01', 'ref_smoke_actsub_best_01', 'ext-smoke-actsub-b', 'meta', now() - interval '2 hours', '{"model":"ACTSUB_FULL"}'::jsonb)
on conflict (id) do update
set
  tracking_link_id = excluded.tracking_link_id,
  tenant_id = excluded.tenant_id,
  click_id = excluded.click_id,
  ref_code = excluded.ref_code,
  ad_id = excluded.ad_id,
  utm_source = excluded.utm_source,
  clicked_at = excluded.clicked_at,
  metadata = excluded.metadata;

insert into public.conversation_events (
  id,
  tenant_id,
  click_id,
  phone_number,
  event_type,
  event_value,
  metadata,
  occurred_at,
  inference_method,
  inference_confidence
)
values
  ('9cc636d5-4dc8-44fd-bba8-cf86eab00201'::uuid, 'f9f2a3d8-8c27-4d7e-9e52-8d250c750102'::uuid, 'CLK_SMOKE_PCONV_01', '5511990000002', 'contact', 0, '{"model":"PARTIAL_CONV"}'::jsonb, now() - interval '90 minutes', 'deterministic', 1.0),
  ('9cc636d5-4dc8-44fd-bba8-cf86eab00501'::uuid, 'f9f2a3d8-8c27-4d7e-9e52-8d250c750105'::uuid, 'CLK_SMOKE_FULL_REVIEW_01', '5511990000008', 'contact', 0, '{"model":"FULL"}'::jsonb, now() - interval '90 minutes', 'deterministic', 1.0),
  ('9cc636d5-4dc8-44fd-bba8-cf86eab00601'::uuid, 'f9f2a3d8-8c27-4d7e-9e52-8d250c750106'::uuid, 'CLK_SMOKE_ACTSUB_REVIEW_01', '5511990000010', 'contact', 0, '{"model":"ACTSUB_FULL"}'::jsonb, now() - interval '90 minutes', 'deterministic', 1.0)
on conflict (id) do update
set
  tenant_id = excluded.tenant_id,
  click_id = excluded.click_id,
  phone_number = excluded.phone_number,
  event_type = excluded.event_type,
  event_value = excluded.event_value,
  metadata = excluded.metadata,
  occurred_at = excluded.occurred_at,
  inference_method = excluded.inference_method,
  inference_confidence = excluded.inference_confidence;

insert into public.orders (
  id,
  tenant_id,
  phone_hash,
  revenue,
  order_value,
  order_id,
  external_order_id,
  tracking_id,
  "timestamp",
  created_at,
  updated_at,
  metadata
)
values
  ('1f7a6322-1fdb-4d88-bf93-946744ef0301'::uuid, 'f9f2a3d8-8c27-4d7e-9e52-8d250c750103'::uuid, 'ph_psales_01', 120, 120, 'ORD_SMOKE_PSALES_01', 'ext_ord_smoke_psales_01', 'trk_smoke_psales_01', now() - interval '1 day', now() - interval '1 day', now(), '{"model":"PARTIAL_SALES"}'::jsonb),

  ('1f7a6322-1fdb-4d88-bf93-946744ef0401'::uuid, 'f9f2a3d8-8c27-4d7e-9e52-8d250c750104'::uuid, 'ph_nocomp_01', 80, 80, 'ORD_SMOKE_NOCOMP_01', 'ext_ord_smoke_nocomp_01', 'trk_smoke_nocomp_01', now() - interval '1 day', now() - interval '1 day', now(), '{"model":"NOCOMP"}'::jsonb),

  ('1f7a6322-1fdb-4d88-bf93-946744ef0501'::uuid, 'f9f2a3d8-8c27-4d7e-9e52-8d250c750105'::uuid, 'ph_full_review_01', 50, 50, 'ORD_SMOKE_FULL_REVIEW_01', 'ext_ord_smoke_full_review_01', 'trk_smoke_full_review_01', now() - interval '1 day', now() - interval '1 day', now(), '{"model":"FULL"}'::jsonb),
  ('1f7a6322-1fdb-4d88-bf93-946744ef0502'::uuid, 'f9f2a3d8-8c27-4d7e-9e52-8d250c750105'::uuid, 'ph_full_best_01', 700, 700, 'ORD_SMOKE_FULL_BEST_01', 'ext_ord_smoke_full_best_01', 'trk_smoke_full_best_01', now() - interval '1 day', now() - interval '1 day', now(), '{"model":"FULL"}'::jsonb),

  ('1f7a6322-1fdb-4d88-bf93-946744ef0601'::uuid, 'f9f2a3d8-8c27-4d7e-9e52-8d250c750106'::uuid, 'ph_actsub_review_01', 60, 60, 'ORD_SMOKE_ACTSUB_REVIEW_01', 'ext_ord_smoke_actsub_review_01', 'trk_smoke_actsub_review_01', now() - interval '1 day', now() - interval '1 day', now(), '{"model":"ACTSUB_FULL"}'::jsonb),
  ('1f7a6322-1fdb-4d88-bf93-946744ef0602'::uuid, 'f9f2a3d8-8c27-4d7e-9e52-8d250c750106'::uuid, 'ph_actsub_best_01', 840, 840, 'ORD_SMOKE_ACTSUB_BEST_01', 'ext_ord_smoke_actsub_best_01', 'trk_smoke_actsub_best_01', now() - interval '1 day', now() - interval '1 day', now(), '{"model":"ACTSUB_FULL"}'::jsonb)
on conflict (id) do update
set
  tenant_id = excluded.tenant_id,
  revenue = excluded.revenue,
  order_value = excluded.order_value,
  order_id = excluded.order_id,
  external_order_id = excluded.external_order_id,
  tracking_id = excluded.tracking_id,
  "timestamp" = excluded."timestamp",
  updated_at = now(),
  metadata = excluded.metadata;

insert into public.attribution_results (
  id,
  tenant_id,
  order_id,
  engine_type,
  engine_version,
  external_ad_id,
  credit,
  confidence_score,
  attributed_revenue,
  tracking_id,
  metadata,
  created_at
)
values
  ('f34db31a-f46f-40ae-b0fe-13a9b5a00401'::uuid, 'f9f2a3d8-8c27-4d7e-9e52-8d250c750104'::uuid, '1f7a6322-1fdb-4d88-bf93-946744ef0401'::uuid, 'deterministic', 'v1', 'ext-smoke-nocomp-a', 1.0, 1.0, 80, 'trk_smoke_nocomp_01', '{"model":"NOCOMP"}'::jsonb, now() - interval '1 day'),

  ('f34db31a-f46f-40ae-b0fe-13a9b5a00501'::uuid, 'f9f2a3d8-8c27-4d7e-9e52-8d250c750105'::uuid, '1f7a6322-1fdb-4d88-bf93-946744ef0501'::uuid, 'deterministic', 'v1', 'ext-smoke-full-a', 1.0, 1.0, 50, 'trk_smoke_full_review_01', '{"model":"FULL"}'::jsonb, now() - interval '1 day'),
  ('f34db31a-f46f-40ae-b0fe-13a9b5a00502'::uuid, 'f9f2a3d8-8c27-4d7e-9e52-8d250c750105'::uuid, '1f7a6322-1fdb-4d88-bf93-946744ef0502'::uuid, 'deterministic', 'v1', 'ext-smoke-full-b', 1.0, 1.0, 700, 'trk_smoke_full_best_01', '{"model":"FULL"}'::jsonb, now() - interval '1 day'),

  ('f34db31a-f46f-40ae-b0fe-13a9b5a00601'::uuid, 'f9f2a3d8-8c27-4d7e-9e52-8d250c750106'::uuid, '1f7a6322-1fdb-4d88-bf93-946744ef0601'::uuid, 'deterministic', 'v1', 'ext-smoke-actsub-a', 1.0, 1.0, 60, 'trk_smoke_actsub_review_01', '{"model":"ACTSUB_FULL"}'::jsonb, now() - interval '1 day'),
  ('f34db31a-f46f-40ae-b0fe-13a9b5a00602'::uuid, 'f9f2a3d8-8c27-4d7e-9e52-8d250c750106'::uuid, '1f7a6322-1fdb-4d88-bf93-946744ef0602'::uuid, 'deterministic', 'v1', 'ext-smoke-actsub-b', 1.0, 1.0, 840, 'trk_smoke_actsub_best_01', '{"model":"ACTSUB_FULL"}'::jsonb, now() - interval '1 day')
on conflict (id) do update
set
  tenant_id = excluded.tenant_id,
  order_id = excluded.order_id,
  engine_type = excluded.engine_type,
  external_ad_id = excluded.external_ad_id,
  engine_version = excluded.engine_version,
  credit = excluded.credit,
  confidence_score = excluded.confidence_score,
  attributed_revenue = excluded.attributed_revenue,
  tracking_id = excluded.tracking_id,
  metadata = excluded.metadata,
  created_at = excluded.created_at;

insert into public.subscriptions (
  id,
  tenant_id,
  stripe_customer_id,
  stripe_subscription_id,
  stripe_price_id,
  stripe_status,
  active,
  current_period_end,
  created_at,
  updated_at
)
values
  ('d6c4c06b-a6ce-4f67-b93e-4901d31a0601'::uuid, 'f9f2a3d8-8c27-4d7e-9e52-8d250c750106'::uuid, 'cus_smoke_actsub_01', 'sub_smoke_actsub_01', 'price_smoke_actsub_01', 'active', true, now() + interval '30 days', now(), now())
on conflict (id) do update
set
  stripe_status = excluded.stripe_status,
  active = excluded.active,
  current_period_end = excluded.current_period_end,
  updated_at = now();

with metric_rows as (
  select * from (
    values
      -- NOCOMP: 1 item comparavel real.
      ('f9f2a3d8-8c27-4d7e-9e52-8d250c750104'::uuid, 'ed2d1f17-8da7-46da-a1d8-7197d3550401'::uuid, 'ext-smoke-nocomp-a'::text, 25::numeric, 0::int),

      -- FULL: review (baixo retorno) + best (alto retorno), dois external_ad_id distintos.
      ('f9f2a3d8-8c27-4d7e-9e52-8d250c750105'::uuid, 'ed2d1f17-8da7-46da-a1d8-7197d3550501'::uuid, 'ext-smoke-full-a'::text, 30::numeric, 1::int),
      ('f9f2a3d8-8c27-4d7e-9e52-8d250c750105'::uuid, 'ed2d1f17-8da7-46da-a1d8-7197d3550502'::uuid, 'ext-smoke-full-b'::text, 20::numeric, 2::int),

      -- ACTSUB_FULL: mesma estrutura de FULL, mas com assinatura ativa.
      ('f9f2a3d8-8c27-4d7e-9e52-8d250c750106'::uuid, 'ed2d1f17-8da7-46da-a1d8-7197d3550601'::uuid, 'ext-smoke-actsub-a'::text, 35::numeric, 1::int),
      ('f9f2a3d8-8c27-4d7e-9e52-8d250c750106'::uuid, 'ed2d1f17-8da7-46da-a1d8-7197d3550602'::uuid, 'ext-smoke-actsub-b'::text, 22::numeric, 2::int)
  ) as m(tenant_id, ad_id, external_ad_id, spend_per_day, conversions_per_day)
),
daily as (
  select
    m.tenant_id,
    m.ad_id,
    d::date as date,
    'meta'::text as platform,
    'cmp_smoke'::text as campaign_id,
    m.external_ad_id,
    0::numeric(14,2) as revenue,
    m.conversions_per_day as sales_count,
    m.spend_per_day::numeric(14,2) as spend,
    greatest(m.conversions_per_day * 10, 1) as impressions,
    greatest(m.conversions_per_day * 2, 1) as clicks,
    m.conversions_per_day as conversions
  from metric_rows m
  cross join generate_series(current_date - interval '6 day', current_date, interval '1 day') d
)
insert into public.ad_metrics_daily (
  tenant_id,
  ad_id,
  date,
  platform,
  campaign_id,
  external_ad_id,
  revenue,
  sales_count,
  spend,
  impressions,
  clicks,
  conversions,
  ingested_at,
  updated_at,
  created_at
)
select
  d.tenant_id,
  d.ad_id,
  d.date,
  d.platform,
  d.campaign_id,
  d.external_ad_id,
  d.revenue,
  d.sales_count,
  d.spend,
  d.impressions,
  d.clicks,
  d.conversions,
  now(),
  now(),
  now()
from daily d
on conflict (tenant_id, ad_id, date) do update
set
  platform = excluded.platform,
  campaign_id = excluded.campaign_id,
  external_ad_id = excluded.external_ad_id,
  revenue = excluded.revenue,
  sales_count = excluded.sales_count,
  spend = excluded.spend,
  impressions = excluded.impressions,
  clicks = excluded.clicks,
  conversions = excluded.conversions,
  ingested_at = now(),
  updated_at = now();

commit;

-- ---------------------------------------------------------------------------
-- POS-EXECUCAO (manual): materialized views que impactam ad_profit_radar.
-- ---------------------------------------------------------------------------
-- refresh materialized view public.ad_performance_mv;
-- refresh materialized view public.roas_7d;
-- refresh materialized view public.roas_30d;

-- ---------------------------------------------------------------------------
-- QUERIES DE VERIFICACAO POR TENANT/MODELO (executar apos refresh, manual).
-- ---------------------------------------------------------------------------

with tenant_models as (
  select *
  from (
    values
      ('smoke_preview_none_01',              'f9f2a3d8-8c27-4d7e-9e52-8d250c750101'::uuid, 'NONE', 'none', false, false),
      ('smoke_preview_partial_conv_01',      'f9f2a3d8-8c27-4d7e-9e52-8d250c750102'::uuid, 'PARTIAL_CONV', 'partial', false, false),
      ('smoke_preview_partial_sales_01',     'f9f2a3d8-8c27-4d7e-9e52-8d250c750103'::uuid, 'PARTIAL_SALES', 'partial', false, false),
      ('smoke_preview_nocomp_01',            'f9f2a3d8-8c27-4d7e-9e52-8d250c750104'::uuid, 'NOCOMP', 'partial', false, false),
      ('smoke_preview_full_01',              'f9f2a3d8-8c27-4d7e-9e52-8d250c750105'::uuid, 'FULL', 'full', true, true),
      ('smoke_preview_actsub_full_01',       'f9f2a3d8-8c27-4d7e-9e52-8d250c750106'::uuid, 'ACTSUB_FULL', 'none', false, true)
  ) as t(tenant_name, tenant_id, model, expected_preview_mode, expected_comparison_ready, expected_meaningful_comparison_ready)
),
tracking_links_count as (
  select tenant_id, count(*)::int as tracking_links_count
  from public.tracking_links
  group by tenant_id
),
tracking_sessions_count as (
  select tenant_id, count(*)::int as tracking_sessions_count
  from public.tracking_sessions
  group by tenant_id
),
click_events_count as (
  select tenant_id, count(*)::int as click_events_count
  from public.click_events
  group by tenant_id
),
conversation_events_count as (
  select tenant_id, count(*)::int as conversation_events_count
  from public.conversation_events
  group by tenant_id
),
orders_count as (
  select tenant_id, count(*)::int as orders_count
  from public.orders
  group by tenant_id
),
attribution_results_count as (
  select tenant_id, count(*)::int as attribution_results_count
  from public.attribution_results
  group by tenant_id
),
distinct_items as (
  select
    tenant_id,
    count(distinct external_ad_id)::int as distinct_comparable_items_count
  from public.ad_profit_radar
  where external_ad_id is not null
    and btrim(external_ad_id) <> ''
  group by tenant_id
),
active_subscriptions as (
  select tenant_id, bool_or(active = true) as has_active_subscription
  from public.subscriptions
  group by tenant_id
)
select
  tm.tenant_id,
  tm.tenant_name,
  tm.model,
  coalesce(tlc.tracking_links_count, 0) as tracking_links_count,
  coalesce(tsc.tracking_sessions_count, 0) as tracking_sessions_count,
  coalesce(cec.click_events_count, 0) as click_events_count,
  coalesce(cvc.conversation_events_count, 0) as conversation_events_count,
  coalesce(oc.orders_count, 0) as orders_count,
  coalesce(arc.attribution_results_count, 0) as attribution_results_count,
  coalesce(di.distinct_comparable_items_count, 0) as distinct_comparable_items_count,
  coalesce(subs.has_active_subscription, false) as has_active_subscription,
  tm.expected_preview_mode as expectativa_preview_mode,
  tm.expected_comparison_ready as expectativa_comparison_ready,
  tm.expected_meaningful_comparison_ready as expectativa_meaningfulComparisonReady
from tenant_models tm
left join tracking_links_count tlc
  on tlc.tenant_id = tm.tenant_id
left join tracking_sessions_count tsc
  on tsc.tenant_id = tm.tenant_id
left join click_events_count cec
  on cec.tenant_id = tm.tenant_id
left join conversation_events_count cvc
  on cvc.tenant_id = tm.tenant_id
left join orders_count oc
  on oc.tenant_id = tm.tenant_id
left join attribution_results_count arc
  on arc.tenant_id = tm.tenant_id
left join distinct_items di
  on di.tenant_id = tm.tenant_id
left join active_subscriptions subs
  on subs.tenant_id = tm.tenant_id
order by tm.tenant_name;

-- Query complementar: distribuicao de decision no feed por tenant de smoke.
with smoke_tenants as (
  select unnest(array[
    'f9f2a3d8-8c27-4d7e-9e52-8d250c750101'::uuid,
    'f9f2a3d8-8c27-4d7e-9e52-8d250c750102'::uuid,
    'f9f2a3d8-8c27-4d7e-9e52-8d250c750103'::uuid,
    'f9f2a3d8-8c27-4d7e-9e52-8d250c750104'::uuid,
    'f9f2a3d8-8c27-4d7e-9e52-8d250c750105'::uuid,
    'f9f2a3d8-8c27-4d7e-9e52-8d250c750106'::uuid
  ]) as tenant_id
)
select
  f.tenant_id,
  f.external_ad_id,
  f.decision,
  f.insight_type,
  f.generated_at
from public.ad_insight_feed f
join smoke_tenants st
  on st.tenant_id = f.tenant_id
order by f.tenant_id, f.generated_at desc;
