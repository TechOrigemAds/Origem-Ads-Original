begin;

create table if not exists raw.event_dedupe_registry (
  event_id text primary key,
  source_table text not null,
  first_seen_at timestamptz not null default now()
);

create table if not exists raw.action_dedupe_registry (
  decision_id text primary key,
  event_id text not null,
  source_table text not null,
  first_seen_at timestamptz not null default now()
);

create table if not exists raw.event_stream (
  event_id text not null,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  tracking_id text,
  event_type text not null,
  source text not null,
  source_event_id text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  ingested_at timestamptz not null default now(),
  primary key (created_at, event_id)
) partition by range (created_at);

create table if not exists raw.action_events (
  action_id uuid not null default gen_random_uuid(),
  event_id text not null,
  decision_id text not null,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  entity_type text not null,
  entity_id text not null,
  action_type text not null,
  payload jsonb not null default '{}'::jsonb,
  source text not null default 'decision_engine',
  source_event_id text,
  created_at timestamptz not null default now(),
  ingested_at timestamptz not null default now(),
  primary key (created_at, action_id)
) partition by range (created_at);

create index if not exists idx_raw_event_stream_event_id on raw.event_stream (event_id);
create index if not exists idx_raw_event_stream_tenant_created_at on raw.event_stream (tenant_id, created_at desc);
create index if not exists idx_raw_event_stream_brin_created_at on raw.event_stream using brin (created_at);
create index if not exists idx_raw_action_events_event_id on raw.action_events (event_id);
create index if not exists idx_raw_action_events_decision_id on raw.action_events (decision_id);
create index if not exists idx_raw_action_events_tenant_created_at on raw.action_events (tenant_id, created_at desc);
create index if not exists idx_raw_action_events_brin_created_at on raw.action_events using brin (created_at);

