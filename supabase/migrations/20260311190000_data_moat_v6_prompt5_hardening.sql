begin;

create or replace function serve.default_review_priority_v1(p_reason_code text)
returns int
language sql
immutable
as $$
  select case lower(coalesce(p_reason_code, ''))
    when 'outcome_without_linkage' then 10
    when 'state_feature_inconsistency' then 15
    when 'low_confidence_classification' then 20
    when 'closing_without_outcome' then 25
    when 'fallback_not_configured' then 30
    else 50
  end;
$$;

create or replace function serve.enqueue_review_item_v1(
  p_tenant_id uuid,
  p_conversation_id text,
  p_source_type text,
  p_source_id text,
  p_reason_code text,
  p_priority int default 50,
  p_payload jsonb default '{}'::jsonb
)
returns serve.review_queue
language plpgsql
security definer
set search_path = serve, public
as $$
declare
  v_priority int := least(greatest(coalesce(p_priority, serve.default_review_priority_v1(p_reason_code)), 1), 100);
  v_dedupe_key text;
  v_row serve.review_queue;
begin
  if p_tenant_id is null then
    raise exception 'p_tenant_id is required';
  end if;

  if p_source_type is null or btrim(p_source_type) = '' then
    raise exception 'p_source_type is required';
  end if;

  if p_reason_code is null or btrim(p_reason_code) = '' then
    raise exception 'p_reason_code is required';
  end if;

  v_dedupe_key := serve.compute_review_dedupe_key_v1(
    p_tenant_id,
    nullif(btrim(p_conversation_id), ''),
    p_source_type,
    nullif(btrim(p_source_id), ''),
    p_reason_code
  );

  insert into serve.review_queue (
    tenant_id,
    conversation_id,
    source_type,
    source_id,
    reason_code,
    priority,
    status,
    payload,
    dedupe_key,
    hit_count,
    created_at,
    last_seen_at,
    updated_at
  )
  values (
    p_tenant_id,
    nullif(btrim(p_conversation_id), ''),
    lower(btrim(p_source_type)),
    nullif(btrim(p_source_id), ''),
    lower(btrim(p_reason_code)),
    v_priority,
    'open',
    coalesce(p_payload, '{}'::jsonb),
    v_dedupe_key,
    1,
    now(),
    now(),
    now()
  )
  on conflict (tenant_id, dedupe_key)
  where status = 'open'
  do update
    set hit_count = serve.review_queue.hit_count + 1,
        last_seen_at = now(),
        priority = least(serve.review_queue.priority, excluded.priority),
        payload = coalesce(serve.review_queue.payload, '{}'::jsonb) || coalesce(excluded.payload, '{}'::jsonb),
        updated_at = now()
  returning * into v_row;

  return v_row;
end;
$$;

create or replace function serve.tg_enqueue_state_review_v1()
returns trigger
language plpgsql
security definer
set search_path = serve, norm, public
as $$
declare
  v_feat public.conversation_features;
  v_has_outcome boolean := false;
  v_synced_for_same_event boolean := false;
begin
  select * into v_feat
  from public.conversation_features cf
  where cf.tenant_id = new.tenant_id
    and cf.conversation_id = new.conversation_id;

  if found then
    v_synced_for_same_event :=
      coalesce(v_feat.last_message_at, '-infinity'::timestamptz) >= coalesce(new.last_message_at, '-infinity'::timestamptz);

    if v_synced_for_same_event and (
         coalesce(v_feat.converted, false) <> coalesce(new.converted, false)
         or coalesce(v_feat.current_stage, 'new') <> coalesce(new.current_stage, 'new')
       ) then
      perform serve.enqueue_review_item_v1(
        new.tenant_id,
        new.conversation_id,
        'conversation_state',
        new.conversation_id,
        'state_feature_inconsistency',
        15,
        jsonb_build_object(
          'state_stage', new.current_stage,
          'feature_stage', v_feat.current_stage,
          'state_converted', new.converted,
          'feature_converted', v_feat.converted,
          'state_last_message_at', new.last_message_at,
          'feature_last_message_at', v_feat.last_message_at
        )
      );
    end if;
  end if;

  if new.current_stage = 'closing' and not coalesce(new.converted, false) then
    select exists (
      select 1
      from norm.processed_sale_outcomes pso
      where pso.tenant_id = new.tenant_id
        and pso.conversation_id = new.conversation_id
        and coalesce(pso.metadata ->> 'status', '') = 'applied'
    ) into v_has_outcome;

    if not v_has_outcome then
      perform serve.enqueue_review_item_v1(
        new.tenant_id,
        new.conversation_id,
        'conversation_state',
        new.conversation_id,
        'closing_without_outcome',
        25,
        jsonb_build_object('current_stage', new.current_stage, 'converted', new.converted)
      );
    end if;
  end if;

  return new;
end;
$$;

create or replace function serve.process_conversation_batch_v1(p_limit int default 200)
returns jsonb
language plpgsql
security definer
set search_path = serve, norm, public
as $$
declare
  v_limit int := greatest(coalesce(p_limit, 200), 1);
  v_event record;
  v_result jsonb;
  v_processed int := 0;
  v_duplicates int := 0;
  v_errors int := 0;
begin
  for v_event in
    select ce.id
    from public.conversation_events ce
    left join norm.processed_conversation_events pce
      on pce.tenant_id = ce.tenant_id
     and pce.conversation_event_id = ce.id
    where coalesce(btrim(ce.message_text), '') <> ''
      and pce.conversation_event_id is null
    order by coalesce(ce."timestamp", ce.updated_at, now()) asc
    limit v_limit
  loop
    begin
      v_result := serve.process_conversation_event_v1(v_event.id);
      if coalesce(v_result ->> 'status', '') = 'processed' then
        v_processed := v_processed + 1;
      elsif coalesce(v_result ->> 'status', '') = 'duplicate' then
        v_duplicates := v_duplicates + 1;
      end if;
    exception
      when others then
        v_errors := v_errors + 1;
    end;
  end loop;

  return jsonb_build_object(
    'processed', v_processed,
    'duplicates', v_duplicates,
    'errors', v_errors,
    'limit', v_limit
  );
end;
$$;

create or replace function public.tg_apply_sale_outcome_v1()
returns trigger
language plpgsql
security definer
set search_path = public, serve
as $$
begin
  if tg_op = 'UPDATE' then
    if old.status is not distinct from new.status
       and old.value is not distinct from new.value
       and old.revenue is not distinct from new.revenue
       and old.sale_value is not distinct from new.sale_value
       and old.converted is not distinct from new.converted
       and old.conversation_id is not distinct from new.conversation_id
       and old.lead_id is not distinct from new.lead_id
       and old.closed_at is not distinct from new.closed_at
       and old.outcome_source is not distinct from new.outcome_source then
      return new;
    end if;
  end if;

  if coalesce(new.status, 'pending') = 'pending'
     and not coalesce(new.converted, false)
     and coalesce(new.sale_value, new.value, new.revenue, 0) = 0 then
    return new;
  end if;

  perform serve.apply_sale_outcome_v1(new.id, 'sales_trigger');
  return new;
end;
$$;

grant execute on function serve.default_review_priority_v1(text) to service_role;
grant execute on function serve.enqueue_review_item_v1(uuid, text, text, text, text, int, jsonb) to service_role;
grant execute on function serve.tg_enqueue_state_review_v1() to service_role;
grant execute on function serve.process_conversation_batch_v1(int) to service_role;
grant execute on function public.tg_apply_sale_outcome_v1() to service_role;

commit;
