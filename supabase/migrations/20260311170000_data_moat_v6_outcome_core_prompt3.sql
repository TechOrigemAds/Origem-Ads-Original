begin;

alter table public.sales
  add column if not exists conversation_id text,
  add column if not exists lead_id text,
  add column if not exists converted boolean,
  add column if not exists sale_value numeric(14,2),
  add column if not exists currency text,
  add column if not exists product_name text,
  add column if not exists service_name text,
  add column if not exists outcome_source text,
  add column if not exists closed_at timestamptz;

create index if not exists idx_sales_tenant_conversation_id
  on public.sales (tenant_id, conversation_id)
  where conversation_id is not null;

create index if not exists idx_sales_tenant_lead_id
  on public.sales (tenant_id, lead_id)
  where lead_id is not null;

create table if not exists norm.processed_sale_outcomes (
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  outcome_key text not null,
  sale_id uuid not null references public.sales(id) on delete cascade,
  unique_external_id text,
  conversation_id text,
  processed_at timestamptz not null default now(),
  replay_count int not null default 0,
  last_replayed_at timestamptz,
  last_actor text,
  metadata jsonb not null default '{}'::jsonb,
  primary key (tenant_id, outcome_key)
);

create index if not exists idx_norm_processed_sale_outcomes_sale_id
  on norm.processed_sale_outcomes (sale_id);

create index if not exists idx_norm_processed_sale_outcomes_processed_at
  on norm.processed_sale_outcomes (processed_at desc);

create or replace function public.tg_sales_fill_outcome_context_v1()
returns trigger
language plpgsql
as $$
begin
  new.currency := coalesce(nullif(btrim(new.currency), ''), nullif(btrim(coalesce(new.metadata ->> 'currency', '')), ''), 'BRL');
  new.outcome_source := coalesce(nullif(btrim(new.outcome_source), ''), nullif(btrim(coalesce(new.metadata ->> 'outcome_source', '')), ''), nullif(btrim(new.provider), ''), 'sales');
  new.conversation_id := coalesce(nullif(btrim(new.conversation_id), ''), nullif(btrim(coalesce(new.metadata ->> 'conversation_id', '')), ''), nullif(btrim(new.tracking_id), ''));
  new.lead_id := coalesce(nullif(btrim(new.lead_id), ''), nullif(btrim(coalesce(new.metadata ->> 'lead_id', '')), ''));
  new.product_name := coalesce(nullif(btrim(new.product_name), ''), nullif(btrim(coalesce(new.metadata ->> 'product_name', '')), ''));
  new.service_name := coalesce(nullif(btrim(new.service_name), ''), nullif(btrim(coalesce(new.metadata ->> 'service_name', '')), ''));
  new.closed_at := coalesce(new.closed_at, new.confirmed_at, new.created_at);
  new.sale_value := coalesce(new.sale_value, new.value, new.revenue, 0);

  if new.converted is null then
    if new.status = 'confirmed' then
      new.converted := true;
    elsif new.status = 'refunded' then
      new.converted := false;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_sales_fill_outcome_context_v1 on public.sales;
create trigger trg_sales_fill_outcome_context_v1
before insert or update on public.sales
for each row
execute function public.tg_sales_fill_outcome_context_v1();

create or replace function serve.apply_sale_outcome_v1(
  p_sale_id uuid,
  p_actor text default 'system'
)
returns jsonb
language plpgsql
security definer
set search_path = serve, norm, public, audit
as $$
declare
  v_sale public.sales;
  v_outcome_key text;
  v_actor text := coalesce(nullif(btrim(p_actor), ''), 'system');
  v_conversation_id text;
  v_lead_id text;
  v_outcome_source text;
  v_closed_at timestamptz;
  v_sale_value numeric(14,2);
  v_converted boolean;
  v_negative boolean;
  v_next_stage text;
  v_inserted int := 0;
  v_replay_count int := 0;
  v_state norm.conversation_state;
  v_audit_event_id text;
