begin;

alter table public.tracking_sessions
  add column if not exists journey_id uuid;

alter table public.conversation_events
  add column if not exists journey_id uuid;

alter table norm.conversation_state
  add column if not exists journey_id uuid;

alter table public.conversation_features
  add column if not exists journey_id uuid;

alter table public.sales
  add column if not exists journey_id uuid;

alter table norm.processed_sale_outcomes
  add column if not exists journey_id uuid;

create index if not exists idx_tracking_sessions_tenant_journey
  on public.tracking_sessions (tenant_id, journey_id)
  where journey_id is not null;

create index if not exists idx_conversation_events_tenant_journey
  on public.conversation_events (tenant_id, journey_id)
  where journey_id is not null;

create index if not exists idx_norm_conversation_state_tenant_journey
  on norm.conversation_state (tenant_id, journey_id)
  where journey_id is not null;

create index if not exists idx_conversation_features_tenant_journey
  on public.conversation_features (tenant_id, journey_id)
  where journey_id is not null;

create index if not exists idx_sales_tenant_journey
  on public.sales (tenant_id, journey_id)
  where journey_id is not null;

create index if not exists idx_processed_sale_outcomes_tenant_journey
  on norm.processed_sale_outcomes (tenant_id, journey_id)
  where journey_id is not null;

create or replace function serve.resolve_conversation_id_v1(p_event public.conversation_events)
returns text
language sql
immutable
as $$
  select coalesce(
    nullif((to_jsonb(p_event) ->> 'conversation_id'), ''),
    nullif((to_jsonb(p_event) -> 'metadata' ->> 'conversation_id'), ''),
    nullif((to_jsonb(p_event) ->> 'conversation_key'), ''),
    nullif((to_jsonb(p_event) ->> 'tracking_id'), ''),
    nullif((to_jsonb(p_event) -> 'metadata' ->> 'tracking_id'), ''),
    nullif(p_event.phone_hash, ''),
    p_event.id::text
  );
$$;

create or replace function serve.resolve_journey_id_v1(
  p_tenant_id uuid,
  p_tracking_id text default null,
  p_conversation_id text default null,
  p_phone_hash text default null,
  p_lead_id text default null,
  p_ref_timestamp timestamptz default now()
)
returns uuid
language plpgsql
security definer
set search_path = serve, norm, public
as $$
declare
  v_tracking_id text := nullif(btrim(p_tracking_id), '');
  v_conversation_id text := nullif(btrim(p_conversation_id), '');
  v_phone_hash text := nullif(btrim(p_phone_hash), '');
  v_lead_id text := nullif(btrim(p_lead_id), '');
  v_ref_ts timestamptz := coalesce(p_ref_timestamp, now());
  v_journey_id uuid;
