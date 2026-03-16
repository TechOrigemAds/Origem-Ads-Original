begin;

alter table public.orders
  add column if not exists external_order_id text,
  add column if not exists order_value numeric(14,2);

create or replace function public.upsert_order_from_sale(p_sale public.sales)
returns uuid
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_order_uuid uuid;
  v_revenue numeric(14,2);
  v_order_key text;
  v_external_order_id text;
  v_phone_hash text;
  v_timestamp timestamptz;
begin
  if p_sale is null then
    return null;
  end if;

  v_revenue := greatest(coalesce(p_sale.revenue, p_sale.value, p_sale.sale_value, 0), 0)::numeric(14,2);

  if coalesce(lower(p_sale.status), '') <> 'confirmed' or v_revenue <= 0 then
    return null;
  end if;

  v_order_key := coalesce(
    nullif(btrim(p_sale.unique_external_id), ''),
    nullif(btrim(p_sale.external_id), ''),
    'sale:' || p_sale.id::text
  );

  v_external_order_id := coalesce(
    nullif(btrim(p_sale.external_id), ''),
    nullif(btrim(p_sale.unique_external_id), '')
  );

  v_phone_hash := coalesce(
    nullif(coalesce(p_sale.metadata, '{}'::jsonb) ->> 'phone_hash', ''),
    nullif(coalesce(p_sale.raw_payload, '{}'::jsonb) ->> 'phone_hash', ''),
    (
      select nullif(ce.phone_hash, '')
      from public.click_events ce
      where ce.tenant_id = p_sale.tenant_id
        and (
          (p_sale.click_id is not null and ce.click_id::text = p_sale.click_id::text)
          or (
            coalesce(p_sale.metadata, '{}'::jsonb) ? 'click_id'
            and ce.click_id::text = (p_sale.metadata ->> 'click_id')
          )
        )
      order by ce."timestamp" desc nulls last, ce.clicked_at desc nulls last
      limit 1
    )
  );

  v_timestamp := coalesce(p_sale.confirmed_at, p_sale.closed_at, p_sale.created_at, now());

  if v_external_order_id is not null then
    update public.orders
    set
      tenant_id = p_sale.tenant_id,
      order_value = v_revenue,
      revenue = v_revenue,
      phone_hash = coalesce(v_phone_hash, public.orders.phone_hash),
      order_id = coalesce(public.orders.order_id, v_order_key),
      "timestamp" = coalesce(public.orders."timestamp", v_timestamp),
      updated_at = now()
    where tenant_id = p_sale.tenant_id
      and external_order_id = v_external_order_id
    returning id into v_order_uuid;

    if v_order_uuid is not null then
      return v_order_uuid;
    end if;
  end if;

  insert into public.orders (
    tenant_id,
    external_order_id,
    order_value,
    created_at,
    phone_hash,
    revenue,
    order_id,
    "timestamp",
    updated_at
  )
  values (
    p_sale.tenant_id,
    v_external_order_id,
    v_revenue,
    coalesce(p_sale.created_at, now()),
    v_phone_hash,
    v_revenue,
    v_order_key,
    v_timestamp,
    now()
  )
  on conflict (order_id)
  do update set
    tenant_id = excluded.tenant_id,
    external_order_id = coalesce(excluded.external_order_id, public.orders.external_order_id),
    order_value = excluded.order_value,
    phone_hash = coalesce(excluded.phone_hash, public.orders.phone_hash),
    revenue = excluded.revenue,
    "timestamp" = excluded."timestamp",
    updated_at = now()
  returning id into v_order_uuid;

  return v_order_uuid;
end;
$$;

revoke all on function public.upsert_order_from_sale(public.sales) from public;
grant execute on function public.upsert_order_from_sale(public.sales) to service_role;

create or replace function public.sync_order_from_sale_trigger()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  perform public.upsert_order_from_sale(new);
  return new;
end;
$$;

revoke all on function public.sync_order_from_sale_trigger() from public;
grant execute on function public.sync_order_from_sale_trigger() to service_role;

drop trigger if exists trg_sync_order_from_sale on public.sales;
create trigger trg_sync_order_from_sale
after insert or update of revenue, value, sale_value, status, confirmed_at, closed_at, unique_external_id, external_id, metadata, raw_payload, click_id
on public.sales
for each row
execute function public.sync_order_from_sale_trigger();

create or replace function public.sync_orders_from_sales(p_limit integer default 5000)
returns integer
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  rec public.sales%rowtype;
  v_processed integer := 0;
begin
  if p_limit is null or p_limit <= 0 then
    p_limit := 5000;
  end if;

  for rec in
    select s.*
    from public.sales s
    where coalesce(lower(s.status), '') = 'confirmed'
      and greatest(coalesce(s.revenue, s.value, s.sale_value, 0), 0) > 0
    order by coalesce(s.confirmed_at, s.closed_at, s.created_at, now()) asc
    limit p_limit
  loop
    perform public.upsert_order_from_sale(rec);
    v_processed := v_processed + 1;
  end loop;

  return v_processed;
end;
$$;

revoke all on function public.sync_orders_from_sales(integer) from public;
grant execute on function public.sync_orders_from_sales(integer) to service_role;

select public.sync_orders_from_sales(5000);

commit;
