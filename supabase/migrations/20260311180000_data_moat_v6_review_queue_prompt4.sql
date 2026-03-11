begin;

create table if not exists serve.review_queue (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  conversation_id text,
  source_type text not null,
  source_id text,
  reason_code text not null,
  priority int not null default 50,
  status text not null default 'open',
  payload jsonb not null default '{}'::jsonb,
  dedupe_key text not null,
  hit_count int not null default 1,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by text,
  resolution_note text,
  constraint review_queue_status_check check (status in ('open', 'resolved')),
  constraint review_queue_priority_check check (priority between 1 and 100),
  constraint review_queue_reason_check check (
    reason_code in (
      'low_confidence_classification',
      'fallback_not_configured',
      'outcome_without_linkage',
      'closing_without_outcome',
      'state_feature_inconsistency'
    )
  )
);

create unique index if not exists uq_serve_review_queue_open_dedupe
  on serve.review_queue (tenant_id, dedupe_key)
  where status = 'open';

create index if not exists idx_serve_review_queue_open_priority_created
  on serve.review_queue (status, priority asc, created_at asc);

create or replace function serve.compute_review_dedupe_key_v1(
  p_tenant_id uuid,
  p_conversation_id text,
  p_source_type text,
  p_source_id text,
  p_reason_code text
)
returns text
language sql
immutable
as $$
  select encode(
    extensions.digest(
      coalesce(p_tenant_id::text, '') || '|' ||
      coalesce(lower(p_reason_code), '') || '|' ||
      coalesce(lower(p_source_type), '') || '|' ||
      coalesce(p_source_id, '') || '|' ||
      coalesce(p_conversation_id, ''),
      'sha256'
    ),
    'hex'
  );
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
  v_priority int := least(greatest(coalesce(p_priority, 50), 1), 100);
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

