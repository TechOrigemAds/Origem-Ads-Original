alter table if exists public.orders
  add column if not exists tracking_id text null;

create index if not exists idx_orders_tenant_tracking_id
  on public.orders (tenant_id, tracking_id);