begin
  if p_tenant_id is null then
    return null;
  end if;

  -- 1) strong linkage by tracking_id
  if v_tracking_id is not null then
    select ts.journey_id
      into v_journey_id
    from public.tracking_sessions ts
    where ts.tenant_id = p_tenant_id
      and ts.tracking_id = v_tracking_id
      and ts.journey_id is not null
    order by ts.created_at desc
    limit 1;

    if v_journey_id is null then
      select s.journey_id
        into v_journey_id
      from public.sales s
      where s.tenant_id = p_tenant_id
        and s.tracking_id = v_tracking_id
        and s.journey_id is not null
      order by s.created_at desc
      limit 1;
    end if;

    if v_journey_id is null then
      select ce.journey_id
        into v_journey_id
      from public.conversation_events ce
      where ce.tenant_id = p_tenant_id
        and ce.journey_id is not null
        and coalesce(
          nullif(to_jsonb(ce) ->> 'tracking_id', ''),
          nullif(to_jsonb(ce) -> 'metadata' ->> 'tracking_id', ''),
          nullif(to_jsonb(ce) ->> 'conversation_key', '')
        ) = v_tracking_id
      order by coalesce(ce."timestamp", ce.updated_at, now()) desc
      limit 1;
    end if;

    if v_journey_id is not null then
      return v_journey_id;
    end if;
  end if;

  -- 2) conversation_id
  if v_conversation_id is not null then
    select cs.journey_id
      into v_journey_id
    from norm.conversation_state cs
    where cs.tenant_id = p_tenant_id
      and cs.conversation_id = v_conversation_id
      and cs.journey_id is not null
    limit 1;

    if v_journey_id is null then
      select cf.journey_id
        into v_journey_id
      from public.conversation_features cf
      where cf.tenant_id = p_tenant_id
        and cf.conversation_id = v_conversation_id
        and cf.journey_id is not null
      limit 1;
    end if;

    if v_journey_id is null then
      select ce.journey_id
        into v_journey_id
      from public.conversation_events ce
      where ce.tenant_id = p_tenant_id
        and ce.journey_id is not null
        and coalesce(
          nullif(to_jsonb(ce) ->> 'conversation_id', ''),
          nullif(to_jsonb(ce) -> 'metadata' ->> 'conversation_id', ''),
          nullif(to_jsonb(ce) ->> 'conversation_key', '')
        ) = v_conversation_id
      order by coalesce(ce."timestamp", ce.updated_at, now()) desc
      limit 1;
    end if;

    if v_journey_id is not null then
      return v_journey_id;
    end if;
  end if;

  -- 3) phone_hash within time window
  if v_phone_hash is not null then
    select ce.journey_id
      into v_journey_id
    from public.conversation_events ce
    where ce.tenant_id = p_tenant_id
      and ce.phone_hash = v_phone_hash
      and ce.journey_id is not null
      and coalesce(ce."timestamp", ce.updated_at, now()) >= (v_ref_ts - interval '30 days')
    order by coalesce(ce."timestamp", ce.updated_at, now()) desc
    limit 1;

    if v_journey_id is null then
      select cf.journey_id
        into v_journey_id
      from public.conversation_features cf
      where cf.tenant_id = p_tenant_id
        and cf.phone_hash = v_phone_hash
        and cf.journey_id is not null
        and coalesce(cf.last_message_at, cf.created_at, now()) >= (v_ref_ts - interval '30 days')
      order by coalesce(cf.last_message_at, cf.created_at, now()) desc
      limit 1;
    end if;

    if v_journey_id is not null then
      return v_journey_id;
    end if;
  end if;

  -- 4) lead_id
  if v_lead_id is not null then
    select s.journey_id
      into v_journey_id
    from public.sales s
    where s.tenant_id = p_tenant_id
      and s.lead_id = v_lead_id
      and s.journey_id is not null
    order by s.created_at desc
    limit 1;

    if v_journey_id is not null then
      return v_journey_id;
    end if;
  end if;

  -- 5) create new when no reliable linkage exists
  return gen_random_uuid();
end;
$$;

create or replace function serve.resolve_conversation_from_journey_v1(
  p_tenant_id uuid,
  p_journey_id uuid,
  p_tracking_id text default null,
  p_phone_hash text default null,
  p_ref_timestamp timestamptz default now()
)
returns text
language plpgsql
security definer
set search_path = serve, norm, public
as $$
declare
  v_tracking_id text := nullif(btrim(p_tracking_id), '');
  v_phone_hash text := nullif(btrim(p_phone_hash), '');
  v_ref_ts timestamptz := coalesce(p_ref_timestamp, now());
  v_conversation_id text;
