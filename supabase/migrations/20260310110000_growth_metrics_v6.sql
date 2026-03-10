-- 20260310_growth_metrics_v6.sql
-- Auditado: tenants existem

begin;

create extension if not exists pgcrypto;

do $$
begin
  if to_regclass('public.tenants') is null then
    raise exception '[growth_metrics_v6] tabela obrigatoria ausente: public.tenants';
  end if;
end
$$;

create table if not exists public.system_growth_metrics (
  id uuid primary key default gen_random_uuid(),
  metric_date date not null default current_date,
  tenants_count int not null default 0,
  active_tenants int not null default 0,
  daily_events int not null default 0,
  orders_count int not null default 0,
  revenue_tracked numeric(12,2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists uq_system_growth_metrics_metric_date
  on public.system_growth_metrics (metric_date);

alter table public.system_growth_metrics enable row level security;
alter table public.system_growth_metrics force row level security;

drop policy if exists system_growth_metrics_service_role_all on public.system_growth_metrics;
create policy system_growth_metrics_service_role_all
  on public.system_growth_metrics
  for all
  to service_role
  using (true)
  with check (true);

revoke all on table public.system_growth_metrics from public;
revoke all on table public.system_growth_metrics from anon;
revoke all on table public.system_growth_metrics from authenticated;
grant select, insert, update, delete on table public.system_growth_metrics to service_role;

create or replace function public.sync_growth_metrics()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_metric_date date := current_date;
  v_tenants_count int := 0;
  v_active_tenants int := 0;
  v_daily_events int := 0;
  v_orders_count int := 0;
  v_revenue_tracked numeric(12,2) := 0;
begin
  select count(*)::int
  into v_tenants_count
  from public.tenants;

  if to_regclass('public.event_stream') is not null then
    select count(*)::int
    into v_daily_events
    from public.event_stream es
    where es.created_at >= v_metric_date::timestamptz
      and es.created_at < (v_metric_date::timestamptz + interval '1 day');

    select count(distinct es.tenant_id)::int
    into v_active_tenants
    from public.event_stream es
    where es.created_at >= (v_metric_date::timestamptz - interval '29 day')
      and es.created_at < (v_metric_date::timestamptz + interval '1 day');
  end if;

  if to_regclass('public.orders') is not null then
    select
      count(*)::int,
      coalesce(sum(o.order_value), 0)::numeric(12,2)
    into
      v_orders_count,
      v_revenue_tracked
    from public.orders o
    where o.created_at >= v_metric_date::timestamptz
      and o.created_at < (v_metric_date::timestamptz + interval '1 day');

    if v_active_tenants = 0 then
      select count(distinct o.tenant_id)::int
      into v_active_tenants
      from public.orders o
      where o.created_at >= (v_metric_date::timestamptz - interval '29 day')
        and o.created_at < (v_metric_date::timestamptz + interval '1 day');
    end if;
  elsif to_regclass('public.sales') is not null then
    select
      count(*)::int,
      coalesce(sum(s.revenue), 0)::numeric(12,2)
    into
      v_orders_count,
      v_revenue_tracked
    from public.sales s
    where s.created_at >= v_metric_date::timestamptz
      and s.created_at < (v_metric_date::timestamptz + interval '1 day');

    if v_active_tenants = 0 then
      select count(distinct s.tenant_id)::int
      into v_active_tenants
      from public.sales s
      where s.created_at >= (v_metric_date::timestamptz - interval '29 day')
        and s.created_at < (v_metric_date::timestamptz + interval '1 day');
    end if;
  end if;

  insert into public.system_growth_metrics (
    metric_date,
    tenants_count,
    active_tenants,
    daily_events,
    orders_count,
    revenue_tracked,
    updated_at
  )
  values (
    v_metric_date,
    v_tenants_count,
    v_active_tenants,
    v_daily_events,
    v_orders_count,
    v_revenue_tracked,
    now()
  )
  on conflict (metric_date)
  do update
  set
    tenants_count = excluded.tenants_count,
    active_tenants = excluded.active_tenants,
    daily_events = excluded.daily_events,
    orders_count = excluded.orders_count,
    revenue_tracked = excluded.revenue_tracked,
    updated_at = excluded.updated_at;
end;
$$;

revoke all on function public.sync_growth_metrics() from public;
grant execute on function public.sync_growth_metrics() to service_role;

do $$
begin
  perform public.sync_growth_metrics();
end
$$;

commit;

-- Validacao manual:
-- select public.sync_growth_metrics();
-- select * from public.system_growth_metrics order by metric_date desc limit 3;
