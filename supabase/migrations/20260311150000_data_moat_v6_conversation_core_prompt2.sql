begin;

create table if not exists norm.pipeline_defaults (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

insert into norm.pipeline_defaults (key, value)
values ('classifier_min_confidence', to_jsonb(0.65::numeric))
on conflict (key) do update
set value = excluded.value,
    updated_at = now();

create or replace function norm.classifier_min_confidence_v1()
returns numeric
language sql
stable
as $$
  select coalesce((value #>> '{}')::numeric, 0.65)
  from norm.pipeline_defaults
  where key = 'classifier_min_confidence'
  union all
  select 0.65
  limit 1;
$$;

create or replace function norm.normalize_message_text_v1(p_text text)
returns text
language plpgsql
immutable
as $$
declare
  v_text text := lower(coalesce(p_text, ''));
begin
  v_text := regexp_replace(v_text, E'[\n\r\t]+', ' ', 'g');
  v_text := regexp_replace(v_text, '[[:cntrl:]]+', ' ', 'g');
  v_text := regexp_replace(v_text, '\s+', ' ', 'g');
  v_text := btrim(v_text);
  return v_text;
end;
$$;

create or replace function norm.message_hash_v1(p_text text)
returns text
language sql
immutable
as $$
  select encode(extensions.digest(norm.normalize_message_text_v1(p_text), 'sha256'), 'hex');
$$;

create table if not exists norm.message_classification_cache (
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  normalized_hash text not null,
  normalized_text text not null,
  intent text not null,
  objection text not null,
  stage text not null,
  confidence numeric(4,3) not null,
  source text not null default 'sql',
  usage_count bigint not null default 1,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (tenant_id, normalized_hash),
  constraint message_cache_intent_check check (intent in ('price', 'delivery', 'availability', 'purchase', 'discount', 'comparison', 'other')),
  constraint message_cache_objection_check check (objection in ('price_resistance', 'delivery_friction', 'availability_friction', 'trust', 'timing', 'none')),
  constraint message_cache_stage_check check (stage in ('new', 'considering', 'negotiating', 'closing', 'won', 'lost')),
  constraint message_cache_confidence_check check (confidence >= 0 and confidence <= 1)
);

create index if not exists idx_norm_message_cache_tenant_last_seen
  on norm.message_classification_cache (tenant_id, last_seen_at desc);

create table if not exists norm.processed_conversation_events (
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  conversation_event_id uuid not null references public.conversation_events(id) on delete cascade,
  normalized_hash text,
  classification_source text,
  processed_at timestamptz not null default now(),
  replay_count int not null default 0,
  last_replayed_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  primary key (tenant_id, conversation_event_id)
);

create index if not exists idx_norm_processed_conversation_events_processed_at
  on norm.processed_conversation_events (processed_at desc);

create table if not exists norm.conversation_state (
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  conversation_id text not null,
  current_stage text not null default 'new',
  last_intent text not null default 'other',
  last_objection text not null default 'none',
  message_count int not null default 0,
  last_message_at timestamptz,
  converted boolean not null default false,
  sale_value numeric(14,2),
  stage_rank int not null default 1,
  terminal_reason text,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  primary key (tenant_id, conversation_id),
  constraint conversation_state_stage_check check (current_stage in ('new', 'considering', 'negotiating', 'closing', 'won', 'lost')),
  constraint conversation_state_intent_check check (last_intent in ('price', 'delivery', 'availability', 'purchase', 'discount', 'comparison', 'other')),
  constraint conversation_state_objection_check check (last_objection in ('price_resistance', 'delivery_friction', 'availability_friction', 'trust', 'timing', 'none'))
);

create index if not exists idx_norm_conversation_state_tenant_updated
  on norm.conversation_state (tenant_id, updated_at desc);

create unique index if not exists idx_conv_features_tenant_conversation
  on public.conversation_features (tenant_id, conversation_id);

alter table public.conversation_features
  add column if not exists current_stage text,
  add column if not exists last_intent text,
  add column if not exists last_objection text,
  add column if not exists last_message_at timestamptz,
  add column if not exists converted boolean,
  add column if not exists sale_value numeric(14,2),
  add column if not exists low_confidence_count int,
  add column if not exists purchase_signal_count int;

update public.conversation_features
set
  current_stage = coalesce(current_stage, 'new'),
  last_intent = coalesce(last_intent, 'other'),
  last_objection = coalesce(last_objection, 'none'),
  converted = coalesce(converted, false),
  low_confidence_count = coalesce(low_confidence_count, 0),
  purchase_signal_count = coalesce(purchase_signal_count, 0)
where current_stage is null
   or last_intent is null
   or last_objection is null
   or converted is null
   or low_confidence_count is null
   or purchase_signal_count is null;

alter table public.conversation_features
  alter column current_stage set default 'new',
  alter column last_intent set default 'other',
  alter column last_objection set default 'none',
  alter column converted set default false,
  alter column low_confidence_count set default 0,
  alter column purchase_signal_count set default 0;

create or replace function serve.conversation_stage_rank_v1(p_stage text)
returns int
language sql
immutable
as $$
  select case lower(coalesce(p_stage, 'new'))
    when 'new' then 1
    when 'considering' then 2
    when 'negotiating' then 3
    when 'closing' then 4
    when 'won' then 5
    when 'lost' then 5
    else 1
  end;
$$;

create or replace function serve.resolve_next_stage_v1(
  p_current_stage text,
  p_candidate_stage text,
  p_converted boolean default false,
  p_is_negative_outcome boolean default false,
  p_allow_regression boolean default false
)
returns text
language plpgsql
immutable
as $$
declare
  v_current text := lower(coalesce(nullif(btrim(p_current_stage), ''), 'new'));
  v_candidate text := lower(coalesce(nullif(btrim(p_candidate_stage), ''), 'new'));
  v_current_rank int := serve.conversation_stage_rank_v1(v_current);
  v_candidate_rank int := serve.conversation_stage_rank_v1(v_candidate);
begin
  if v_current in ('won', 'lost') then
    return v_current;
  end if;

  if coalesce(p_converted, false) then
    return 'won';
  end if;

  if coalesce(p_is_negative_outcome, false) then
    return 'lost';
  end if;

  if v_candidate in ('won', 'lost') then
    return v_current;
  end if;

  if coalesce(p_allow_regression, false) then
    return v_candidate;
  end if;

  if v_candidate_rank > v_current_rank then
    return v_candidate;
  end if;

  return v_current;
end;
$$;

create or replace function serve.classify_message_sql_v1(p_normalized_text text)
returns table (
  intent text,
  objection text,
  stage text,
  confidence numeric,
  has_strong_match boolean
)
language plpgsql
immutable
as $$
declare
  v_text text := coalesce(p_normalized_text, '');
  v_intent text := 'other';
  v_objection text := 'none';
  v_stage text := 'new';
  v_confidence numeric := 0.50;
  v_strong boolean := false;
begin
  if v_text = '' then
    return query select 'other', 'none', 'new', 0.50::numeric, false;
    return;
  end if;

  if v_text ~ '(pix|checkout|link de pagamento|link pagamento|finalizar|fechar pedido|quero comprar|vou comprar|endereco de entrega|como pago|forma de pagamento)' then
    v_intent := 'purchase';
    v_stage := 'closing';
    v_confidence := 0.90;
    v_strong := true;
  elsif v_text ~ '(comprar|compra|pedido|quero fechar|fechar|pagamento)' then
    v_intent := 'purchase';
    v_stage := 'closing';
    v_confidence := 0.82;
    v_strong := true;
  elsif v_text ~ '(desconto|promocao|promoção|cupom|mais barato)' then
    v_intent := 'discount';
    v_stage := 'negotiating';
    v_confidence := 0.78;
  elsif v_text ~ '((preco|preço)|valor|custa|quanto|(orcamento|orçamento))' then
    v_intent := 'price';
    v_stage := 'considering';
    v_confidence := 0.74;
  elsif v_text ~ '(entrega|frete|prazo|envio)' then
    v_intent := 'delivery';
    v_stage := 'considering';
    v_confidence := 0.73;
  elsif v_text ~ '(estoque|(disponivel|disponível)|tem (disponivel|disponível)|tem\?)' then
    v_intent := 'availability';
    v_stage := 'considering';
    v_confidence := 0.72;
  elsif v_text ~ '(compar|(diferenca|diferença)|versus|vs\b|melhor que)' then
    v_intent := 'comparison';
    v_stage := 'considering';
    v_confidence := 0.70;
  else
    v_intent := 'other';
    v_stage := 'new';
    v_confidence := 0.55;
  end if;

  if v_text ~ '(caro|muito caro|(preco|preço) alto|valor alto)' then
    v_objection := 'price_resistance';
    v_stage := 'negotiating';
    v_confidence := greatest(v_confidence, 0.78);
  elsif v_text ~ '(frete caro|entrega demorada|demora|atraso)' then
    v_objection := 'delivery_friction';
    v_stage := 'negotiating';
    v_confidence := greatest(v_confidence, 0.76);
  elsif v_text ~ '(sem estoque|(indisponivel|indisponível)|(nao|não) tem)' then
    v_objection := 'availability_friction';
    v_stage := 'negotiating';
    v_confidence := greatest(v_confidence, 0.75);
  elsif v_text ~ '((confianca|confiança)|golpe|garantia|seguro)' then
    v_objection := 'trust';
    v_stage := 'negotiating';
    v_confidence := greatest(v_confidence, 0.72);
  elsif v_text ~ '(depois|agora (nao|não)|sem tempo|mais tarde)' then
    v_objection := 'timing';
    v_stage := 'considering';
    v_confidence := greatest(v_confidence, 0.70);
  end if;

  return query
  select v_intent, v_objection, v_stage, least(greatest(v_confidence, 0), 1), v_strong;
end;
$$;

create or replace function serve.resolve_conversation_id_v1(p_event public.conversation_events)
returns text
language sql
immutable
as $$
  select coalesce(
    nullif((to_jsonb(p_event) ->> 'conversation_id'), ''),
    nullif((to_jsonb(p_event) ->> 'tracking_id'), ''),
    nullif(p_event.phone_hash, ''),
    p_event.id::text
  );
$$;

create or replace function serve.process_conversation_event_v1(p_event_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = serve, norm, public, audit
as $$
declare
  v_event public.conversation_events;
  v_conversation_id text;
  v_message_text text;
  v_normalized_text text;
  v_normalized_hash text;
  v_guard_inserted int := 0;
  v_cache norm.message_classification_cache;
  v_current norm.conversation_state;
  v_intent text := 'other';
  v_objection text := 'none';
  v_stage text := 'new';
  v_confidence numeric := 0.5;
  v_has_strong_match boolean := false;
  v_next_stage text;
  v_low_confidence boolean := false;
  v_fallback_eligible boolean := false;
  v_terminal_outcome boolean := false;
  v_classification_source text := 'sql';
  v_min_conf numeric := norm.classifier_min_confidence_v1();
begin
  select *
    into v_event
  from public.conversation_events ce
  where ce.id = p_event_id
  for update;

  if not found then
    return jsonb_build_object('status', 'not_found', 'event_id', p_event_id);
  end if;

  v_message_text := coalesce(v_event.message_text, '');

  insert into norm.processed_conversation_events (
    tenant_id,
    conversation_event_id,
    processed_at,
    metadata
  )
  values (
    v_event.tenant_id,
    v_event.id,
    now(),
    jsonb_build_object('guard', 'inserted_before_side_effects')
  )
  on conflict (tenant_id, conversation_event_id) do nothing;

  get diagnostics v_guard_inserted = row_count;

  if v_guard_inserted = 0 then
    update norm.processed_conversation_events
    set replay_count = replay_count + 1,
        last_replayed_at = now()
    where tenant_id = v_event.tenant_id
      and conversation_event_id = v_event.id;

    return jsonb_build_object(
      'status', 'duplicate',
      'event_id', v_event.id,
      'side_effects', 'suppressed'
    );
  end if;

  v_conversation_id := serve.resolve_conversation_id_v1(v_event);
  v_normalized_text := norm.normalize_message_text_v1(v_message_text);
  v_normalized_hash := norm.message_hash_v1(v_message_text);

  select *
    into v_cache
  from norm.message_classification_cache c
  where c.tenant_id = v_event.tenant_id
    and c.normalized_hash = v_normalized_hash
  limit 1;

  if found then
    v_classification_source := 'cache';

    update norm.message_classification_cache
    set usage_count = usage_count + 1,
        last_seen_at = now(),
        updated_at = now()
    where tenant_id = v_event.tenant_id
      and normalized_hash = v_normalized_hash;
    v_intent := v_cache.intent;
    v_objection := v_cache.objection;
    v_stage := v_cache.stage;
    v_confidence := v_cache.confidence;
    v_has_strong_match := true;
  else
    select *
      into v_intent, v_objection, v_stage, v_confidence, v_has_strong_match
    from serve.classify_message_sql_v1(v_normalized_text);

    insert into norm.message_classification_cache (
      tenant_id,
      normalized_hash,
      normalized_text,
      intent,
      objection,
      stage,
      confidence,
      source,
      usage_count,
      first_seen_at,
      last_seen_at,
      updated_at
    )
    values (
      v_event.tenant_id,
      v_normalized_hash,
      v_normalized_text,
      v_intent,
      v_objection,
      v_stage,
      v_confidence,
      'sql',
      1,
      now(),
      now(),
      now()
    )
    on conflict (tenant_id, normalized_hash)
    do nothing;
  end if;

  v_low_confidence := coalesce(v_confidence, 0) < v_min_conf;

  select *
    into v_current
  from norm.conversation_state cs
  where cs.tenant_id = v_event.tenant_id
    and cs.conversation_id = v_conversation_id
  for update;

  if found then
    v_terminal_outcome := v_current.current_stage in ('won', 'lost') or coalesce(v_current.converted, false);
    v_next_stage := serve.resolve_next_stage_v1(
      v_current.current_stage,
      v_stage,
      v_current.converted,
      false,
      false
    );
  else
    v_next_stage := serve.resolve_next_stage_v1('new', v_stage, false, false, false);
  end if;

  v_fallback_eligible := (
    v_normalized_text <> ''
    and (v_low_confidence or v_intent = 'other')
    and not coalesce(v_has_strong_match, false)
    and not v_terminal_outcome
  );

  insert into norm.conversation_state (
    tenant_id,
    conversation_id,
    current_stage,
    stage_rank,
    last_intent,
    last_objection,
    message_count,
    last_message_at,
    converted,
    sale_value,
    updated_at
  )
  values (
    v_event.tenant_id,
    v_conversation_id,
    v_next_stage,
    serve.conversation_stage_rank_v1(v_next_stage),
    v_intent,
    v_objection,
    1,
    coalesce(v_event."timestamp", now()),
    false,
    null,
    now()
  )
  on conflict (tenant_id, conversation_id)
  do update
    set current_stage = serve.resolve_next_stage_v1(
          norm.conversation_state.current_stage,
          excluded.current_stage,
          norm.conversation_state.converted,
          false,
          false
        ),
        stage_rank = serve.conversation_stage_rank_v1(
          serve.resolve_next_stage_v1(
            norm.conversation_state.current_stage,
            excluded.current_stage,
            norm.conversation_state.converted,
            false,
            false
          )
        ),
        last_intent = excluded.last_intent,
        last_objection = excluded.last_objection,
        message_count = norm.conversation_state.message_count + 1,
        last_message_at = greatest(coalesce(norm.conversation_state.last_message_at, excluded.last_message_at), excluded.last_message_at),
        updated_at = now();

  insert into public.conversation_features (
    tenant_id,
    phone_hash,
    conversation_id,
    messages_count,
    conversation_duration_seconds,
    budget_requested,
    budget_sent,
    created_at,
    current_stage,
    last_intent,
    last_objection,
    last_message_at,
    converted,
    sale_value,
    low_confidence_count,
    purchase_signal_count
  )
  values (
    v_event.tenant_id,
    v_event.phone_hash,
    v_conversation_id,
    1,
    0,
    v_intent in ('price', 'discount'),
    false,
    now(),
    v_next_stage,
    v_intent,
    v_objection,
    coalesce(v_event."timestamp", now()),
    false,
    null,
    case when v_low_confidence then 1 else 0 end,
    case when v_intent = 'purchase' then 1 else 0 end
  )
  on conflict (tenant_id, conversation_id)
  do update
    set messages_count = public.conversation_features.messages_count + 1,
        conversation_duration_seconds = greatest(
          public.conversation_features.conversation_duration_seconds,
          extract(epoch from (excluded.last_message_at - coalesce(public.conversation_features.created_at, excluded.last_message_at)))::int
        ),
        budget_requested = public.conversation_features.budget_requested or excluded.budget_requested,
        current_stage = excluded.current_stage,
        last_intent = excluded.last_intent,
        last_objection = excluded.last_objection,
        last_message_at = greatest(coalesce(public.conversation_features.last_message_at, excluded.last_message_at), excluded.last_message_at),
        converted = public.conversation_features.converted,
        sale_value = public.conversation_features.sale_value,
        low_confidence_count = public.conversation_features.low_confidence_count + case when v_low_confidence then 1 else 0 end,
        purchase_signal_count = public.conversation_features.purchase_signal_count + case when v_intent = 'purchase' then 1 else 0 end;

  update norm.processed_conversation_events
  set normalized_hash = v_normalized_hash,
      classification_source = v_classification_source,
      metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object(
        'intent', v_intent,
        'objection', v_objection,
        'stage', v_next_stage,
        'confidence', v_confidence,
        'low_confidence', v_low_confidence,
        'fallback_eligible', v_fallback_eligible,
        'fallback_attempted', false,
        'fallback_reason', case when v_fallback_eligible then 'not_configured' else null end
      )
  where tenant_id = v_event.tenant_id
    and conversation_event_id = v_event.id;

  return jsonb_build_object(
    'status', 'processed',
    'event_id', v_event.id,
    'conversation_id', v_conversation_id,
    'classification_source', v_classification_source,
    'intent', v_intent,
    'objection', v_objection,
    'stage', v_next_stage,
    'confidence', v_confidence,
    'low_confidence', v_low_confidence,
    'fallback_eligible', v_fallback_eligible
  );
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
    where coalesce(btrim(ce.message_text), '') <> ''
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

create or replace function public.normalize_message_text_v1(p_text text)
returns text
language sql
immutable
as $$ select norm.normalize_message_text_v1(p_text); $$;

create or replace function public.message_hash_v1(p_text text)
returns text
language sql
immutable
as $$ select norm.message_hash_v1(p_text); $$;

create or replace function public.process_conversation_event_v1(p_event_id uuid)
returns jsonb
language sql
security definer
set search_path = serve, public
as $$ select serve.process_conversation_event_v1(p_event_id); $$;

create or replace function public.process_conversation_batch_v1(p_limit int default 200)
returns jsonb
language sql
security definer
set search_path = serve, public
as $$ select serve.process_conversation_batch_v1(p_limit); $$;

alter table norm.message_classification_cache enable row level security;
alter table norm.message_classification_cache force row level security;
alter table norm.processed_conversation_events enable row level security;
alter table norm.processed_conversation_events force row level security;
alter table norm.conversation_state enable row level security;
alter table norm.conversation_state force row level security;

drop policy if exists norm_message_cache_tenant_access on norm.message_classification_cache;
create policy norm_message_cache_tenant_access
on norm.message_classification_cache
for select
to authenticated
using (public.is_tenant_member(tenant_id));

drop policy if exists norm_message_cache_service_role_all on norm.message_classification_cache;
create policy norm_message_cache_service_role_all
on norm.message_classification_cache
for all
to service_role
using (true)
with check (true);

drop policy if exists norm_processed_events_tenant_access on norm.processed_conversation_events;
create policy norm_processed_events_tenant_access
on norm.processed_conversation_events
for select
to authenticated
using (public.is_tenant_member(tenant_id));

drop policy if exists norm_processed_events_service_role_all on norm.processed_conversation_events;
create policy norm_processed_events_service_role_all
on norm.processed_conversation_events
for all
to service_role
using (true)
with check (true);

drop policy if exists norm_conversation_state_tenant_access on norm.conversation_state;
create policy norm_conversation_state_tenant_access
on norm.conversation_state
for all
to authenticated
using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));

drop policy if exists norm_conversation_state_service_role_all on norm.conversation_state;
create policy norm_conversation_state_service_role_all
on norm.conversation_state
for all
to service_role
using (true)
with check (true);

grant select on norm.message_classification_cache, norm.processed_conversation_events, norm.conversation_state to authenticated;
grant select, insert, update, delete on norm.message_classification_cache, norm.processed_conversation_events, norm.conversation_state to service_role;
grant execute on function norm.classifier_min_confidence_v1() to service_role;
grant execute on function norm.normalize_message_text_v1(text) to service_role;
grant execute on function norm.message_hash_v1(text) to service_role;
grant execute on function serve.process_conversation_event_v1(uuid) to service_role;
grant execute on function serve.process_conversation_batch_v1(int) to service_role;
grant execute on function serve.classify_message_sql_v1(text) to service_role;
grant execute on function serve.resolve_next_stage_v1(text, text, boolean, boolean, boolean) to service_role;
grant execute on function public.normalize_message_text_v1(text) to authenticated, service_role;
grant execute on function public.message_hash_v1(text) to authenticated, service_role;
grant execute on function public.process_conversation_event_v1(uuid) to service_role;
grant execute on function public.process_conversation_batch_v1(int) to service_role;

commit;

