-- 20260310115000_conversion_delay_v6.sql
-- Auditado: orders/click_events/conversation_events timestamps

begin;

create extension if not exists pgcrypto;

do $$
begin
  if to_regclass('public.campaign_features') is null then
    raise exception '[conversion_delay_v6] tabela obrigatoria ausente: public.campaign_features';
  end if;

  if to_regclass('public.orders') is null then
    raise exception '[conversion_delay_v6] tabela obrigatoria ausente: public.orders';
  end if;

  if to_regclass('public.click_events') is null then
    raise exception '[conversion_delay_v6] tabela obrigatoria ausente: public.click_events';
  end if;

  if to_regclass('public.conversation_events') is null then
    raise exception '[conversion_delay_v6] tabela obrigatoria ausente: public.conversation_events';
  end if;

  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'orders'
      and column_name in ('created_at', 'timestamp')
  ) then
    raise exception '[conversion_delay_v6] orders precisa de created_at ou timestamp';
  end if;

  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'click_events'
      and column_name in ('clicked_at', 'created_at', 'timestamp')
  ) then
    raise exception '[conversion_delay_v6] click_events precisa de clicked_at/created_at/timestamp';
  end if;

  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'conversation_events'
      and column_name in ('occurred_at', 'created_at', 'timestamp')
  ) then
    raise exception '[conversion_delay_v6] conversation_events precisa de occurred_at/created_at/timestamp';
  end if;
end
$$;

alter table public.campaign_features
  add column if not exists delay_median_hours int,
  add column if not exists delay_p90_hours int;

update public.campaign_features
set
  delay_median_hours = coalesce(delay_median_hours, 168),
  delay_p90_hours = coalesce(delay_p90_hours, 672)
where delay_median_hours is null
   or delay_p90_hours is null;

alter table public.campaign_features
  alter column delay_median_hours set default 168,
  alter column delay_median_hours set not null,
  alter column delay_p90_hours set default 672,
  alter column delay_p90_hours set not null;

create or replace function public.compute_conversion_delay(p_tenant_id uuid)
returns table(delay_p50 int, delay_p75 int, delay_p90 int)
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
  with orders_base as (
    select
      o.id as order_id,
      o.tenant_id,
      o.phone_hash,
      coalesce(o.created_at, o."timestamp") as order_at
    from public.orders o
    where o.tenant_id = p_tenant_id
      and o.phone_hash is not null
      and coalesce(o.created_at, o."timestamp") is not null
  ),
  click_anchor as (
    select
      ob.order_id,
      max(coalesce(ce.clicked_at, ce.created_at, ce."timestamp")) as anchor_at
    from orders_base ob
    join public.click_events ce
      on ce.tenant_id = ob.tenant_id
     and ce.phone_hash = ob.phone_hash
     and coalesce(ce.clicked_at, ce.created_at, ce."timestamp") <= ob.order_at
    group by ob.order_id
  ),
  convo_anchor as (
    select
      ob.order_id,
      max(coalesce(cve.occurred_at, cve.created_at, cve."timestamp")) as anchor_at
    from orders_base ob
    join public.conversation_events cve
      on cve.tenant_id = ob.tenant_id
     and cve.phone_hash = ob.phone_hash
     and coalesce(cve.occurred_at, cve.created_at, cve."timestamp") <= ob.order_at
    group by ob.order_id
  ),
  chosen_anchor as (
    select
      ob.order_id,
      ob.order_at,
      coalesce(ca.anchor_at, va.anchor_at) as start_at
    from orders_base ob
    left join click_anchor ca
      on ca.order_id = ob.order_id
    left join convo_anchor va
      on va.order_id = ob.order_id
  ),
  delay_hours as (
    select
      greatest(extract(epoch from (ch.order_at - ch.start_at)) / 3600.0, 0)::numeric as delay_h
    from chosen_anchor ch
    where ch.start_at is not null
  ),
  pct as (
    select
      percentile_cont(0.5) within group (order by delay_h) as p50,
      percentile_cont(0.75) within group (order by delay_h) as p75,
      percentile_cont(0.9) within group (order by delay_h) as p90
    from delay_hours
  )
  select
    coalesce(round(p50)::int, 168) as delay_p50,
    coalesce(round(p75)::int, 336) as delay_p75,
    coalesce(round(p90)::int, 672) as delay_p90
  from pct;
end;
$$;

revoke all on function public.compute_conversion_delay(uuid) from public;
grant execute on function public.compute_conversion_delay(uuid) to authenticated, service_role;

do $$
declare
  v_tenant_id constant uuid := 'cb429752-11d2-49c2-82e9-2659e79d7479'::uuid;
  v_delay record;
begin
  if exists (
    select 1
    from public.tenants t
    where t.id = v_tenant_id
  ) then
    select *
    into v_delay
    from public.compute_conversion_delay(v_tenant_id);

    update public.campaign_features cf
    set
      delay_median_hours = coalesce(v_delay.delay_p50, 168),
      delay_p90_hours = coalesce(v_delay.delay_p90, 672),
      computed_at = now()
    where cf.tenant_id = v_tenant_id;
  end if;
end
$$;

commit;

-- Validacao manual:
-- select * from public.compute_conversion_delay('cb429752-11d2-49c2-82e9-2659e79d7479'::uuid);
-- select campaign_id, delay_median_hours, delay_p90_hours from public.campaign_features where tenant_id = 'cb429752-11d2-49c2-82e9-2659e79d7479'::uuid;