begin
  if p_tenant_id is null or p_journey_id is null then
    return null;
  end if;

  select cs.conversation_id
    into v_conversation_id
  from norm.conversation_state cs
  where cs.tenant_id = p_tenant_id
    and cs.journey_id = p_journey_id
    and nullif(btrim(cs.conversation_id), '') is not null
  order by coalesce(cs.updated_at, cs.created_at, now()) desc
  limit 1;

  if v_conversation_id is not null then
    return v_conversation_id;
  end if;

  select cf.conversation_id
    into v_conversation_id
  from public.conversation_features cf
  where cf.tenant_id = p_tenant_id
    and cf.journey_id = p_journey_id
    and nullif(btrim(cf.conversation_id), '') is not null
  order by coalesce(cf.last_message_at, cf.created_at, now()) desc
  limit 1;

  if v_conversation_id is not null then
    return v_conversation_id;
  end if;

  select coalesce(
      nullif(to_jsonb(ce) ->> 'conversation_id', ''),
      nullif(to_jsonb(ce) -> 'metadata' ->> 'conversation_id', ''),
      nullif(to_jsonb(ce) ->> 'conversation_key', '')
    )
    into v_conversation_id
  from public.conversation_events ce
  where ce.tenant_id = p_tenant_id
    and ce.journey_id = p_journey_id
    and coalesce(
      nullif(to_jsonb(ce) ->> 'conversation_id', ''),
      nullif(to_jsonb(ce) -> 'metadata' ->> 'conversation_id', ''),
      nullif(to_jsonb(ce) ->> 'conversation_key', '')
    ) is not null
  order by coalesce(ce."timestamp", ce.updated_at, now()) desc
  limit 1;

  if v_conversation_id is not null then
    return v_conversation_id;
  end if;

  if v_tracking_id is not null then
    select cs.conversation_id
      into v_conversation_id
    from norm.conversation_state cs
    where cs.tenant_id = p_tenant_id
      and cs.conversation_id = v_tracking_id
    limit 1;

    if v_conversation_id is not null then
      return v_conversation_id;
    end if;
  end if;

  if v_phone_hash is not null then
    select cs.conversation_id
      into v_conversation_id
    from norm.conversation_state cs
    where cs.tenant_id = p_tenant_id
      and cs.conversation_id in (
        select distinct coalesce(
          nullif(to_jsonb(ce) ->> 'conversation_id', ''),
          nullif(to_jsonb(ce) -> 'metadata' ->> 'conversation_id', ''),
          nullif(to_jsonb(ce) ->> 'conversation_key', ''),
          nullif(ce.phone_hash, ''),
          ce.id::text
        )
        from public.conversation_events ce
        where ce.tenant_id = p_tenant_id
          and ce.phone_hash = v_phone_hash
          and coalesce(ce."timestamp", ce.updated_at, now()) >= (v_ref_ts - interval '30 days')
      )
    order by coalesce(cs.updated_at, cs.created_at, now()) desc
    limit 1;
  end if;

  return v_conversation_id;
end;
$$;

create or replace function serve.propagate_journey_id_v1(
  p_tenant_id uuid,
  p_journey_id uuid,
  p_tracking_id text default null,
  p_conversation_id text default null,
  p_phone_hash text default null,
  p_lead_id text default null,
  p_sale_id uuid default null,
  p_conversation_event_id uuid default null,
  p_outcome_key text default null
)
returns void
language plpgsql
security definer
set search_path = serve, norm, public
as $$
declare
  v_tracking_id text := nullif(btrim(p_tracking_id), '');
  v_conversation_id text := nullif(btrim(p_conversation_id), '');
  v_phone_hash text := nullif(btrim(p_phone_hash), '');
  v_lead_id text := nullif(btrim(p_lead_id), '');
  v_outcome_key text := nullif(btrim(p_outcome_key), '');
begin
  if p_tenant_id is null or p_journey_id is null then
    return;
  end if;

  if p_conversation_event_id is not null then
    update public.conversation_events
    set journey_id = p_journey_id
    where id = p_conversation_event_id
      and tenant_id = p_tenant_id
      and journey_id is null;
  end if;

  if p_sale_id is not null then
    update public.sales
    set journey_id = p_journey_id
    where id = p_sale_id
      and tenant_id = p_tenant_id
      and journey_id is null;
  end if;

  if v_tracking_id is not null then
    update public.tracking_sessions
    set journey_id = p_journey_id
    where tenant_id = p_tenant_id
      and tracking_id = v_tracking_id
      and journey_id is null;

    update public.sales
    set journey_id = p_journey_id
    where tenant_id = p_tenant_id
      and tracking_id = v_tracking_id
      and journey_id is null;
  end if;

  if v_conversation_id is not null then
    update norm.conversation_state
    set journey_id = p_journey_id
    where tenant_id = p_tenant_id
      and conversation_id = v_conversation_id
      and journey_id is null;

    update public.conversation_features
    set journey_id = p_journey_id
    where tenant_id = p_tenant_id
      and conversation_id = v_conversation_id
      and journey_id is null;

    update public.sales
    set journey_id = p_journey_id
    where tenant_id = p_tenant_id
      and conversation_id = v_conversation_id
      and journey_id is null;

    update norm.processed_sale_outcomes
    set journey_id = p_journey_id
    where tenant_id = p_tenant_id
      and conversation_id = v_conversation_id
      and journey_id is null;
  end if;

  if v_phone_hash is not null then
    update public.conversation_events
    set journey_id = p_journey_id
    where tenant_id = p_tenant_id
      and phone_hash = v_phone_hash
      and journey_id is null;

    update public.conversation_features
    set journey_id = p_journey_id
    where tenant_id = p_tenant_id
      and phone_hash = v_phone_hash
      and journey_id is null;
  end if;

  if v_lead_id is not null then
    update public.sales
    set journey_id = p_journey_id
    where tenant_id = p_tenant_id
      and lead_id = v_lead_id
      and journey_id is null;
  end if;

  if v_outcome_key is not null then
    update norm.processed_sale_outcomes
    set journey_id = p_journey_id
    where tenant_id = p_tenant_id
      and outcome_key = v_outcome_key
      and journey_id is null;
  end if;
