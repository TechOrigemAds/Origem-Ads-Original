-- Origem Ads smoke seed (idempotente)
-- Objetivo: preparar base minima para fluxo tracking -> click -> sale -> attribution -> radar
-- Execucao sugerida (quando houver acesso SQL direto):
--   psql "$DATABASE_URL" -f supabase/scripts/seed_smoke_test.sql

begin;

-- Tenant canonico de smoke (ja usado no projeto)
insert into public.tenants (id, name)
values ('11111111-1111-1111-1111-111111111111', 'tenant_test')
on conflict (id) do update
set name = excluded.name;

-- Ad de smoke para /api/track/[adId]
insert into public.ads (
  id,
  tenant_id,
  name,
  destination_url,
  ad_spend,
  platform,
  created_at
)
values (
  '33333333-3333-3333-3333-333333333333',
  '11111111-1111-1111-1111-111111111111',
  'Smoke Ad Radar',
  'https://example.com/smoke',
  50.00,
  'meta',
  now()
)
on conflict (id) do update
set
  tenant_id = excluded.tenant_id,
  name = excluded.name,
  destination_url = excluded.destination_url,
  ad_spend = excluded.ad_spend,
  platform = excluded.platform;

-- Tracking link pre-existente para evitar variacoes de schema no auto-create
insert into public.tracking_links (
  id,
  tenant_id,
  name,
  slug,
  destination_type,
  destination_url,
  ad_id,
  active,
  ref_code,
  channel,
  created_at,
  updated_at
)
values (
  '44444444-4444-4444-4444-444444444444',
  '11111111-1111-1111-1111-111111111111',
  'Smoke Tracking Link',
  'smoke-radar-link',
  'url',
  'https://example.com/smoke',
  '33333333-3333-3333-3333-333333333333',
  true,
  'smokeradar001',
  'meta',
  now(),
  now()
)
on conflict (id) do update
set
  tenant_id = excluded.tenant_id,
  name = excluded.name,
  slug = excluded.slug,
  destination_type = excluded.destination_type,
  destination_url = excluded.destination_url,
  ad_id = excluded.ad_id,
  active = excluded.active,
  ref_code = excluded.ref_code,
  channel = excluded.channel,
  updated_at = now();

commit;
