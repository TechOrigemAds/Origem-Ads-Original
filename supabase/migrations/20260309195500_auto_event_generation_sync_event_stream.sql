-- [CABECALHO FIXO] PROMPT 13 - Auto Event Generation (sync_event_stream)
-- Auditoria: emit_event OK, click_events/conversation_events/orders existem.

begin;

do $$
begin
  if to_regclass('public.event_stream') is null then
    raise exception '[sync_event_stream] tabela obrigatoria ausente: public.event_stream';
  end if;

  if to_regprocedure('public.emit_event(uuid,text,text,text,text,jsonb)') is null then
    raise exception '[sync_event_stream] funcao obrigatoria ausente: public.emit_event(uuid,text,text,text,text,jsonb)';
  end if;

  if to_regclass('public.click_events') is null then
    raise exception '[sync_event_stream] tabela obrigatoria ausente: public.click_events';
  end if;

  if to_regclass('public.conversation_events') is null then
    raise exception '[sync_event_stream] tabela obrigatoria ausente: public.conversation_events';
  end if;

  if to_regclass('public.orders') is null then
    raise exception '[sync_event_stream] tabela obrigatoria ausente: public.orders';
  end if;

  raise notice '[sync_event_stream] auditoria: ok';
end
$$;

create or replace function public.sync_event_stream(p_tenant_id uuid)
returns table(events_synced int)
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_count int := 0;
  v_step int := 0;
  v_is_service_role boolean := false;
begin
  if p_tenant_id is null then
    raise exception 'p_tenant_id is required';
  end if;

  v_is_service_role := coalesce(
    nullif(auth.jwt() ->> 'role', ''),
    nullif(current_setting('request.jwt.claim.role', true), '')
  ) = 'service_role';

  if not v_is_service_role and not public.is_tenant_member(p_tenant_id) then
    raise exception 'forbidden: tenant membership required';
  end if;

  -- Clicks
  insert into public.event_stream (
    tenant_id,
    identity_key,
    event_type,
    source_table,
    source_id,
    payload
  )
  select
    p_tenant_id,
    coalesce(
      nullif(to_jsonb(c) ->> 'phone_hash', ''),
      nullif(to_jsonb(c) ->> 'phone_number', ''),
      nullif(to_jsonb(c) ->> 'phonenumber', '')
    ) as identity_key,
    'click'::text as event_type,
    'click_events'::text as source_table,
    c.id::text as source_id,
    jsonb_strip_nulls(
      jsonb_build_object(
        'externaladid',
          coalesce(
            nullif(to_jsonb(c) ->> 'ad_id', ''),
            nullif(to_jsonb(c) ->> 'external_ad_id', ''),
            nullif(to_jsonb(c) ->> 'externaladid', '')
          ),
        'campaignid',
          coalesce(
            nullif(to_jsonb(c) ->> 'utm_campaign', ''),
            nullif((to_jsonb(c) -> 'query_params') ->> 'campaignid', ''),
            nullif((to_jsonb(c) -> 'query_params') ->> 'campaign_id', ''),
            nullif((to_jsonb(c) -> 'metadata') ->> 'campaignid', ''),
            nullif((to_jsonb(c) -> 'metadata') ->> 'campaign_id', '')
          ),
        'click_id',
          coalesce(
            nullif(to_jsonb(c) ->> 'click_id', ''),
            c.id::text
          )
      )
    ) as payload
  from public.click_events c
  where c.tenant_id = p_tenant_id
    and not exists (
      select 1
      from public.event_stream es
      where es.tenant_id = p_tenant_id
        and es.source_table = 'click_events'
        and es.source_id = c.id::text
    );

  get diagnostics v_step = row_count;
  v_count := v_count + v_step;

  -- Conversations
  insert into public.event_stream (
    tenant_id,
    identity_key,
    event_type,
    source_table,
    source_id,
    payload
  )
  select
    p_tenant_id,
    coalesce(
      nullif(to_jsonb(cv) ->> 'phone_hash', ''),
      nullif(to_jsonb(cv) ->> 'phone_number', ''),
      nullif(to_jsonb(cv) ->> 'phonenumber', '')
    ) as identity_key,
    coalesce(
      nullif(to_jsonb(cv) ->> 'event_type', ''),
      nullif(to_jsonb(cv) ->> 'role', ''),
      'conversation'
    ) as event_type,
    'conversation_events'::text as source_table,
    cv.id::text as source_id,
    jsonb_strip_nulls(
      jsonb_build_object(
        'messagetext',
          coalesce(
            nullif(to_jsonb(cv) ->> 'message_text', ''),
            nullif(to_jsonb(cv) ->> 'messagetext', '')
          ),
        'conversationid',
          coalesce(
            nullif(to_jsonb(cv) ->> 'conversation_id', ''),
            nullif(to_jsonb(cv) ->> 'conversationid', ''),
            nullif(to_jsonb(cv) ->> 'click_id', ''),
            cv.id::text
          ),
        'event_value',
          nullif(to_jsonb(cv) ->> 'event_value', ''),
        'revenue',
          nullif(to_jsonb(cv) ->> 'revenue', '')
      )
    ) as payload
  from public.conversation_events cv
  where cv.tenant_id = p_tenant_id
    and not exists (
      select 1
      from public.event_stream es
      where es.tenant_id = p_tenant_id
        and es.source_table = 'conversation_events'
        and es.source_id = cv.id::text
    );

  get diagnostics v_step = row_count;
  v_count := v_count + v_step;

  -- Orders
  insert into public.event_stream (
    tenant_id,
    identity_key,
    event_type,
    source_table,
    source_id,
    payload
  )
  select
    p_tenant_id,
    coalesce(
      nullif(to_jsonb(o) ->> 'phone_hash', ''),
      nullif(to_jsonb(o) ->> 'phone_number', ''),
      nullif(to_jsonb(o) ->> 'phonenumber', '')
    ) as identity_key,
    'order'::text as event_type,
    'orders'::text as source_table,
    o.id::text as source_id,
    jsonb_strip_nulls(
      jsonb_build_object(
        'ordervalue',
          coalesce(
            nullif(to_jsonb(o) ->> 'revenue', ''),
            nullif(to_jsonb(o) ->> 'order_value', ''),
            nullif(to_jsonb(o) ->> 'ordervalue', '')
          ),
        'status',
          nullif(to_jsonb(o) ->> 'status', ''),
        'order_id',
          coalesce(
            nullif(to_jsonb(o) ->> 'order_id', ''),
            nullif(to_jsonb(o) ->> 'external_order_id', ''),
            o.id::text
          )
      )
    ) as payload
  from public.orders o
  where o.tenant_id = p_tenant_id
    and not exists (
      select 1
      from public.event_stream es
      where es.tenant_id = p_tenant_id
        and es.source_table = 'orders'
        and es.source_id = o.id::text
    );

  get diagnostics v_step = row_count;
  v_count := v_count + v_step;

  return query select v_count;
end;
$$;

revoke all on function public.sync_event_stream(uuid) from public;
grant execute on function public.sync_event_stream(uuid) to authenticated, service_role;

commit;
