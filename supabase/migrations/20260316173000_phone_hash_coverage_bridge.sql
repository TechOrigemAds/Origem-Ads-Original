begin;

create extension if not exists pgcrypto;

create or replace function public.normalize_phone_candidate(p_value text)
returns text
language plpgsql
immutable
as $$
declare
  v_digits text;
begin
  if p_value is null then
    return null;
  end if;

  v_digits := regexp_replace(p_value, '\D', '', 'g');

  if v_digits is null or btrim(v_digits) = '' then
    return null;
  end if;

  if left(v_digits, 2) = '00' then
    v_digits := substr(v_digits, 3);
  end if;

  if length(v_digits) < 10 or length(v_digits) > 15 then
    return null;
  end if;

  return v_digits;
end;
$$;

create or replace function public.hash_phone_candidate(p_value text)
returns text
language sql
immutable
as $$
  select case
    when public.normalize_phone_candidate(p_value) is null then null
    else encode(extensions.digest(convert_to(public.normalize_phone_candidate(p_value), 'UTF8'), 'sha256'), 'hex')
  end;
$$;

create or replace function public.extract_phone_hash_from_jsonb(p_payload jsonb)
returns text
language plpgsql
immutable
as $$
declare
  v_phone_hash text;
  v_phone_candidate text;
  v_nested jsonb;