create table if not exists raw.click_events (
  event_id text primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  tracking_id text,
  campaign_id text,
  ad_id text,
  channel text,
  source text not null default 'click_ingest',
  source_event_id text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists raw.conversation_events (
  event_id text primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  tracking_id text,
  conversation_id text,
  customer_id text,
  source text not null default 'conversation_ingest',
  source_event_id text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists raw.orders (
  event_id text primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  tracking_id text,
  order_id text,
  customer_id text,
  campaign_id text,
  order_value numeric(14,2),
  source text not null default 'order_ingest',
  source_event_id text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists raw.page_views (
  event_id text primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  tracking_id text,
  session_id text,
  page_url text,
  source text not null default 'page_view_ingest',
  source_event_id text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists raw.refund_events (
  event_id text primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  tracking_id text,
  order_id text,
  refund_id text,
  refund_value numeric(14,2),
  source text not null default 'refund_ingest',
  source_event_id text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_raw_click_events_brin_created_at on raw.click_events using brin (created_at);
create index if not exists idx_raw_conversation_events_brin_created_at on raw.conversation_events using brin (created_at);
create index if not exists idx_raw_orders_brin_created_at on raw.orders using brin (created_at);
create index if not exists idx_raw_page_views_brin_created_at on raw.page_views using brin (created_at);
create index if not exists idx_raw_refund_events_brin_created_at on raw.refund_events using brin (created_at);

create or replace function raw.tg_append_only_guard()
returns trigger
language plpgsql
as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    raise exception 'append-only guard: % on %.% is not allowed', tg_op, tg_table_schema, tg_table_name;
  end if;
  return coalesce(new, old);
end;
$$;

create or replace function raw.tg_set_event_stream_defaults()
returns trigger
language plpgsql
as $$
begin
  new.created_at := coalesce(new.created_at, now());
  new.source := coalesce(nullif(btrim(new.source), ''), 'unknown');
  new.payload := coalesce(new.payload, '{}'::jsonb);
  if new.event_id is null or btrim(new.event_id) = '' then
    new.event_id := raw.compute_event_id(new.tenant_id, new.source, new.source_event_id, new.event_type, new.created_at, new.payload);
  end if;
  return new;
end;
$$;

create or replace function raw.tg_set_action_defaults()
returns trigger
language plpgsql
as $$
begin
  new.created_at := coalesce(new.created_at, now());
  new.source := coalesce(nullif(btrim(new.source), ''), 'decision_engine');
  new.payload := coalesce(new.payload, '{}'::jsonb);
  if new.event_id is null or btrim(new.event_id) = '' then
    new.event_id := raw.compute_event_id(new.tenant_id, new.source, coalesce(new.source_event_id, new.decision_id), 'action_event', new.created_at, new.payload);
  end if;
  return new;
end;
$$;

create or replace function raw.tg_set_generic_event_defaults()
returns trigger
language plpgsql
as $$
declare
  v_event_type text := coalesce(nullif(tg_argv[0], ''), tg_table_name);
begin
  new.created_at := coalesce(new.created_at, now());
  new.payload := coalesce(new.payload, '{}'::jsonb);
  new.source := coalesce(nullif(btrim(new.source), ''), tg_table_name);
  if new.event_id is null or btrim(new.event_id) = '' then
    new.event_id := raw.compute_event_id(new.tenant_id, new.source, new.source_event_id, v_event_type, new.created_at, new.payload);
  end if;
  return new;
end;
$$;

create or replace function raw.tg_register_event_id()
returns trigger
language plpgsql
as $$
begin
  insert into raw.event_dedupe_registry (event_id, source_table)
  values (new.event_id, format('%I.%I', tg_table_schema, tg_table_name))
  on conflict (event_id) do nothing;
  if not found then
    return null;
  end if;
  return new;
end;
$$;

create or replace function raw.tg_register_action_dedupe()
returns trigger
language plpgsql
as $$
begin
  insert into raw.action_dedupe_registry (decision_id, event_id, source_table)
  values (new.decision_id, new.event_id, format('%I.%I', tg_table_schema, tg_table_name))
  on conflict (decision_id) do nothing;
  if not found then
    return null;
  end if;
  return new;
end;
$$;

create or replace function raw.tg_emit_action_to_event_stream()
returns trigger
language plpgsql
as $$
begin
  insert into raw.event_stream (
    event_id,
    tenant_id,
    tracking_id,
    event_type,
    source,
    source_event_id,
    payload,
    created_at,
    ingested_at
  )
  values (
    raw.compute_event_id(new.tenant_id, 'raw.action_events', new.action_id::text, 'action_event', new.created_at, new.payload),
    new.tenant_id,
    coalesce(new.payload ->> 'tracking_id', new.entity_id),
    'action_event',
    'raw.action_events',
    new.action_id::text,
    new.payload,
    new.created_at,
    now()
  )
  on conflict do nothing;
  return new;
end;
$$;

create trigger trg_raw_event_stream_defaults before insert on raw.event_stream for each row execute function raw.tg_set_event_stream_defaults();
create trigger trg_raw_event_stream_dedupe before insert on raw.event_stream for each row execute function raw.tg_register_event_id();
create trigger trg_raw_event_stream_append_only before update or delete on raw.event_stream for each row execute function raw.tg_append_only_guard();
create trigger trg_raw_action_defaults before insert on raw.action_events for each row execute function raw.tg_set_action_defaults();
create trigger trg_raw_action_dedupe before insert on raw.action_events for each row execute function raw.tg_register_event_id();
create trigger trg_raw_action_decision_dedupe before insert on raw.action_events for each row execute function raw.tg_register_action_dedupe();
create trigger trg_raw_action_append_only before update or delete on raw.action_events for each row execute function raw.tg_append_only_guard();
create trigger trg_raw_action_to_stream after insert on raw.action_events for each row execute function raw.tg_emit_action_to_event_stream();

create trigger trg_raw_click_defaults before insert on raw.click_events for each row execute function raw.tg_set_generic_event_defaults('click');
create trigger trg_raw_click_dedupe before insert on raw.click_events for each row execute function raw.tg_register_event_id();
create trigger trg_raw_click_append_only before update or delete on raw.click_events for each row execute function raw.tg_append_only_guard();
create trigger trg_raw_conv_defaults before insert on raw.conversation_events for each row execute function raw.tg_set_generic_event_defaults('conversation');
create trigger trg_raw_conv_dedupe before insert on raw.conversation_events for each row execute function raw.tg_register_event_id();
create trigger trg_raw_conv_append_only before update or delete on raw.conversation_events for each row execute function raw.tg_append_only_guard();
create trigger trg_raw_orders_defaults before insert on raw.orders for each row execute function raw.tg_set_generic_event_defaults('order');
create trigger trg_raw_orders_dedupe before insert on raw.orders for each row execute function raw.tg_register_event_id();
create trigger trg_raw_orders_append_only before update or delete on raw.orders for each row execute function raw.tg_append_only_guard();
create trigger trg_raw_views_defaults before insert on raw.page_views for each row execute function raw.tg_set_generic_event_defaults('page_view');
create trigger trg_raw_views_dedupe before insert on raw.page_views for each row execute function raw.tg_register_event_id();
create trigger trg_raw_views_append_only before update or delete on raw.page_views for each row execute function raw.tg_append_only_guard();
create trigger trg_raw_refund_defaults before insert on raw.refund_events for each row execute function raw.tg_set_generic_event_defaults('refund');
create trigger trg_raw_refund_dedupe before insert on raw.refund_events for each row execute function raw.tg_register_event_id();
create trigger trg_raw_refund_append_only before update or delete on raw.refund_events for each row execute function raw.tg_append_only_guard();

create or replace function raw.ensure_partition_for_day(p_table_name text, p_day date)
returns void
language plpgsql
as $$
declare
  v_partition_name text := format('%s_p%s', p_table_name, to_char(p_day, 'YYYYMMDD'));
begin
  if to_regclass(format('%I.%I', 'raw', v_partition_name)) is null then
    execute format(
      'create table raw.%I partition of raw.%I for values from (%L) to (%L)',
      v_partition_name,
      p_table_name,
      p_day::text,
      (p_day + 1)::text
    );
    execute format('create index if not exists %I on raw.%I using brin (created_at)',
      format('idx_%s_brin_created_at', v_partition_name), v_partition_name);
  end if;
end;
$$;

create or replace function raw.ensure_daily_partitions(p_days_back int default 2, p_days_ahead int default 14)
returns void
language plpgsql
as $$
declare
  v_day date;
begin
  for v_day in
    select generate_series(current_date - greatest(p_days_back, 0), current_date + greatest(p_days_ahead, 0), interval '1 day')::date
  loop
    perform raw.ensure_partition_for_day('event_stream', v_day);
    perform raw.ensure_partition_for_day('action_events', v_day);
  end loop;
end;
$$;

select raw.ensure_daily_partitions(2, 14);

commit;
