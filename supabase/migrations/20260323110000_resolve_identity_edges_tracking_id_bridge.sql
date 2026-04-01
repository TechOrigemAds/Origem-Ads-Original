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
  -- Priority path: canonical order_id/external_order_id (trk:<tracking_id>)
  -- joined with tracking_sessions.tracking_id.
  return query
  with order_tracking as (
    select
      o.tenant_id,
      o.id as order_id,
      case
        when o.order_id like 'trk:%' then substring(o.order_id from 5)
        when o.external_order_id like 'trk:%' then substring(o.external_order_id from 5)
        else null
      end as tracking_id,
      o.created_at
    from public.orders o
    where (p_tenant_id is null or o.tenant_id = p_tenant_id)
      and (
        o.order_id like 'trk:%'
        or o.external_order_id like 'trk:%'
      )
      and not exists (
        select 1
        from public.attribution_results ar
        where ar.order_id = o.id
          and ar.tenant_id = o.tenant_id
          and ar.engine_type = 'deterministic'
      )
  ),
  session_match as (
    select
      ot.tenant_id,
      ot.order_id,
      ts.ad_id,
      ts.tracking_id,
      ts.created_at as session_ts,
      row_number() over (
        partition by ot.tenant_id, ot.order_id
        order by ts.created_at desc, ts.id desc
      ) as rn
    from order_tracking ot
    join public.tracking_sessions ts
      on ts.tenant_id = ot.tenant_id
     and ts.tracking_id = ot.tracking_id
  ),
  click_match as (
    select
      sm.tenant_id,
      sm.order_id,
      sm.ad_id,
      sm.session_ts,
      ce.id as click_event_id,
      ce.created_at as click_ts,
      row_number() over (
        partition by sm.tenant_id, sm.order_id
        order by ce.created_at desc nulls last, ce.id desc
      ) as click_rn
    from session_match sm
    left join public.click_events ce
      on ce.tenant_id = sm.tenant_id
     and (
       ce.metadata ->> 'tracking_id' = sm.tracking_id
       or ce.refcode = sm.tracking_id
     )
    where sm.rn = 1
  )
  select
    cm.tenant_id,
    cm.order_id,
    cm.click_event_id,
    null::uuid as conversation_event_id,
    coalesce(cm.ad_id::text, '') as external_ad_id
  from click_match cm
  where cm.click_rn = 1
    and cm.ad_id is not null
  order by coalesce(cm.click_ts, cm.session_ts) desc nulls last
  limit v_limit;

  if found then
    return;
  end if;

  -- Existing compatibility paths (phone_hash / conversation_events)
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

  if v_has_conv_order_id and v_conv_order_type = 'uuid' then
    return query execute
      'select
         ce.tenant_id,
         conv.order_id,
         ce.id as click_event_id,
         conv.id as conversation_event_id,
         ce.ad_id::text as external_ad_id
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

  if v_has_conv_order_id then
    return query execute
      'with matched as (
         select
           ce.tenant_id,
           o.id as order_id,
           ce.id as click_event_id,
           conv.id as conversation_event_id,
           ce.ad_id::text as external_ad_id,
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
         m.tenant_id,
         m.order_id,
         m.click_event_id,
         m.conversation_event_id,
         m.external_ad_id
       from matched m
       where m.rn = 1
       order by m.event_ts desc nulls last, m.conversation_event_id desc
       limit $2'
    using p_tenant_id, v_limit;

    return;
  end if;

  return query
  with matched as (
    select
      ce.tenant_id,
      o.id as order_id,
      ce.id as click_event_id,
      conv.id as conversation_event_id,
      ce.ad_id::text as external_ad_id,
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
    m.tenant_id,
    m.order_id,
    m.click_event_id,
    m.conversation_event_id,
    m.external_ad_id
  from matched m
  where m.rn = 1
  order by m.event_ts desc nulls last, m.conversation_event_id desc
  limit v_limit;
end;
$$;

commit;