begin
  select *
    into v_sale
  from public.sales s
  where s.id = p_sale_id
  for update;

  if not found then
    return jsonb_build_object('status', 'not_found', 'sale_id', p_sale_id);
  end if;

  v_outcome_key := coalesce(nullif(btrim(v_sale.unique_external_id), ''), v_sale.id::text);
  v_conversation_id := coalesce(nullif(btrim(v_sale.conversation_id), ''), nullif(btrim(coalesce(v_sale.metadata ->> 'conversation_id', '')), ''), nullif(btrim(v_sale.tracking_id), ''));
  v_lead_id := coalesce(nullif(btrim(v_sale.lead_id), ''), nullif(btrim(coalesce(v_sale.metadata ->> 'lead_id', '')), ''));
  v_outcome_source := coalesce(nullif(btrim(v_sale.outcome_source), ''), nullif(btrim(v_sale.provider), ''), 'sales');
  v_closed_at := coalesce(v_sale.closed_at, v_sale.confirmed_at, v_sale.created_at, now());
  v_sale_value := coalesce(v_sale.sale_value, v_sale.value, v_sale.revenue, 0);
  v_converted := coalesce(v_sale.converted, case when v_sale.status = 'confirmed' then true when v_sale.status = 'refunded' then false else null end, false);
  v_negative := (v_sale.status = 'refunded') or (not v_converted);

  insert into norm.processed_sale_outcomes (
    tenant_id,
    outcome_key,
    sale_id,
    unique_external_id,
    conversation_id,
    processed_at,
    last_actor,
    metadata
  )
  values (
    v_sale.tenant_id,
    v_outcome_key,
    v_sale.id,
    v_sale.unique_external_id,
    v_conversation_id,
    now(),
    v_actor,
    jsonb_build_object(
      'sale_id', v_sale.id,
      'lead_id', v_lead_id,
      'converted', v_converted,
      'sale_value', v_sale_value,
      'currency', coalesce(v_sale.currency, 'BRL'),
      'outcome_source', v_outcome_source,
      'closed_at', v_closed_at
    )
  )
  on conflict (tenant_id, outcome_key) do nothing;

  get diagnostics v_inserted = row_count;

  if v_inserted = 0 then
    update norm.processed_sale_outcomes
    set replay_count = replay_count + 1,
        last_replayed_at = now(),
        last_actor = v_actor,
        metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object('last_replay_sale_id', v_sale.id)
    where tenant_id = v_sale.tenant_id
      and outcome_key = v_outcome_key
    returning replay_count into v_replay_count;

    v_audit_event_id := audit.log_admin_event(
      v_actor,
      'sale_outcome_replay_suppressed',
      'public.sales',
      jsonb_build_object('sale_id', v_sale.id, 'outcome_key', v_outcome_key, 'replay_count', v_replay_count)
    );

    return jsonb_build_object(
      'status', 'duplicate',
      'sale_id', v_sale.id,
      'outcome_key', v_outcome_key,
      'replay_count', v_replay_count,
      'audit_event_id', v_audit_event_id
    );
  end if;

  if v_conversation_id is null then
    v_audit_event_id := audit.log_admin_event(
      v_actor,
      'sale_outcome_linkage_missing',
      'public.sales',
      jsonb_build_object('sale_id', v_sale.id, 'outcome_key', v_outcome_key, 'tracking_id', v_sale.tracking_id)
    );

    update norm.processed_sale_outcomes
    set metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object('status', 'no_linkage', 'audit_event_id', v_audit_event_id)
    where tenant_id = v_sale.tenant_id
      and outcome_key = v_outcome_key;

    return jsonb_build_object(
      'status', 'processed_without_linkage',
      'sale_id', v_sale.id,
      'outcome_key', v_outcome_key,
      'audit_event_id', v_audit_event_id
    );
  end if;

  select *
    into v_state
  from norm.conversation_state cs
  where cs.tenant_id = v_sale.tenant_id
    and cs.conversation_id = v_conversation_id
  for update;

  v_next_stage := serve.resolve_next_stage_v1(
    coalesce(v_state.current_stage, 'new'),
    case when v_converted then 'won' when v_negative then 'lost' else coalesce(v_state.current_stage, 'new') end,
    v_converted,
    v_negative,
    false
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
    terminal_reason,
    updated_at,
    created_at
  )
  values (
    v_sale.tenant_id,
    v_conversation_id,
    v_next_stage,
    serve.conversation_stage_rank_v1(v_next_stage),
    coalesce(v_state.last_intent, 'other'),
    coalesce(v_state.last_objection, 'none'),
    coalesce(v_state.message_count, 0),
    greatest(coalesce(v_state.last_message_at, v_closed_at), v_closed_at),
    v_converted,
    case when v_converted then v_sale_value else coalesce(v_state.sale_value, 0) end,
    case when v_next_stage in ('won', 'lost') then v_outcome_source else v_state.terminal_reason end,
    now(),
    coalesce(v_state.created_at, now())
  )
  on conflict (tenant_id, conversation_id)
  do update
    set current_stage = excluded.current_stage,
        stage_rank = excluded.stage_rank,
        last_intent = norm.conversation_state.last_intent,
        last_objection = norm.conversation_state.last_objection,
        message_count = norm.conversation_state.message_count,
        last_message_at = greatest(coalesce(norm.conversation_state.last_message_at, excluded.last_message_at), excluded.last_message_at),
        converted = norm.conversation_state.converted or excluded.converted,
        sale_value = case
          when excluded.converted then greatest(coalesce(norm.conversation_state.sale_value, 0), coalesce(excluded.sale_value, 0))
          else norm.conversation_state.sale_value
        end,
        terminal_reason = case
          when excluded.current_stage in ('won', 'lost') then excluded.terminal_reason
          else norm.conversation_state.terminal_reason
        end,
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
    v_sale.tenant_id,
    null,
    v_conversation_id,
    0,
    0,
    false,
    false,
    now(),
    v_next_stage,
    coalesce(v_state.last_intent, 'other'),
    coalesce(v_state.last_objection, 'none'),
    v_closed_at,
    v_converted,
    case when v_converted then v_sale_value else 0 end,
    0,
    case when v_converted then 1 else 0 end
  )
  on conflict (tenant_id, conversation_id)
  do update
    set current_stage = excluded.current_stage,
        last_message_at = greatest(coalesce(public.conversation_features.last_message_at, excluded.last_message_at), excluded.last_message_at),
        converted = public.conversation_features.converted or excluded.converted,
        sale_value = case
          when excluded.converted then greatest(coalesce(public.conversation_features.sale_value, 0), coalesce(excluded.sale_value, 0))
          else public.conversation_features.sale_value
        end,
        purchase_signal_count = case
          when excluded.converted and not public.conversation_features.converted
            then public.conversation_features.purchase_signal_count + 1
          else public.conversation_features.purchase_signal_count
        end;

  update norm.processed_sale_outcomes
  set metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object(
    'status', 'applied',
    'conversation_id', v_conversation_id,
    'lead_id', v_lead_id,
    'current_stage', v_next_stage,
    'converted', v_converted,
    'sale_value', v_sale_value,
    'currency', coalesce(v_sale.currency, 'BRL'),
    'outcome_source', v_outcome_source,
    'closed_at', v_closed_at
  )
  where tenant_id = v_sale.tenant_id
    and outcome_key = v_outcome_key;

  v_audit_event_id := audit.log_admin_event(
    v_actor,
    'sale_outcome_applied',
    'public.sales',
    jsonb_build_object(
      'sale_id', v_sale.id,
      'outcome_key', v_outcome_key,
      'conversation_id', v_conversation_id,
      'lead_id', v_lead_id,
      'converted', v_converted,
      'sale_value', v_sale_value,
      'currency', coalesce(v_sale.currency, 'BRL'),
      'outcome_source', v_outcome_source
    )
  );

  return jsonb_build_object(
    'status', 'applied',
    'sale_id', v_sale.id,
    'outcome_key', v_outcome_key,
    'conversation_id', v_conversation_id,
    'current_stage', v_next_stage,
    'converted', v_converted,
    'sale_value', v_sale_value,
    'audit_event_id', v_audit_event_id
  );