end;
$$;

create or replace function public.tg_set_journey_tracking_session_v1()
returns trigger
language plpgsql
security definer
set search_path = public, serve
as $$
begin
  if new.journey_id is null then
    new.journey_id := serve.resolve_journey_id_v1(
      new.tenant_id,
      new.tracking_id,
      null,
      null,
      null,
      new.created_at
    );
  end if;

  return new;
end;
$$;

drop trigger if exists trg_set_journey_tracking_session_v1 on public.tracking_sessions;
create trigger trg_set_journey_tracking_session_v1
before insert or update on public.tracking_sessions
for each row
execute function public.tg_set_journey_tracking_session_v1();

create or replace function public.tg_set_journey_conversation_event_v1()
returns trigger
language plpgsql
security definer
set search_path = public, serve
as $$
declare
  v_tracking_id text;
  v_conversation_id text;
begin
  v_tracking_id := coalesce(
    nullif(to_jsonb(new) ->> 'tracking_id', ''),
    nullif(to_jsonb(new) -> 'metadata' ->> 'tracking_id', ''),
    nullif(to_jsonb(new) ->> 'conversation_key', '')
  );

  v_conversation_id := coalesce(
    nullif(to_jsonb(new) ->> 'conversation_id', ''),
    nullif(to_jsonb(new) -> 'metadata' ->> 'conversation_id', ''),
    nullif(to_jsonb(new) ->> 'conversation_key', ''),
    nullif(new.phone_hash, ''),
    new.id::text
  );

  if new.journey_id is null then
    new.journey_id := serve.resolve_journey_id_v1(
      new.tenant_id,
      v_tracking_id,
      v_conversation_id,
      new.phone_hash,
      null,
      coalesce(new."timestamp", now())
    );
  end if;

  return new;
end;
$$;

drop trigger if exists trg_set_journey_conversation_event_v1 on public.conversation_events;
create trigger trg_set_journey_conversation_event_v1
before insert or update on public.conversation_events
for each row
execute function public.tg_set_journey_conversation_event_v1();

create or replace function public.tg_set_journey_conversation_state_v1()
returns trigger
language plpgsql
security definer
set search_path = public, serve
as $$
begin
  if new.journey_id is null then
    new.journey_id := serve.resolve_journey_id_v1(
      new.tenant_id,
      null,
      new.conversation_id,
      null,
      null,
      coalesce(new.last_message_at, new.updated_at, now())
    );
  end if;

  return new;
end;
$$;

drop trigger if exists trg_set_journey_conversation_state_v1 on norm.conversation_state;
create trigger trg_set_journey_conversation_state_v1
before insert or update on norm.conversation_state
for each row
execute function public.tg_set_journey_conversation_state_v1();

create or replace function public.tg_set_journey_conversation_features_v1()
returns trigger
language plpgsql
security definer
set search_path = public, serve
as $$
begin
  if new.journey_id is null then
    new.journey_id := serve.resolve_journey_id_v1(
      new.tenant_id,
      null,
      new.conversation_id,
      new.phone_hash,
      null,
      coalesce(new.last_message_at, new.created_at, now())
    );
  end if;

  return new;
end;
$$;

drop trigger if exists trg_set_journey_conversation_features_v1 on public.conversation_features;
create trigger trg_set_journey_conversation_features_v1
before insert or update on public.conversation_features
for each row
execute function public.tg_set_journey_conversation_features_v1();

create or replace function public.tg_set_journey_processed_sale_outcome_v1()
returns trigger
language plpgsql
security definer
set search_path = public, serve, norm
as $$
declare
  v_sale public.sales;
  v_phone_hash text;