create or replace function serve.resolve_review_item_v1(
  p_review_id uuid,
  p_actor text,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = serve, audit, public
as $$
declare
  v_actor text := coalesce(nullif(btrim(p_actor), ''), 'system');
  v_row serve.review_queue;
  v_event_id text;
begin
  update serve.review_queue
  set
    status = 'resolved',
    resolved_at = now(),
    resolved_by = v_actor,
    resolution_note = nullif(btrim(p_note), ''),
    updated_at = now()
  where id = p_review_id
    and status = 'open'
  returning * into v_row;

  if not found then
    return jsonb_build_object('status', 'not_open_or_not_found', 'review_id', p_review_id);
  end if;

  v_event_id := audit.log_admin_event(
    v_actor,
    'review_item_resolved',
    'serve.review_queue',
    jsonb_build_object(
      'review_id', v_row.id,
      'tenant_id', v_row.tenant_id,
      'reason_code', v_row.reason_code,
      'source_type', v_row.source_type,
      'source_id', v_row.source_id
    )
  );

  return jsonb_build_object(
    'status', 'resolved',
    'review_id', v_row.id,
    'audit_event_id', v_event_id
  );
end;
$$;

create or replace view serve.review_queue_open_v1
as
select
  rq.id,
  rq.tenant_id,
  rq.conversation_id,
  rq.source_type,
  rq.source_id,
  rq.reason_code,
  rq.priority,
  rq.hit_count,
  rq.payload,
  rq.created_at,
  rq.last_seen_at
from serve.review_queue rq
where rq.status = 'open'
order by rq.priority asc, rq.created_at asc;

create or replace function serve.tg_review_queue_updated_at_v1()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_review_queue_updated_at_v1 on serve.review_queue;
create trigger trg_review_queue_updated_at_v1
before update on serve.review_queue
for each row
execute function serve.tg_review_queue_updated_at_v1();

create or replace function serve.tg_enqueue_conversation_review_v1()
returns trigger
language plpgsql
security definer
set search_path = serve, norm, public
as $$
declare
  v_conversation_id text;
  v_meta jsonb := coalesce(new.metadata, '{}'::jsonb);
begin
  select serve.resolve_conversation_id_v1(ce)
    into v_conversation_id
  from public.conversation_events ce
  where ce.id = new.conversation_event_id;

  if coalesce(v_meta ->> 'low_confidence', 'false') = 'true' then
    perform serve.enqueue_review_item_v1(
      new.tenant_id,
      v_conversation_id,
      'conversation_event',
      new.conversation_event_id::text,
      'low_confidence_classification',
      20,
      jsonb_build_object('metadata', v_meta)
    );
  end if;

  if coalesce(v_meta ->> 'fallback_eligible', 'false') = 'true'
     and coalesce(v_meta ->> 'fallback_reason', '') = 'not_configured' then
    perform serve.enqueue_review_item_v1(
      new.tenant_id,
      v_conversation_id,
      'conversation_event',
      new.conversation_event_id::text,
      'fallback_not_configured',
      30,
      jsonb_build_object('metadata', v_meta)
    );
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enqueue_conversation_review_v1 on norm.processed_conversation_events;
create trigger trg_enqueue_conversation_review_v1
after insert or update of metadata on norm.processed_conversation_events
for each row
execute function serve.tg_enqueue_conversation_review_v1();

create or replace function serve.tg_enqueue_sale_review_v1()
returns trigger
language plpgsql
security definer
set search_path = serve, norm, public
as $$
declare
  v_status text := coalesce(new.metadata ->> 'status', '');
begin
  if v_status = 'no_linkage' then
    perform serve.enqueue_review_item_v1(
      new.tenant_id,
      new.conversation_id,
      'sale_outcome',
      new.sale_id::text,
      'outcome_without_linkage',
      10,
      jsonb_build_object('metadata', new.metadata, 'sale_id', new.sale_id)
    );
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enqueue_sale_review_v1 on norm.processed_sale_outcomes;
create trigger trg_enqueue_sale_review_v1
after insert or update of metadata on norm.processed_sale_outcomes
for each row
execute function serve.tg_enqueue_sale_review_v1();

create or replace function serve.tg_enqueue_state_review_v1()
returns trigger
language plpgsql
security definer
set search_path = serve, norm, public
as $$
declare
  v_feat public.conversation_features;
  v_has_outcome boolean := false;
begin
  select * into v_feat
  from public.conversation_features cf
  where cf.tenant_id = new.tenant_id
    and cf.conversation_id = new.conversation_id;

  if found then
    if coalesce(v_feat.converted, false) <> coalesce(new.converted, false)
       or coalesce(v_feat.current_stage, 'new') <> coalesce(new.current_stage, 'new') then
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
          'feature_converted', v_feat.converted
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

drop trigger if exists trg_enqueue_state_review_v1 on norm.conversation_state;
create trigger trg_enqueue_state_review_v1
after insert or update of current_stage, converted, sale_value on norm.conversation_state
for each row
execute function serve.tg_enqueue_state_review_v1();

create or replace function public.enqueue_review_item_v1(
  p_tenant_id uuid,
  p_conversation_id text,
  p_source_type text,
  p_source_id text,
  p_reason_code text,
  p_priority int default 50,
  p_payload jsonb default '{}'::jsonb
)
returns serve.review_queue
language sql
security definer
set search_path = serve, public
as $$
  select serve.enqueue_review_item_v1(
    p_tenant_id,
    p_conversation_id,
    p_source_type,
    p_source_id,
    p_reason_code,
    p_priority,
    p_payload
  );
$$;

create or replace function public.resolve_review_item_v1(
  p_review_id uuid,
  p_actor text,
  p_note text default null
)
returns jsonb
language sql
security definer
set search_path = serve, public
as $$
  select serve.resolve_review_item_v1(p_review_id, p_actor, p_note);
$$;

create or replace function public.run_prompt4_smoke_v1(p_run_id text default null)
returns jsonb
language plpgsql
security definer
set search_path = public, serve, norm, audit
as $$
declare
  v_tenant_id uuid;
  v_ad_id uuid;
  v_run_id text := coalesce(nullif(btrim(p_run_id), ''), substr(md5(random()::text || clock_timestamp()::text), 1, 12));
  v_phone_hash text := 'ph_prompt4_' || v_run_id;
  v_event_id uuid;
  v_process_result jsonb;
  v_conv_id text;
  v_sale_id uuid;
  v_open_count int;
  v_low_conf_count int;
  v_fallback_count int;
  v_no_linkage_count int;
  v_review_id uuid;
  v_resolve_result jsonb;
  v_resolved int;
  v_audit_resolved int;
begin
  select id into v_tenant_id from public.tenants order by created_at asc limit 1;
  if v_tenant_id is null then
    raise exception 'prompt4 smoke: no tenant found';
  end if;

  select id into v_ad_id from public.ads where tenant_id = v_tenant_id limit 1;
  if v_ad_id is null then
    raise exception 'prompt4 smoke: no ad found for tenant %', v_tenant_id;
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
    'oi',
    'user',
    'contact',
    jsonb_build_object('source', 'prompt4-smoke', 'run_id', v_run_id),
    now()
  )
  returning id into v_event_id;

  v_process_result := public.process_conversation_event_v1(v_event_id);
  v_conv_id := v_process_result ->> 'conversation_id';

  insert into public.sales (
    tenant_id,
    ad_id,
    tracking_id,
    revenue,
    value,
    status,
    confirmed_at,
    unique_external_id,
    converted,
    sale_value,
    outcome_source,
    metadata,
    created_at
  )
  values (
    v_tenant_id,
    v_ad_id,
    null,
    80,
    80,
    'confirmed',
    now(),
    'prompt4_nolink_' || v_run_id,
    true,
    80,
    'prompt4_smoke',
    jsonb_build_object('run_id', v_run_id),
    now()
  )
  returning id into v_sale_id;

  select count(*) into v_low_conf_count
  from serve.review_queue rq
  where rq.tenant_id = v_tenant_id
    and rq.reason_code = 'low_confidence_classification'
    and rq.status = 'open'
    and rq.source_id = v_event_id::text;

  select count(*) into v_fallback_count
  from serve.review_queue rq
  where rq.tenant_id = v_tenant_id
    and rq.reason_code = 'fallback_not_configured'
    and rq.status = 'open'
    and rq.source_id = v_event_id::text;

  select count(*) into v_no_linkage_count
  from serve.review_queue rq
  where rq.tenant_id = v_tenant_id
    and rq.reason_code = 'outcome_without_linkage'
    and rq.status = 'open'
    and rq.source_id = v_sale_id::text;

  if v_low_conf_count = 0 then
    raise exception 'prompt4 smoke: low_confidence review item not created';
  end if;

  if v_fallback_count = 0 then
    raise exception 'prompt4 smoke: fallback_not_configured review item not created';
  end if;

  if v_no_linkage_count = 0 then
    raise exception 'prompt4 smoke: outcome_without_linkage review item not created';
  end if;

  select rq.id into v_review_id
  from serve.review_queue_open_v1 rq
  where rq.tenant_id = v_tenant_id
  order by rq.priority asc, rq.created_at asc
  limit 1;

  if v_review_id is null then
    raise exception 'prompt4 smoke: no open review item found';
  end if;

  v_resolve_result := public.resolve_review_item_v1(v_review_id, 'prompt4-smoke', 'validated');

  select count(*) into v_resolved
  from serve.review_queue rq
  where rq.id = v_review_id
    and rq.status = 'resolved'
    and rq.resolved_by = 'prompt4-smoke';

  if v_resolved = 0 then
    raise exception 'prompt4 smoke: resolve did not persist';
  end if;

  select count(*) into v_audit_resolved
  from audit.admin_events ae
  where ae.action = 'review_item_resolved'
    and ae.target_table = 'serve.review_queue'
    and ae.details ->> 'review_id' = v_review_id::text;

  if v_audit_resolved = 0 then
    raise exception 'prompt4 smoke: audit event for resolution missing';
  end if;

  select count(*) into v_open_count
  from serve.review_queue_open_v1 rq
  where rq.tenant_id = v_tenant_id;

  return jsonb_build_object(
    'ok', true,
    'run_id', v_run_id,
    'tenant_id', v_tenant_id,
    'conversation_event_id', v_event_id,
    'conversation_id', v_conv_id,
    'sale_id', v_sale_id,
    'open_items_count', v_open_count,
    'created', jsonb_build_object(
      'low_confidence_classification', v_low_conf_count,
      'fallback_not_configured', v_fallback_count,
      'outcome_without_linkage', v_no_linkage_count
    ),
    'resolved_review_id', v_review_id,
    'resolve_result', v_resolve_result,
    'audit_resolved_count', v_audit_resolved
  );
end;
$$;

alter table serve.review_queue enable row level security;
alter table serve.review_queue force row level security;

drop policy if exists serve_review_queue_tenant_access on serve.review_queue;
create policy serve_review_queue_tenant_access
on serve.review_queue
for select
to authenticated
using (public.is_tenant_member(tenant_id));

drop policy if exists serve_review_queue_service_role_all on serve.review_queue;
create policy serve_review_queue_service_role_all
on serve.review_queue
for all
to service_role
using (true)
with check (true);

grant select on serve.review_queue, serve.review_queue_open_v1 to authenticated;
grant select, insert, update, delete on serve.review_queue to service_role;
grant execute on function serve.enqueue_review_item_v1(uuid, text, text, text, text, int, jsonb) to service_role;
grant execute on function serve.resolve_review_item_v1(uuid, text, text) to service_role;
grant execute on function public.enqueue_review_item_v1(uuid, text, text, text, text, int, jsonb) to service_role;
grant execute on function public.resolve_review_item_v1(uuid, text, text) to service_role;
grant execute on function public.run_prompt4_smoke_v1(text) to service_role;

commit;