end;
$$;

create or replace function public.apply_sale_outcome_v1(
  p_sale_id uuid,
  p_actor text default 'system'
)
returns jsonb
language sql
security definer
set search_path = serve, public
as $$
  select serve.apply_sale_outcome_v1(p_sale_id, p_actor);
$$;

create or replace function public.tg_apply_sale_outcome_v1()
returns trigger
language plpgsql
security definer
set search_path = public, serve
as $$
begin
  perform serve.apply_sale_outcome_v1(new.id, 'sales_trigger');
  return new;
end;
$$;

drop trigger if exists trg_apply_sale_outcome_v1 on public.sales;
create trigger trg_apply_sale_outcome_v1
after insert or update of status, value, revenue, sale_value, converted, conversation_id, lead_id, closed_at, outcome_source
on public.sales
for each row
execute function public.tg_apply_sale_outcome_v1();

create or replace function public.run_prompt3_smoke_v1(p_run_id text default null)
returns jsonb
language plpgsql
security definer
set search_path = public, norm, serve, audit
as $$
declare
  v_tenant_id uuid;
  v_run_id text := coalesce(nullif(btrim(p_run_id), ''), substr(md5(random()::text || clock_timestamp()::text), 1, 12));
  v_phone_hash_1 text := 'ph_prompt3_a_' || v_run_id;
  v_phone_hash_2 text := 'ph_prompt3_b_' || v_run_id;
  v_event_1 uuid;
  v_event_2 uuid;
  v_event_3 uuid;
  v_sale_1 uuid;
  v_sale_2 uuid;
  v_proc_1 jsonb;
  v_proc_2 jsonb;
  v_proc_3 jsonb;
  v_conv_1 text;
  v_conv_2 text;
  v_state_1 norm.conversation_state;
  v_state_2 norm.conversation_state;
  v_feat_1 record;
  v_feat_2 record;
  v_outcome_1 norm.processed_sale_outcomes;
  v_outcome_2 norm.processed_sale_outcomes;
  v_audit_apply int;
  v_audit_replay int;
