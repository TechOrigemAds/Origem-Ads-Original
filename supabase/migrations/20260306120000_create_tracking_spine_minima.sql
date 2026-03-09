-- 20260306120000_create_tracking_spine_minima.sql
-- Minimal tracking spine tables for tenant-scoped attribution pipeline.

begin;

create extension if not exists pgcrypto;

create table if not exists public.tracking_links (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  link_code text,
  destination_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.click_events (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  tracking_link_id uuid,
  external_click_id text,
  created_at timestamptz not null default now()
);

create table if not exists public.conversation_events (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  conversation_key text,
  event_type text,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  external_order_id text,
  order_value numeric(14, 2),
  created_at timestamptz not null default now()
);

create table if not exists public.identity_edges (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  source_key text,
  target_key text,
  created_at timestamptz not null default now()
);

create index if not exists idx_tracking_links_tenant_id
  on public.tracking_links (tenant_id);

create index if not exists idx_click_events_tenant_id
  on public.click_events (tenant_id);

create index if not exists idx_conversation_events_tenant_id
  on public.conversation_events (tenant_id);

create index if not exists idx_orders_tenant_id
  on public.orders (tenant_id);

create index if not exists idx_identity_edges_tenant_id
  on public.identity_edges (tenant_id);

commit;
