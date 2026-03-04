begin;

create schema if not exists internal;

do $$
begin
  if to_regclass('public.decision_jobs') is not null then
    execute 'alter table public.decision_jobs set schema internal';
  end if;

  if to_regclass('internal.decision_jobs') is not null then
    execute 'revoke all on table internal.decision_jobs from public';
    execute 'revoke all on table internal.decision_jobs from anon';
    execute 'revoke all on table internal.decision_jobs from authenticated';
    execute 'grant select, insert, update, delete on table internal.decision_jobs to service_role';
  end if;
end
$$;

-- ---------------------------------------------------------
-- Structured integration logs
-- ---------------------------------------------------------
create table if not exists public.integration_logs (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'unknown',
  level text not null default 'info',
  message text not null,
  payload jsonb,
  created_at timestamptz not null default now(),
  constraint integration_logs_level_check
    check (level in ('info', 'warn', 'error'))
);

create index if not exists idx_integration_logs_provider_created_at
  on public.integration_logs (provider, created_at desc);

create index if not exists idx_integration_logs_level_created_at
  on public.integration_logs (level, created_at desc);

alter table public.integration_logs enable row level security;
alter table public.integration_logs force row level security;

drop policy if exists integration_logs_service_role_all on public.integration_logs;
create policy integration_logs_service_role_all
on public.integration_logs
for all
to service_role
using (true)
with check (true);

revoke all on table public.integration_logs from public;
revoke all on table public.integration_logs from anon;
revoke all on table public.integration_logs from authenticated;
grant select, insert on table public.integration_logs to service_role;

-- ---------------------------------------------------------
-- Tracking event normalization state
-- ---------------------------------------------------------
alter table public.tracking_events
  add column if not exists unique_external_id text,
  add column if not exists normalization_status text default 'pending',
  add column if not exists normalized_at timestamptz,
  add column if not exists normalization_error text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'tracking_events_normalization_status_check'
      and conrelid = 'public.tracking_events'::regclass
  ) then
    alter table public.tracking_events
      add constraint tracking_events_normalization_status_check
      check (normalization_status in ('pending', 'processed', 'failed'));
  end if;
end
$$;

create index if not exists idx_tracking_events_sale_pending_created_at
  on public.tracking_events (created_at)
  where event_type = 'sale'
    and coalesce(normalization_status, 'pending') = 'pending';

create unique index if not exists idx_tracking_events_tenant_provider_external
  on public.tracking_events (tenant_id, provider, external_id)
  where event_type = 'sale'
    and external_id is not null;

-- ---------------------------------------------------------
-- DB-backed rate limiting buckets
-- ---------------------------------------------------------
create table if not exists internal.api_rate_limits (
  scope text not null,
  identifier text not null,
  window_start timestamptz not null,
  request_count integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (scope, identifier, window_start)
);

revoke all on table internal.api_rate_limits from public;
revoke all on table internal.api_rate_limits from anon;
revoke all on table internal.api_rate_limits from authenticated;
grant select, insert, update, delete on table internal.api_rate_limits to service_role;

create or replace function public.check_rate_limit(
  p_scope text,
  p_identifier text,
  p_limit integer,
  p_window_seconds integer default 60
)
returns table (
  allowed boolean,
  request_count integer,
  retry_after_seconds integer
)
language plpgsql
security definer
set search_path = public, internal, pg_catalog
as $$
declare
  v_now timestamptz := now();
  v_window_start timestamptz;
  v_window_end timestamptz;
  v_count integer;
begin
  if p_scope is null or btrim(p_scope) = '' then
    raise exception 'p_scope is required';
  end if;

  if p_identifier is null or btrim(p_identifier) = '' then
    raise exception 'p_identifier is required';
  end if;

  if p_limit is null or p_limit <= 0 then
    raise exception 'p_limit must be > 0';
  end if;

  if p_window_seconds is null or p_window_seconds <= 0 then
    raise exception 'p_window_seconds must be > 0';
  end if;

  v_window_start := to_timestamp(
    floor(extract(epoch from v_now) / p_window_seconds) * p_window_seconds
  );
  v_window_end := v_window_start + make_interval(secs => p_window_seconds);

  insert into internal.api_rate_limits (
    scope,
    identifier,
    window_start,
    request_count,
    updated_at
  )
  values (
    p_scope,
    p_identifier,
    v_window_start,
    1,
    v_now
  )
  on conflict (scope, identifier, window_start)
  do update
    set request_count = internal.api_rate_limits.request_count + 1,
        updated_at = excluded.updated_at
  returning internal.api_rate_limits.request_count
  into v_count;

  delete from internal.api_rate_limits
  where updated_at < (now() - interval '2 days');

  return query
  select
    (v_count <= p_limit) as allowed,
    v_count as request_count,
    case
      when v_count <= p_limit then 0
      else greatest(1, ceil(extract(epoch from (v_window_end - v_now)))::int)
    end as retry_after_seconds;
end;
$$;

revoke all on function public.check_rate_limit(text, text, integer, integer) from public;
grant execute on function public.check_rate_limit(text, text, integer, integer) to service_role;

-- ---------------------------------------------------------
-- Event-driven sales normalization (tracking_events -> sales)
-- ---------------------------------------------------------
create or replace function public.normalize_pending_sale_events(p_limit integer default 500)
returns integer
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  rec record;
  v_processed_count integer := 0;
  v_unique_external_id text;
  v_metadata jsonb;