begin
  if new.journey_id is not null then
    return new;
  end if;

  select *
    into v_sale
  from public.sales s
  where s.id = new.sale_id
    and s.tenant_id = new.tenant_id
  limit 1;

  v_phone_hash := nullif(coalesce(v_sale.metadata ->> 'phone_hash', ''), '');

  new.journey_id := coalesce(
    v_sale.journey_id,
    serve.resolve_journey_id_v1(
      new.tenant_id,
      coalesce(v_sale.tracking_id, nullif(new.metadata ->> 'tracking_id', '')),
      coalesce(new.conversation_id, v_sale.conversation_id),
      v_phone_hash,
      coalesce(v_sale.lead_id, nullif(new.metadata ->> 'lead_id', '')),
      coalesce(v_sale.closed_at, v_sale.confirmed_at, v_sale.created_at, new.processed_at, now())
    )
  );

  return new;
end;
$$;

drop trigger if exists trg_set_journey_processed_sale_outcome_v1 on norm.processed_sale_outcomes;
create trigger trg_set_journey_processed_sale_outcome_v1
before insert or update on norm.processed_sale_outcomes
for each row
execute function public.tg_set_journey_processed_sale_outcome_v1();

create or replace function public.tg_sales_fill_outcome_context_v1()
returns trigger
language plpgsql
security definer
set search_path = public, serve
as $$
declare
  v_tracking_id text;
  v_phone_hash text;
  v_ref_ts timestamptz;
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

  v_tracking_id := nullif(btrim(new.tracking_id), '');
  v_phone_hash := nullif(btrim(coalesce(new.metadata ->> 'phone_hash', '')), '');
  v_ref_ts := coalesce(new.closed_at, new.confirmed_at, new.created_at, now());

  if new.journey_id is null then
    new.journey_id := serve.resolve_journey_id_v1(
      new.tenant_id,
      v_tracking_id,
      new.conversation_id,
      v_phone_hash,
      new.lead_id,
      v_ref_ts
    );
  end if;

  if new.conversation_id is null and new.journey_id is not null then
    new.conversation_id := serve.resolve_conversation_from_journey_v1(
      new.tenant_id,
      new.journey_id,
      v_tracking_id,
      v_phone_hash,
      v_ref_ts
    );
  end if;

  return new;
end;
$$;

create or replace function public.tg_propagate_sales_journey_v1()
returns trigger
language plpgsql
security definer
set search_path = public, serve
as $$
declare
  v_phone_hash text;
begin
  if new.journey_id is null then
    return new;
  end if;

  v_phone_hash := nullif(btrim(coalesce(new.metadata ->> 'phone_hash', '')), '');

  perform serve.propagate_journey_id_v1(
    new.tenant_id,
    new.journey_id,
    new.tracking_id,
    new.conversation_id,
    v_phone_hash,
    new.lead_id,
    new.id,
    null,
    coalesce(nullif(btrim(new.unique_external_id), ''), new.id::text)
  );

  return new;
end;
$$;

drop trigger if exists trg_propagate_sales_journey_v1 on public.sales;
create trigger trg_propagate_sales_journey_v1
after insert or update of journey_id, tracking_id, conversation_id, lead_id on public.sales
for each row
execute function public.tg_propagate_sales_journey_v1();

create or replace function public.tg_propagate_conversation_journey_v1()
returns trigger
language plpgsql
security definer
set search_path = public, serve
as $$
declare
  v_tracking_id text;
  v_conversation_id text;
begin
  if new.journey_id is null then
    return new;
  end if;

  v_tracking_id := coalesce(
    nullif(to_jsonb(new) ->> 'tracking_id', ''),
    nullif(to_jsonb(new) -> 'metadata' ->> 'tracking_id', ''),
    nullif(to_jsonb(new) ->> 'conversation_key', '')
  );

  v_conversation_id := coalesce(
    nullif(to_jsonb(new) ->> 'conversation_id', ''),
    nullif(to_jsonb(new) -> 'metadata' ->> 'conversation_id', ''),
    nullif(to_jsonb(new) ->> 'conversation_key', ''),
    nullif(new.phone_hash, ''),
    new.id::text
  );

  perform serve.propagate_journey_id_v1(
    new.tenant_id,
    new.journey_id,
    v_tracking_id,
    v_conversation_id,
    new.phone_hash,
    null,
    null,
    new.id,
    null
  );

  return new;
end;
$$;

drop trigger if exists trg_propagate_conversation_journey_v1 on public.conversation_events;
create trigger trg_propagate_conversation_journey_v1
after insert or update of journey_id on public.conversation_events
for each row
execute function public.tg_propagate_conversation_journey_v1();