begin
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    return null;
  end if;

  v_phone_hash := nullif(btrim(coalesce(p_payload ->> 'phone_hash', '')), '');
  if v_phone_hash is not null then
    return v_phone_hash;
  end if;

  v_phone_candidate := coalesce(
    nullif(btrim(coalesce(p_payload ->> 'phone', '')), ''),
    nullif(btrim(coalesce(p_payload ->> 'phone_number', '')), ''),
    nullif(btrim(coalesce(p_payload ->> 'whatsapp', '')), ''),
    nullif(btrim(coalesce(p_payload ->> 'mobile_phone', '')), ''),
    nullif(btrim(coalesce(p_payload #>> '{customer,phone}', '')), ''),
    nullif(btrim(coalesce(p_payload #>> '{customer,phone_number}', '')), ''),
    nullif(btrim(coalesce(p_payload #>> '{customer,mobile_phone}', '')), ''),
    nullif(btrim(coalesce(p_payload #>> '{customer,billing_info,phone}', '')), ''),
    nullif(btrim(coalesce(p_payload #>> '{billing_address,phone}', '')), ''),
    nullif(btrim(coalesce(p_payload #>> '{shipping_address,phone}', '')), ''),
    nullif(btrim(coalesce(p_payload #>> '{billing,phone}', '')), ''),
    nullif(btrim(coalesce(p_payload #>> '{shipping,phone}', '')), ''),
    nullif(btrim(coalesce(p_payload #>> '{buyer,phone}', '')), ''),
    nullif(btrim(coalesce(p_payload #>> '{contact,phone}', '')), ''),
    nullif(btrim(coalesce(p_payload #>> '{cliente,telefone}', '')), ''),
    nullif(btrim(coalesce(p_payload #>> '{cliente,celular}', '')), '')
  );

  if v_phone_candidate is not null then
    return public.hash_phone_candidate(v_phone_candidate);
  end if;

  foreach v_nested in array array[
    p_payload -> 'data',
    p_payload -> 'payload',
    p_payload -> 'order',
    p_payload -> 'purchase',
    p_payload -> 'customer',
    p_payload -> 'buyer',
    p_payload -> 'contact'
  ]
  loop
    if v_nested is not null and jsonb_typeof(v_nested) = 'object' then
      v_phone_hash := public.extract_phone_hash_from_jsonb(v_nested);
      if v_phone_hash is not null then
        return v_phone_hash;
      end if;
    end if;
  end loop;

  return null;
end;
$$;

create or replace function public.resolve_sale_phone_hash(p_sale public.sales)
returns text
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_phone_hash text;
begin
  if p_sale is null then
    return null;
  end if;

  v_phone_hash := coalesce(
    nullif(coalesce(p_sale.metadata, '{}'::jsonb) ->> 'phone_hash', ''),
    public.extract_phone_hash_from_jsonb(coalesce(p_sale.metadata, '{}'::jsonb)),
    nullif(coalesce(p_sale.raw_payload, '{}'::jsonb) ->> 'phone_hash', ''),
    public.extract_phone_hash_from_jsonb(coalesce(p_sale.raw_payload, '{}'::jsonb))
  );

  if v_phone_hash is not null then
    return v_phone_hash;
  end if;

  select coalesce(
      nullif(ce.phone_hash, ''),
      public.extract_phone_hash_from_jsonb(coalesce(ce.metadata, '{}'::jsonb)),
      public.extract_phone_hash_from_jsonb(coalesce(ce.query_params, '{}'::jsonb))
    )
    into v_phone_hash
  from public.click_events ce
  where ce.tenant_id = p_sale.tenant_id
    and (
      (
        p_sale.metadata is not null
        and nullif(coalesce(p_sale.metadata ->> 'ref_code', ''), '') is not null
        and ce.ref_code = (p_sale.metadata ->> 'ref_code')
      )
      or (
        p_sale.metadata is not null
        and nullif(coalesce(p_sale.metadata ->> 'click_event_id', ''), '') is not null
        and ce.id::text = (p_sale.metadata ->> 'click_event_id')
      )
      or (
        p_sale.metadata is not null
        and nullif(coalesce(p_sale.metadata ->> 'click_id', ''), '') is not null
        and ce.click_id = (p_sale.metadata ->> 'click_id')
      )
    )
  order by ce."timestamp" desc nulls last, ce.clicked_at desc nulls last
  limit 1;

  if v_phone_hash is not null then
    return v_phone_hash;
  end if;

  select coalesce(
      public.extract_phone_hash_from_jsonb(coalesce(te.metadata, '{}'::jsonb)),
      public.extract_phone_hash_from_jsonb(coalesce(te.raw_payload, '{}'::jsonb))
    )
    into v_phone_hash
  from public.tracking_events te
  where te.tenant_id = p_sale.tenant_id
    and te.event_type = 'sale'
    and (
      (
        p_sale.unique_external_id is not null
        and te.unique_external_id = p_sale.unique_external_id
      )
      or (
        p_sale.external_id is not null
        and te.external_id = p_sale.external_id
      )
      or (
        p_sale.tracking_id is not null
        and te.tracking_id = p_sale.tracking_id
      )
    )
  order by te.created_at desc
  limit 1;

  return v_phone_hash;
end;
$$;

revoke all on function public.resolve_sale_phone_hash(public.sales) from public;
grant execute on function public.resolve_sale_phone_hash(public.sales) to service_role;

create or replace function public.tg_sales_enrich_phone_hash_v1()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_phone_hash text;
begin
  v_phone_hash := public.resolve_sale_phone_hash(new);

  if v_phone_hash is not null
     and nullif(coalesce(coalesce(new.metadata, '{}'::jsonb) ->> 'phone_hash', ''), '') is null then
    new.metadata := coalesce(new.metadata, '{}'::jsonb) || jsonb_build_object('phone_hash', v_phone_hash);
  end if;

  return new;
end;
$$;

revoke all on function public.tg_sales_enrich_phone_hash_v1() from public;
grant execute on function public.tg_sales_enrich_phone_hash_v1() to service_role;

drop trigger if exists trg_00_sales_enrich_phone_hash_v1 on public.sales;
create trigger trg_00_sales_enrich_phone_hash_v1
before insert or update of metadata, raw_payload, click_id, tracking_id, unique_external_id, external_id
on public.sales
for each row
execute function public.tg_sales_enrich_phone_hash_v1();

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

  v_phone_hash := public.resolve_sale_phone_hash(p_sale);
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

create or replace function public.backfill_sales_phone_hash_from_existing(p_limit integer default 5000)
returns integer
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  rec public.sales%rowtype;
  v_phone_hash text;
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
      and nullif(coalesce(coalesce(s.metadata, '{}'::jsonb) ->> 'phone_hash', ''), '') is null
    order by coalesce(s.confirmed_at, s.closed_at, s.created_at, now()) asc
    limit p_limit
  loop
    v_phone_hash := public.resolve_sale_phone_hash(rec);

    if v_phone_hash is null then
      continue;
    end if;

    update public.sales
    set metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object('phone_hash', v_phone_hash)
    where id = rec.id
      and nullif(coalesce(coalesce(metadata, '{}'::jsonb) ->> 'phone_hash', ''), '') is null;

    if found then
      v_processed := v_processed + 1;
    end if;
  end loop;

  return v_processed;
end;
$$;

revoke all on function public.backfill_sales_phone_hash_from_existing(integer) from public;
grant execute on function public.backfill_sales_phone_hash_from_existing(integer) to service_role;

select public.backfill_sales_phone_hash_from_existing(5000);
select public.sync_orders_from_sales(5000);

commit;
