begin;

create or replace function public.resolve_identity_edges(
  p_tenant_id uuid default null,
  p_limit integer default 1000
)
returns table (
  tenant_id uuid,
  order_id uuid,
  click_event_id uuid,
  conversation_event_id uuid,
  external_ad_id text
)
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_limit integer := greatest(1, least(coalesce(p_limit, 1000), 5000));
  v_has_conv_order_id boolean;
  v_conv_order_type text;
begin
  select exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'conversation_events'
      and column_name = 'order_id'
  )
  into v_has_conv_order_id;

  if v_has_conv_order_id then
    select data_type
    into v_conv_order_type
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'conversation_events'
      and column_name = 'order_id'
    limit 1;
  else
    v_conv_order_type := null;
  end if;

  -- Preferred exact query path when conversation_events.order_id is UUID.
  if v_has_conv_order_id and v_conv_order_type = 'uuid' then
    return query execute
      'select
         ce.tenant_id,
         conv.order_id,
         ce.id as click_event_id,
         conv.id as conversation_event_id,
         ce.ad_id as external_ad_id
       from public.click_events ce
       join public.conversation_events conv
         on ce.phone_hash = conv.phone_hash
        and ce.tenant_id = conv.tenant_id
       where ce.phone_hash is not null
         and ($1::uuid is null or ce.tenant_id = $1::uuid)
         and not exists (
           select 1
           from public.attribution_results ar
           where ar.order_id = conv.order_id
             and ar.tenant_id = ce.tenant_id
             and ar.engine_type = ''deterministic''
         )
       order by conv."timestamp" desc nulls last
       limit $2'
    using p_tenant_id, v_limit;

    return;
  end if;

  -- Compatibility path when conversation_events.order_id exists but is text.
  if v_has_conv_order_id then
    return query execute
      'with matched as (
         select
           ce.tenant_id,
           o.id as order_id,
           ce.id as click_event_id,
           conv.id as conversation_event_id,
           ce.ad_id as external_ad_id,
           conv."timestamp" as event_ts,
           row_number() over (
             partition by ce.tenant_id, o.id
             order by conv."timestamp" desc nulls last, conv.id desc
           ) as rn
         from public.click_events ce
         join public.conversation_events conv
           on ce.phone_hash = conv.phone_hash
          and ce.tenant_id = conv.tenant_id
         join public.orders o
           on o.tenant_id = conv.tenant_id
          and (
            o.order_id = conv.order_id
            or (
              conv.order_id ~* ''^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$''
              and o.id = conv.order_id::uuid
            )
          )
         where ce.phone_hash is not null
           and conv.order_id is not null
           and btrim(conv.order_id) <> ''''
           and ($1::uuid is null or ce.tenant_id = $1::uuid)
           and not exists (
             select 1
             from public.attribution_results ar
             where ar.order_id = o.id
               and ar.tenant_id = ce.tenant_id
               and ar.engine_type = ''deterministic''
           )
       )
       select
         tenant_id,
         order_id,
         click_event_id,
         conversation_event_id,
         external_ad_id
       from matched
       where rn = 1
       order by event_ts desc nulls last, conversation_event_id desc
       limit $2'
    using p_tenant_id, v_limit;

    return;
  end if;

  -- Fallback path when conversation_events.order_id does not exist.
  return query
  with matched as (
    select
      ce.tenant_id,
      o.id as order_id,
      ce.id as click_event_id,
      conv.id as conversation_event_id,
      ce.ad_id as external_ad_id,
      conv."timestamp" as event_ts,
      row_number() over (
        partition by ce.tenant_id, o.id
        order by conv."timestamp" desc nulls last, conv.id desc
      ) as rn
    from public.click_events ce
    join public.conversation_events conv
      on ce.phone_hash = conv.phone_hash
     and ce.tenant_id = conv.tenant_id
    join public.orders o
      on o.tenant_id = conv.tenant_id
     and o.phone_hash = conv.phone_hash
    where ce.phone_hash is not null
      and (p_tenant_id is null or ce.tenant_id = p_tenant_id)
      and not exists (
        select 1
        from public.attribution_results ar
        where ar.order_id = o.id
          and ar.tenant_id = ce.tenant_id
          and ar.engine_type = 'deterministic'
      )
  )
  select
    tenant_id,
    order_id,
    click_event_id,
    conversation_event_id,
    external_ad_id
  from matched
  where rn = 1
  order by event_ts desc nulls last, conversation_event_id desc
  limit v_limit;
end;
$$;

revoke all on function public.resolve_identity_edges(uuid, integer) from public;
grant execute on function public.resolve_identity_edges(uuid, integer) to service_role;

create or replace function public.deterministic_attribution(
  p_tenant_id uuid default null,
  p_limit integer default 1000
)
returns table (
  inserted integer,
  skipped integer
)
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_candidates integer := 0;
  v_inserted integer := 0;
begin
  select count(*)
  into v_candidates
  from public.resolve_identity_edges(p_tenant_id, p_limit);

  with inserted_rows as (
    insert into public.attribution_results (
      tenant_id,
      order_id,
      engine_type,
      external_ad_id,
      credit,
      confidence_score,
      metadata
    )
    select
      r.tenant_id,
      r.order_id,
      'deterministic',
      r.external_ad_id,
      1.0::numeric,
      1.0::numeric,
      jsonb_build_object(
        'pipeline',
        'auto-attribution',
        'click_event_id',
        r.click_event_id,
        'conversation_event_id',
        r.conversation_event_id,
        'confidence',
        1.0
      )
    from public.resolve_identity_edges(p_tenant_id, p_limit) r
    where r.order_id is not null
      and not exists (
        select 1
        from public.attribution_results ar
        where ar.tenant_id = r.tenant_id
          and ar.order_id = r.order_id
          and ar.engine_type = 'deterministic'
      )
    returning 1
  )
  select count(*)
  into v_inserted
  from inserted_rows;

  inserted := v_inserted;
  skipped := greatest(v_candidates - v_inserted, 0);

  return next;
end;
$$;

revoke all on function public.deterministic_attribution(uuid, integer) from public;
grant execute on function public.deterministic_attribution(uuid, integer) to service_role;

commit;