begin
  select id into v_tenant_id
  from public.tenants
  order by created_at asc
  limit 1;

  if v_tenant_id is null then
    raise exception 'prompt3 smoke: no tenant found';
  end if;

  insert into public.conversation_events (tenant_id, phone_hash, message_text, role, event_type, metadata, occurred_at)
  values (v_tenant_id, v_phone_hash_1, 'quero comprar agora', 'user', 'purchase', jsonb_build_object('source', 'prompt3-smoke', 'run_id', v_run_id), now())
  returning id into v_event_1;

  v_proc_1 := public.process_conversation_event_v1(v_event_1);
  v_conv_1 := v_proc_1 ->> 'conversation_id';

  insert into public.sales (
    tenant_id,
    ad_id,
    tracking_id,
    revenue,
    value,
    status,
    confirmed_at,
    unique_external_id,
    conversation_id,
    lead_id,
    converted,
    sale_value,
    currency,
    product_name,
    outcome_source,
    closed_at,
    metadata,
    created_at
  )
  values (
    v_tenant_id,
    (select id from public.ads where tenant_id = v_tenant_id limit 1),
    v_conv_1,
    150.50,
    150.50,
    'confirmed',
    now(),
    'prompt3_smoke_sale_1_' || v_run_id,
    v_conv_1,
    'lead_' || v_run_id,
    true,
    150.50,
    'BRL',
    'produto smoke',
    'prompt3_smoke',
    now(),
    jsonb_build_object('conversation_id', v_conv_1),
    now()
  )
  returning id into v_sale_1;

  v_proc_2 := public.apply_sale_outcome_v1(v_sale_1, 'prompt3-smoke-replay');

  select * into v_state_1
  from norm.conversation_state
  where tenant_id = v_tenant_id
    and conversation_id = v_conv_1;

  select converted, sale_value, current_stage
    into v_feat_1
  from public.conversation_features
  where tenant_id = v_tenant_id
    and conversation_id = v_conv_1;

  select * into v_outcome_1
  from norm.processed_sale_outcomes
  where tenant_id = v_tenant_id
    and outcome_key = 'prompt3_smoke_sale_1_' || v_run_id;

  if v_state_1.current_stage <> 'won' then
    raise exception 'prompt3 smoke: state stage not won for valued conversion';
  end if;

  if not coalesce(v_state_1.converted, false) then
    raise exception 'prompt3 smoke: state converted not true for valued conversion';
  end if;

  if coalesce(v_state_1.sale_value, 0) <> 150.50 then
    raise exception 'prompt3 smoke: state sale_value mismatch for valued conversion';
  end if;

  if v_proc_2 ->> 'status' <> 'duplicate' then
    raise exception 'prompt3 smoke: replay apply should be duplicate';
  end if;

  if coalesce(v_outcome_1.replay_count, 0) < 1 then
    raise exception 'prompt3 smoke: replay_count not incremented';
  end if;

  insert into public.conversation_events (tenant_id, phone_hash, message_text, role, event_type, metadata, occurred_at)
  values (v_tenant_id, v_phone_hash_2, 'quero fechar sem valor agora', 'user', 'purchase', jsonb_build_object('source', 'prompt3-smoke', 'run_id', v_run_id), now())
  returning id into v_event_2;

  v_proc_3 := public.process_conversation_event_v1(v_event_2);
  v_conv_2 := v_proc_3 ->> 'conversation_id';

  insert into public.sales (
    tenant_id,
    ad_id,
    tracking_id,
    revenue,
    value,
    status,
    confirmed_at,
    unique_external_id,
    conversation_id,
    converted,
    sale_value,
    currency,
    service_name,
    outcome_source,
    closed_at,
    metadata,
    created_at
  )
  values (
    v_tenant_id,
    (select id from public.ads where tenant_id = v_tenant_id limit 1),
    v_conv_2,
    0,
    0,
    'confirmed',
    now(),
    'prompt3_smoke_sale_2_' || v_run_id,
    v_conv_2,
    true,
    null,
    'BRL',
    'servico smoke',
    'prompt3_smoke',
    now(),
    jsonb_build_object('conversation_id', v_conv_2),
    now()
  )
  returning id into v_sale_2;

  select * into v_state_2
  from norm.conversation_state
  where tenant_id = v_tenant_id
    and conversation_id = v_conv_2;

  select converted, sale_value, current_stage
    into v_feat_2
  from public.conversation_features
  where tenant_id = v_tenant_id
    and conversation_id = v_conv_2;

  if v_state_2.current_stage <> 'won' then
    raise exception 'prompt3 smoke: state stage not won for zero-value conversion';
  end if;

  if not coalesce(v_state_2.converted, false) then
    raise exception 'prompt3 smoke: state converted not true for zero-value conversion';
  end if;

  select count(*) into v_audit_apply
  from audit.admin_events ae
  where ae.action = 'sale_outcome_applied'
    and (ae.details ->> 'sale_id') in (v_sale_1::text, v_sale_2::text);

  select count(*) into v_audit_replay
  from audit.admin_events ae
  where ae.action = 'sale_outcome_replay_suppressed'
    and (ae.details ->> 'sale_id') = v_sale_1::text;

  return jsonb_build_object(
    'ok', true,
    'run_id', v_run_id,
    'tenant_id', v_tenant_id,
    'sale_with_value', jsonb_build_object(
      'sale_id', v_sale_1,
      'conversation_id', v_conv_1,
      'state_stage', v_state_1.current_stage,
      'state_converted', v_state_1.converted,
      'state_sale_value', v_state_1.sale_value,
      'feature_converted', v_feat_1.converted,
      'feature_sale_value', v_feat_1.sale_value
    ),
    'sale_without_value', jsonb_build_object(
      'sale_id', v_sale_2,
      'conversation_id', v_conv_2,
      'state_stage', v_state_2.current_stage,
      'state_converted', v_state_2.converted,
      'state_sale_value', v_state_2.sale_value,
      'feature_converted', v_feat_2.converted,
      'feature_sale_value', v_feat_2.sale_value
    ),
    'replay', jsonb_build_object(
      'apply_replay_status', v_proc_2 ->> 'status',
      'replay_count', v_outcome_1.replay_count
    ),
    'audit', jsonb_build_object(
      'applied_events', v_audit_apply,
      'replay_events', v_audit_replay
    )
  );
end;
$$;

alter table norm.processed_sale_outcomes enable row level security;
alter table norm.processed_sale_outcomes force row level security;

drop policy if exists norm_processed_sale_outcomes_tenant_access on norm.processed_sale_outcomes;
create policy norm_processed_sale_outcomes_tenant_access
on norm.processed_sale_outcomes
for select
to authenticated
using (public.is_tenant_member(tenant_id));

drop policy if exists norm_processed_sale_outcomes_service_role_all on norm.processed_sale_outcomes;
create policy norm_processed_sale_outcomes_service_role_all
on norm.processed_sale_outcomes
for all
to service_role
using (true)
with check (true);

grant select on norm.processed_sale_outcomes to authenticated;
grant select, insert, update, delete on norm.processed_sale_outcomes to service_role;
grant execute on function serve.apply_sale_outcome_v1(uuid, text) to service_role;
grant execute on function public.apply_sale_outcome_v1(uuid, text) to service_role;
grant execute on function public.run_prompt3_smoke_v1(text) to service_role;

commit;
