begin;

create or replace function public.run_prompt2_smoke_v1(p_run_id text default null)
returns jsonb
language plpgsql
security definer
set search_path = public, norm, serve
as $$
declare
  v_tenant_id uuid;
  v_run_id text := coalesce(nullif(btrim(p_run_id), ''), encode(gen_random_bytes(6), 'hex'));
  v_phone_hash text := 'ph_prompt2_smoke_' || v_run_id;
  v_message1 text := 'quero comprar agora, me manda o pix';
  v_message2 text := 'ok obrigado';
  v_event1_id uuid;
  v_event2_id uuid;
  v_hash1 text;
  v_p1 jsonb;
  v_p2 jsonb;
  v_p3 jsonb;
  v_conversation_id text;
  s1 norm.conversation_state;
  s2 norm.conversation_state;
  s3 norm.conversation_state;
  f1 record;
  f2 record;
  p1 norm.processed_conversation_events;
  p2 norm.processed_conversation_events;
  c1 norm.message_classification_cache;
  c2 norm.message_classification_cache;
begin
  select id into v_tenant_id
  from public.tenants
  order by created_at asc
  limit 1;

  if v_tenant_id is null then
    raise exception 'prompt2 smoke: no tenant found';
  end if;

  insert into public.conversation_events (
    tenant_id,
    phone_hash,
    message_text,
    role,
    event_type,
    metadata,
    occurred_at
  )
  values (
    v_tenant_id,
    v_phone_hash,
    v_message1,
    'user',
    'purchase',
    jsonb_build_object('source', 'prompt2-smoke', 'run_id', v_run_id),
    now()
  )
  returning id into v_event1_id;

  v_p1 := public.process_conversation_event_v1(v_event1_id);
  if coalesce(v_p1 ->> 'status', '') <> 'processed' then
    raise exception 'prompt2 smoke: first process failed %', v_p1;
  end if;

  v_conversation_id := v_p1 ->> 'conversation_id';
  if v_conversation_id is null or btrim(v_conversation_id) = '' then
    raise exception 'prompt2 smoke: conversation_id missing';
  end if;

  select * into s1
  from norm.conversation_state
  where tenant_id = v_tenant_id
    and conversation_id = v_conversation_id;

  if not found then
    raise exception 'prompt2 smoke: state not created';
  end if;

  select messages_count, low_confidence_count, purchase_signal_count, current_stage
    into f1
  from public.conversation_features
  where tenant_id = v_tenant_id
    and conversation_id = v_conversation_id;

  if not found then
    raise exception 'prompt2 smoke: features not created';
  end if;

  select * into p1
  from norm.processed_conversation_events
  where tenant_id = v_tenant_id
    and conversation_event_id = v_event1_id;

  if not found then
    raise exception 'prompt2 smoke: processed event not registered';
  end if;

  v_hash1 := public.message_hash_v1(v_message1);

  select * into c1
  from norm.message_classification_cache
  where tenant_id = v_tenant_id
    and normalized_hash = v_hash1;

  if not found then
    raise exception 'prompt2 smoke: cache row missing';
  end if;

  v_p2 := public.process_conversation_event_v1(v_event1_id);
  if coalesce(v_p2 ->> 'status', '') <> 'duplicate' then
    raise exception 'prompt2 smoke: replay should be duplicate %', v_p2;
  end if;

  select * into s2
  from norm.conversation_state
  where tenant_id = v_tenant_id
    and conversation_id = v_conversation_id;

  select messages_count, low_confidence_count, purchase_signal_count, current_stage
    into f2
  from public.conversation_features
  where tenant_id = v_tenant_id
    and conversation_id = v_conversation_id;

  select * into p2
  from norm.processed_conversation_events
  where tenant_id = v_tenant_id
    and conversation_event_id = v_event1_id;

  select * into c2
  from norm.message_classification_cache
  where tenant_id = v_tenant_id
    and normalized_hash = v_hash1;

  if s2.message_count <> s1.message_count then
    raise exception 'prompt2 smoke: state.message_count changed on replay % -> %', s1.message_count, s2.message_count;
  end if;

  if f2.messages_count <> f1.messages_count then
    raise exception 'prompt2 smoke: features.messages_count changed on replay % -> %', f1.messages_count, f2.messages_count;
  end if;

  if f2.low_confidence_count <> f1.low_confidence_count then
    raise exception 'prompt2 smoke: low_confidence_count changed on replay % -> %', f1.low_confidence_count, f2.low_confidence_count;
  end if;

  if f2.purchase_signal_count <> f1.purchase_signal_count then
    raise exception 'prompt2 smoke: purchase_signal_count changed on replay % -> %', f1.purchase_signal_count, f2.purchase_signal_count;
  end if;

  if p2.replay_count <> p1.replay_count + 1 then
    raise exception 'prompt2 smoke: replay_count not incremented % -> %', p1.replay_count, p2.replay_count;
  end if;

  if c2.usage_count <> c1.usage_count then
    raise exception 'prompt2 smoke: cache usage_count changed on replay % -> %', c1.usage_count, c2.usage_count;
  end if;

  insert into public.conversation_events (
    tenant_id,
    phone_hash,
    message_text,
    role,
    event_type,
    metadata,
    occurred_at
  )
  values (
    v_tenant_id,
    v_phone_hash,
    v_message2,
    'user',
    'contact',
    jsonb_build_object('source', 'prompt2-smoke', 'run_id', v_run_id, 'step', 'monotonicity'),
    now() + interval '1 second'
  )
  returning id into v_event2_id;

  v_p3 := public.process_conversation_event_v1(v_event2_id);
  if coalesce(v_p3 ->> 'status', '') <> 'processed' then
    raise exception 'prompt2 smoke: second distinct event failed %', v_p3;
  end if;

  select * into s3
  from norm.conversation_state
  where tenant_id = v_tenant_id
    and conversation_id = v_conversation_id;

  if s1.current_stage <> 'closing' then
    raise exception 'prompt2 smoke: expected first stage closing, got %', s1.current_stage;
  end if;

  if s3.current_stage <> 'closing' then
    raise exception 'prompt2 smoke: stage regression detected % -> %', s1.current_stage, s3.current_stage;
  end if;

  return jsonb_build_object(
    'ok', true,
    'run_id', v_run_id,
    'tenant_id', v_tenant_id,
    'event_1', v_event1_id,
    'event_2', v_event2_id,
    'conversation_id', v_conversation_id,
    'checks', jsonb_build_object(
      'state_created', true,
      'features_created', true,
      'processed_registered', true,
      'replay_no_side_effect_dup', true,
      'replay_count_incremented', true,
      'cache_usage_stable_on_replay', true,
      'stage_monotonic', true
    )
  );
end;
$$;

grant execute on function public.run_prompt2_smoke_v1(text) to service_role;

commit;