create or replace function public.resolve_journey_id_v1(
  p_tenant_id uuid,
  p_tracking_id text default null,
  p_conversation_id text default null,
  p_phone_hash text default null,
  p_lead_id text default null,
  p_ref_timestamp timestamptz default now()
)
returns uuid
language sql
security definer
set search_path = serve, public
as $$
  select serve.resolve_journey_id_v1(
    p_tenant_id,
    p_tracking_id,
    p_conversation_id,
    p_phone_hash,
    p_lead_id,
    p_ref_timestamp
  );
$$;

create or replace function public.propagate_journey_id_v1(
  p_tenant_id uuid,
  p_journey_id uuid,
  p_tracking_id text default null,
  p_conversation_id text default null,
  p_phone_hash text default null,
  p_lead_id text default null,
  p_sale_id uuid default null,
  p_conversation_event_id uuid default null,
  p_outcome_key text default null
)
returns void
language sql
security definer
set search_path = serve, public
as $$
  select serve.propagate_journey_id_v1(
    p_tenant_id,
    p_journey_id,
    p_tracking_id,
    p_conversation_id,
    p_phone_hash,
    p_lead_id,
    p_sale_id,
    p_conversation_event_id,
    p_outcome_key
  );
$$;

create or replace function public.run_journey_stitching_smoke_v1(p_run_id text default null)
returns jsonb
language plpgsql
security definer
set search_path = public, serve, norm
as $$
declare
  v_tenant_id uuid;
  v_ad_id uuid;
  v_run_id text := coalesce(nullif(btrim(p_run_id), ''), substr(md5(random()::text || clock_timestamp()::text), 1, 12));
  v_tracking_id text := 'jrny_trk_' || v_run_id;
  v_phone_hash text := 'jrny_ph_' || v_run_id;
  v_lead_id text := 'jrny_lead_' || v_run_id;
  v_event_id uuid;
  v_process jsonb;
  v_conversation_id text;
  v_sale_id uuid;
  v_sale_weak_id uuid;
  v_sale_journey uuid;
  v_sale_journey_replay uuid;
  v_tracking_journey uuid;
  v_event_journey uuid;
  v_state_journey uuid;
  v_feature_journey uuid;
  v_outcome_journey uuid;
  v_replay jsonb;
  v_outcome_status text;
  v_weak_first uuid;
  v_weak_second uuid;
  v_weak_replay jsonb;
  v_check jsonb := '{}'::jsonb;