begin
  if p_limit is null or p_limit <= 0 then
    p_limit := 500;
  end if;

  for rec in
    select
      te.id,
      te.tenant_id,
      te.ad_id,
      te.tracking_id,
      te.provider,
      te.external_id,
      te.unique_external_id,
      te.revenue,
      te.metadata,
      te.raw_payload,
      te.created_at
    from public.tracking_events te
    where te.event_type = 'sale'
      and coalesce(te.normalization_status, 'pending') = 'pending'
    order by te.created_at asc
    limit p_limit
    for update skip locked
  loop
    begin
      v_unique_external_id := coalesce(
        rec.unique_external_id,
        case
          when rec.external_id is not null and rec.provider is not null
            then rec.provider || ':' || rec.external_id
          else null
        end
      );
      v_metadata := coalesce(rec.metadata, '{}'::jsonb);

      if rec.ad_id is not null then
        insert into public.sales (
          tenant_id,
          ad_id,
          tracking_id,
          value,
          refund_amount,
          status,
          confirmed_at,
          revenue,
          unique_external_id,
          metadata,
          external_id,
          provider,
          raw_payload,
          created_at
        )
        values (
          rec.tenant_id,
          rec.ad_id,
          rec.tracking_id,
          coalesce(rec.revenue, 0),
          0,
          'confirmed',
          coalesce(rec.created_at, now()),
          coalesce(rec.revenue, 0),
          v_unique_external_id,
          v_metadata,
          rec.external_id,
          coalesce(rec.provider, 'unknown'),
          rec.raw_payload,
          coalesce(rec.created_at, now())
        )
        on conflict (tenant_id, unique_external_id)
        where unique_external_id is not null
        do update set
          value = excluded.value,
          revenue = excluded.revenue,
          metadata = coalesce(public.sales.metadata, '{}'::jsonb) || coalesce(excluded.metadata, '{}'::jsonb),
          raw_payload = excluded.raw_payload,
          provider = excluded.provider;
      elsif rec.tracking_id is not null then
        perform public.attribute_sale(
          rec.tracking_id,
          coalesce(rec.revenue, 0),
          v_unique_external_id,
          v_metadata
        );
      else
        raise exception 'missing ad_id and tracking_id for sale event';
      end if;

      update public.tracking_events
      set
        normalization_status = 'processed',
        normalized_at = now(),
        normalization_error = null,
        unique_external_id = coalesce(v_unique_external_id, unique_external_id)
      where id = rec.id;

      v_processed_count := v_processed_count + 1;
    exception
      when others then
        update public.tracking_events
        set
          normalization_status = 'failed',
          normalized_at = now(),
          normalization_error = left(sqlerrm, 500),
          unique_external_id = coalesce(v_unique_external_id, unique_external_id)
        where id = rec.id;
    end;
  end loop;

  return v_processed_count;
end;
$$;

revoke all on function public.normalize_pending_sale_events(integer) from public;
grant execute on function public.normalize_pending_sale_events(integer) to service_role;

create or replace function public.run_decision_pipeline()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.normalize_pending_sale_events(1000);
  perform public.refresh_analytics_views();
  perform public.process_ad_decisions();
end;
$$;

revoke all on function public.run_decision_pipeline() from public;
grant execute on function public.run_decision_pipeline() to service_role;

-- ---------------------------------------------------------
-- Security posture validation helper
-- ---------------------------------------------------------
create or replace function public.audit_security_posture()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_public_tables_without_rls jsonb;
  v_public_functions_without_fixed_search_path jsonb;
  v_public_security_definer_functions jsonb;
begin
  select coalesce(
    jsonb_agg(format('%s.%s', n.nspname, c.relname) order by n.nspname, c.relname),
    '[]'::jsonb
  )
  into v_public_tables_without_rls
  from pg_class c
  join pg_namespace n
    on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relkind = 'r'
    and c.relrowsecurity = false;

  select coalesce(
    jsonb_agg(format('%s.%s', n.nspname, p.proname) order by n.nspname, p.proname),
    '[]'::jsonb
  )
  into v_public_functions_without_fixed_search_path
  from pg_proc p
  join pg_namespace n
    on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.prokind = 'f'
    and not exists (
      select 1
      from unnest(coalesce(p.proconfig, '{}'::text[])) cfg
      where cfg like 'search_path=%'
    );

  select coalesce(
    jsonb_agg(format('%s.%s', n.nspname, p.proname) order by n.nspname, p.proname),
    '[]'::jsonb
  )
  into v_public_security_definer_functions
  from pg_proc p
  join pg_namespace n
    on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.prokind = 'f'
    and p.prosecdef = true;

  return jsonb_build_object(
    'public_tables_without_rls', v_public_tables_without_rls,
    'public_functions_without_fixed_search_path', v_public_functions_without_fixed_search_path,
    'public_security_definer_functions', v_public_security_definer_functions,
    'tables_without_rls_count', jsonb_array_length(v_public_tables_without_rls),
    'functions_without_fixed_search_path_count', jsonb_array_length(v_public_functions_without_fixed_search_path),
    'security_definer_functions_count', jsonb_array_length(v_public_security_definer_functions)
  );
end;
$$;

revoke all on function public.audit_security_posture() from public;
grant execute on function public.audit_security_posture() to service_role;

commit;