begin
  select id into v_tenant_id from public.tenants order by created_at asc limit 1;
  if v_tenant_id is null then
    raise exception 'journey smoke: no tenant found';
  end if;

  select id into v_ad_id from public.ads where tenant_id = v_tenant_id limit 1;
  if v_ad_id is null then
    raise exception 'journey smoke: no ad found for tenant %', v_tenant_id;
  end if;

  insert into public.tracking_sessions (tenant_id, ad_id, tracking_id, created_at)
  values (v_tenant_id, v_ad_id, v_tracking_id, now());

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
    'quero comprar via jornada',
    'user',
    'purchase',
    jsonb_build_object(
      'tracking_id', v_tracking_id,
      'conversation_id', 'jrny_conv_' || v_run_id,
      'phone_hash', v_phone_hash,
      'source', 'journey-smoke',
      'run_id', v_run_id
    ),
    now()
  )
  returning id into v_event_id;

  v_process := public.process_conversation_event_v1(v_event_id);
  v_conversation_id := v_process ->> 'conversation_id';

  select journey_id into v_tracking_journey
  from public.tracking_sessions
  where tenant_id = v_tenant_id
    and tracking_id = v_tracking_id
  order by created_at desc
  limit 1;

  select journey_id into v_event_journey
  from public.conversation_events
  where id = v_event_id;

  select journey_id into v_state_journey
  from norm.conversation_state
  where tenant_id = v_tenant_id
    and conversation_id = v_conversation_id;

  select journey_id into v_feature_journey
  from public.conversation_features
  where tenant_id = v_tenant_id
    and conversation_id = v_conversation_id;

  insert into public.sales (
    tenant_id,
    ad_id,
    tracking_id,
    revenue,
    value,
    status,
    confirmed_at,
    unique_external_id,
    lead_id,
    metadata,
    created_at
  )
  values (
    v_tenant_id,
    v_ad_id,
    v_tracking_id,
    123.45,
    123.45,
    'confirmed',
    now(),
    'jrny_sale_' || v_run_id,
    v_lead_id,
    jsonb_build_object('phone_hash', v_phone_hash, 'source', 'journey-smoke', 'run_id', v_run_id),
    now()
  )
  returning id into v_sale_id;

  select journey_id, conversation_id into v_sale_journey, v_conversation_id
  from public.sales
  where id = v_sale_id;

  select pso.journey_id, coalesce(pso.metadata ->> 'status', '')
    into v_outcome_journey, v_outcome_status
  from norm.processed_sale_outcomes pso
  where pso.tenant_id = v_tenant_id
    and pso.outcome_key = 'jrny_sale_' || v_run_id;

  v_replay := public.apply_sale_outcome_v1(v_sale_id, 'journey-smoke-replay');

  select journey_id into v_sale_journey_replay
  from public.sales
  where id = v_sale_id;

  insert into public.sales (
    tenant_id,
    ad_id,
    revenue,
    value,
    status,
    confirmed_at,
    unique_external_id,
    metadata,
    created_at
  )
  values (
    v_tenant_id,
    v_ad_id,
    9.99,
    9.99,
    'confirmed',
    now(),
    'jrny_weak_' || v_run_id,
    jsonb_build_object('source', 'journey-smoke', 'run_id', v_run_id, 'weak_case', true),
    now()
  )
  returning id into v_sale_weak_id;

  select journey_id into v_weak_first
  from public.sales
  where id = v_sale_weak_id;

  v_weak_replay := public.apply_sale_outcome_v1(v_sale_weak_id, 'journey-smoke-weak-replay');

  select journey_id into v_weak_second
  from public.sales
  where id = v_sale_weak_id;

  v_check := jsonb_build_object(
    'journey_propagated_tracking_conversation', (
      v_tracking_journey is not null
      and v_tracking_journey = v_event_journey
      and v_tracking_journey = v_state_journey
      and v_tracking_journey = v_feature_journey
    ),
    'sale_outcome_linked', (
      v_sale_journey is not null
      and v_outcome_journey = v_sale_journey
      and v_outcome_status = 'applied'
    ),
    'sale_replay_keeps_journey', (
      (v_replay ->> 'status') = 'duplicate'
      and v_sale_journey_replay = v_sale_journey
    ),
    'weak_case_generates_stable_journey', (
      v_weak_first is not null
      and v_weak_second = v_weak_first
      and (v_weak_replay ->> 'status') = 'duplicate'
    )
  );

  return jsonb_build_object(
    'ok', (
      coalesce((v_check ->> 'journey_propagated_tracking_conversation')::boolean, false)
      and coalesce((v_check ->> 'sale_outcome_linked')::boolean, false)
      and coalesce((v_check ->> 'sale_replay_keeps_journey')::boolean, false)
      and coalesce((v_check ->> 'weak_case_generates_stable_journey')::boolean, false)
    ),
    'run_id', v_run_id,
    'tenant_id', v_tenant_id,
    'tracking_id', v_tracking_id,
    'conversation_id', v_conversation_id,
    'sale_id', v_sale_id,
    'sale_weak_id', v_sale_weak_id,
    'journeys', jsonb_build_object(
      'tracking', v_tracking_journey,
      'conversation_event', v_event_journey,
      'conversation_state', v_state_journey,
      'conversation_features', v_feature_journey,
      'sale', v_sale_journey,
      'sale_replay', v_sale_journey_replay,
      'outcome', v_outcome_journey,
      'weak_first', v_weak_first,
      'weak_second', v_weak_second
    ),
    'checks', v_check,
    'replay', v_replay,
    'weak_replay', v_weak_replay
  );
end;
$$;

grant execute on function serve.resolve_journey_id_v1(uuid, text, text, text, text, timestamptz) to service_role;
grant execute on function serve.resolve_conversation_from_journey_v1(uuid, uuid, text, text, timestamptz) to service_role;
grant execute on function serve.propagate_journey_id_v1(uuid, uuid, text, text, text, text, uuid, uuid, text) to service_role;
grant execute on function public.resolve_journey_id_v1(uuid, text, text, text, text, timestamptz) to service_role;
grant execute on function public.propagate_journey_id_v1(uuid, uuid, text, text, text, text, uuid, uuid, text) to service_role;
grant execute on function public.run_journey_stitching_smoke_v1(text) to service_role;

commit;
