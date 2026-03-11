begin;

create table if not exists audit.admin_events (
  event_id text primary key,
  actor text not null,
  action text not null,
  target_table text not null,
  details jsonb not null default '{}'::jsonb,
  "timestamp" timestamptz not null default now()
);

create index if not exists idx_audit_admin_events_timestamp
  on audit.admin_events ("timestamp" desc);

create or replace function audit.compute_admin_event_id(
  p_actor text,
  p_action text,
  p_target_table text,
  p_ts timestamptz,
  p_details jsonb
)
returns text
language sql
immutable
as $$
  select encode(
    extensions.digest(
      coalesce(lower(p_actor), '') || '|' ||
      coalesce(lower(p_action), '') || '|' ||
      coalesce(lower(p_target_table), '') || '|' ||
      coalesce(to_char(date_trunc('millisecond', p_ts at time zone 'utc'), 'YYYY-MM-DD"T"HH24:MI:SS.MS'), '') || '|' ||
      coalesce((p_details)::text, '{}'),
      'sha256'
    ),
    'hex'
  );
$$;

create or replace function audit.log_admin_event(
  p_actor text,
  p_action text,
  p_target_table text,
  p_details jsonb default '{}'::jsonb
)
returns text
language plpgsql
security definer
set search_path = audit, public
as $$
declare
  v_now timestamptz := now();
  v_event_id text;
begin
  v_event_id := audit.compute_admin_event_id(
    coalesce(nullif(btrim(p_actor), ''), 'system'),
    p_action,
    p_target_table,
    v_now,
    coalesce(p_details, '{}'::jsonb)
  );

  insert into audit.admin_events (event_id, actor, action, target_table, details, "timestamp")
  values (
    v_event_id,
    coalesce(nullif(btrim(p_actor), ''), 'system'),
    p_action,
    p_target_table,
    coalesce(p_details, '{}'::jsonb),
    v_now
  )
  on conflict (event_id) do nothing;

  return v_event_id;
end;
$$;

create table if not exists serve.data_lifecycle_policies (
  schema_name text not null,
  table_name text not null,
  retention_days int,
  mode text not null check (mode in ('partition_drop', 'delete', 'none')),
  archive_schema text,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (schema_name, table_name)
);

create table if not exists serve.data_lifecycle_runs (
  id bigserial primary key,
  actor text not null,
  schema_name text not null,
  table_name text not null,
  retention_days int,
  mode text not null,
  run_started_at timestamptz not null,
  run_finished_at timestamptz not null,
  candidates_count int not null default 0,
  archived_count int not null default 0,
  dropped_count int not null default 0,
  deleted_rows bigint not null default 0,
  execute_mode boolean not null default false,
  notes text,
  created_at timestamptz not null default now()
);

create trigger trg_serve_data_lifecycle_policies_updated_at
before update on serve.data_lifecycle_policies
for each row execute function serve.tg_set_updated_at();

create or replace function serve.seed_data_lifecycle_policies_v1()
returns void
language plpgsql
security definer
set search_path = serve, public
as $$
begin
  insert into serve.data_lifecycle_policies (schema_name, table_name, retention_days, mode, archive_schema, enabled)
  values
    ('raw', 'event_stream', 180, 'partition_drop', 'raw_archive', true),
    ('raw', 'action_events', 180, 'partition_drop', 'raw_archive', true),
    ('raw', 'click_events', 180, 'delete', null, true),
    ('raw', 'conversation_events', 180, 'delete', null, true),
    ('raw', 'orders', 180, 'delete', null, true),
    ('raw', 'page_views', 180, 'delete', null, true),
    ('raw', 'refund_events', 180, 'delete', null, true),
    ('norm', 'identity_edges', 365, 'delete', null, true),
    ('norm', 'identity_profiles', 365, 'delete', null, true),
    ('norm', 'journey_paths', 365, 'delete', null, true),
    ('feat', 'feature_vectors', 730, 'delete', null, true),
    ('feat', 'learning_dataset', 730, 'delete', null, true),
    ('feat', 'decision_outcomes', 730, 'delete', null, true),
    ('feat', 'counterfactual_dataset', 730, 'delete', null, true),
    ('serve', 'decision_log', null, 'none', null, true),
    ('serve', 'decision_queue', null, 'none', null, true),
    ('serve', 'worker_status', null, 'none', null, true)
  on conflict (schema_name, table_name)
  do update
  set
    retention_days = excluded.retention_days,
    mode = excluded.mode,
    archive_schema = excluded.archive_schema,
    enabled = excluded.enabled,
    updated_at = now();
end;
$$;

create or replace function serve.run_data_retention_v1(
  p_actor text default 'system',
  p_execute boolean default false
)
returns table (
  schema_name text,
  table_name text,
  mode text,
  retention_days int,
  candidates_count int,
  archived_count int,
  dropped_count int,
  deleted_rows bigint,
  notes text
)
language plpgsql
security definer
set search_path = serve, public
as $$
declare
  r record;
  v_cutoff date;
  v_candidates int;
  v_archived int;
  v_dropped int;
  v_deleted bigint;
  v_notes text;
  p record;
begin
  perform serve.seed_data_lifecycle_policies_v1();

  for r in
    select *
    from serve.data_lifecycle_policies
    where enabled
    order by schema_name, table_name
  loop
    v_candidates := 0;
    v_archived := 0;
    v_dropped := 0;
    v_deleted := 0;
    v_notes := null;

    if r.mode = 'none' or r.retention_days is null then
      v_notes := 'mode=none';
    elsif r.mode = 'delete' then
      v_cutoff := current_date - r.retention_days;
      if p_execute then
        execute format(
          'delete from %I.%I where created_at < %L::timestamptz',
          r.schema_name,
          r.table_name,
          v_cutoff::text
        );
        get diagnostics v_deleted = row_count;
      else
        execute format(
          'select count(*)::bigint from %I.%I where created_at < %L::timestamptz',
          r.schema_name,
          r.table_name,
          v_cutoff::text
        ) into v_deleted;
      end if;
    elsif r.mode = 'partition_drop' then
      v_cutoff := current_date - r.retention_days;
      for p in
        select c.relname as partition_name
        from pg_inherits i
        join pg_class c on c.oid = i.inhrelid
        join pg_class parent on parent.oid = i.inhparent
        join pg_namespace n on n.oid = parent.relnamespace
        where n.nspname = r.schema_name
          and parent.relname = r.table_name
          and c.relname ~ (r.table_name || '_p[0-9]{8}$')
      loop
        if to_date(substring(p.partition_name from 'p([0-9]{8})$'), 'YYYYMMDD') < v_cutoff then
          v_candidates := v_candidates + 1;
          if p_execute then
            execute format('alter table %I.%I detach partition %I.%I', r.schema_name, r.table_name, r.schema_name, p.partition_name);
            if r.archive_schema is not null and btrim(r.archive_schema) <> '' then
              execute format('alter table %I.%I set schema %I', r.schema_name, p.partition_name, r.archive_schema);
              v_archived := v_archived + 1;
            else
              execute format('drop table if exists %I.%I cascade', r.schema_name, p.partition_name);
              v_dropped := v_dropped + 1;
            end if;
          end if;
        end if;
      end loop;
      if not p_execute then
        v_notes := format('preview_only cutoff=%s', v_cutoff::text);
      end if;
    end if;

    insert into serve.data_lifecycle_runs (
      actor, schema_name, table_name, retention_days, mode,
      run_started_at, run_finished_at,
      candidates_count, archived_count, dropped_count, deleted_rows,
      execute_mode, notes
    )
    values (
      coalesce(nullif(btrim(p_actor), ''), 'system'),
      r.schema_name,
      r.table_name,
      r.retention_days,
      r.mode,
      now(),
      now(),
      v_candidates,
      v_archived,
      v_dropped,
      v_deleted,
      p_execute,
      v_notes
    );

    if p_execute then
      perform audit.log_admin_event(
        coalesce(nullif(btrim(p_actor), ''), 'system'),
        'retention_run',
        format('%I.%I', r.schema_name, r.table_name),
        jsonb_build_object(
          'mode', r.mode,
          'retention_days', r.retention_days,
          'candidates_count', v_candidates,
          'archived_count', v_archived,
          'dropped_count', v_dropped,
          'deleted_rows', v_deleted
        )
      );
    end if;

    schema_name := r.schema_name;
    table_name := r.table_name;
    mode := r.mode;
    retention_days := r.retention_days;
    candidates_count := v_candidates;
    archived_count := v_archived;
    dropped_count := v_dropped;
    deleted_rows := v_deleted;
    notes := v_notes;
    return next;
  end loop;
end;
$$;

create or replace function serve.ensure_retention_schedule_v1()
returns text
language plpgsql
security definer
set search_path = serve, public
as $$
begin
  if to_regclass('cron.job') is null then
    return 'pg_cron_unavailable';
  end if;
  if exists (select 1 from cron.job where jobname = 'data-moat-retention-v1') then
    return 'already_scheduled';
  end if;
  perform cron.schedule(
    'data-moat-retention-v1',
    '15 2 * * *',
    $cron$select * from public.run_data_retention_v1('cron', true);$cron$
  );
  return 'scheduled';
exception
  when others then
    return 'schedule_failed: ' || left(sqlerrm, 300);
end;
$$;

create or replace function public.run_data_retention_v1(
  p_actor text default 'system',
  p_execute boolean default false
)
returns table (
  schema_name text,
  table_name text,
  mode text,
  retention_days int,
  candidates_count int,
  archived_count int,
  dropped_count int,
  deleted_rows bigint,
  notes text
)
language sql
security definer
set search_path = serve, public
as $$ select * from serve.run_data_retention_v1(p_actor, p_execute); $$;

select serve.seed_data_lifecycle_policies_v1();
select serve.ensure_retention_schedule_v1();

alter table raw.event_stream enable row level security;
alter table raw.action_events enable row level security;
alter table raw.click_events enable row level security;
alter table raw.conversation_events enable row level security;
alter table raw.orders enable row level security;
alter table raw.page_views enable row level security;
alter table raw.refund_events enable row level security;
alter table norm.identity_edges enable row level security;
alter table norm.identity_profiles enable row level security;
alter table norm.journey_paths enable row level security;
alter table feat.feature_vectors enable row level security;
alter table feat.learning_dataset enable row level security;
alter table feat.decision_outcomes enable row level security;
alter table feat.counterfactual_dataset enable row level security;
alter table feat.global_opt_in enable row level security;
alter table serve.decision_log enable row level security;
alter table serve.decision_queue enable row level security;
alter table serve.worker_status enable row level security;
alter table audit.admin_events enable row level security;

drop policy if exists raw_event_stream_tenant_access on raw.event_stream;
create policy raw_event_stream_tenant_access on raw.event_stream
  for all to authenticated using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id));
drop policy if exists raw_action_events_tenant_access on raw.action_events;
create policy raw_action_events_tenant_access on raw.action_events
  for all to authenticated using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id));
drop policy if exists raw_click_events_tenant_access on raw.click_events;
create policy raw_click_events_tenant_access on raw.click_events
  for all to authenticated using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id));
drop policy if exists raw_conversation_events_tenant_access on raw.conversation_events;
create policy raw_conversation_events_tenant_access on raw.conversation_events
  for all to authenticated using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id));
drop policy if exists raw_orders_tenant_access on raw.orders;
create policy raw_orders_tenant_access on raw.orders
  for all to authenticated using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id));
drop policy if exists raw_page_views_tenant_access on raw.page_views;
create policy raw_page_views_tenant_access on raw.page_views
  for all to authenticated using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id));
drop policy if exists raw_refund_events_tenant_access on raw.refund_events;
create policy raw_refund_events_tenant_access on raw.refund_events
  for all to authenticated using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id));
drop policy if exists norm_identity_edges_tenant_access on norm.identity_edges;
create policy norm_identity_edges_tenant_access on norm.identity_edges
  for all to authenticated using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id));
drop policy if exists norm_identity_profiles_tenant_access on norm.identity_profiles;
create policy norm_identity_profiles_tenant_access on norm.identity_profiles
  for all to authenticated using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id));
drop policy if exists norm_journey_paths_tenant_access on norm.journey_paths;
create policy norm_journey_paths_tenant_access on norm.journey_paths
  for all to authenticated using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id));
drop policy if exists feat_feature_vectors_tenant_access on feat.feature_vectors;
create policy feat_feature_vectors_tenant_access on feat.feature_vectors
  for all to authenticated using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id));
drop policy if exists feat_learning_dataset_tenant_access on feat.learning_dataset;
create policy feat_learning_dataset_tenant_access on feat.learning_dataset
  for all to authenticated using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id));
drop policy if exists feat_decision_outcomes_tenant_access on feat.decision_outcomes;
create policy feat_decision_outcomes_tenant_access on feat.decision_outcomes
  for all to authenticated using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id));
drop policy if exists feat_counterfactual_tenant_access on feat.counterfactual_dataset;
create policy feat_counterfactual_tenant_access on feat.counterfactual_dataset
  for all to authenticated using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id));
drop policy if exists feat_global_opt_in_tenant_access on feat.global_opt_in;
create policy feat_global_opt_in_tenant_access on feat.global_opt_in
  for all to authenticated using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id));
drop policy if exists serve_decision_log_tenant_access on serve.decision_log;
create policy serve_decision_log_tenant_access on serve.decision_log
  for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists serve_decision_queue_tenant_access on serve.decision_queue;
create policy serve_decision_queue_tenant_access on serve.decision_queue
  for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists serve_worker_status_service_role_all on serve.worker_status;
create policy serve_worker_status_service_role_all on serve.worker_status
  for all to service_role using (true) with check (true);
drop policy if exists audit_admin_events_service_role_all on audit.admin_events;
create policy audit_admin_events_service_role_all on audit.admin_events
  for all to service_role using (true) with check (true);

drop policy if exists raw_event_stream_service_role_all on raw.event_stream;
create policy raw_event_stream_service_role_all on raw.event_stream
  for all to service_role using (true) with check (true);
drop policy if exists raw_action_events_service_role_all on raw.action_events;
create policy raw_action_events_service_role_all on raw.action_events
  for all to service_role using (true) with check (true);
drop policy if exists raw_click_events_service_role_all on raw.click_events;
create policy raw_click_events_service_role_all on raw.click_events
  for all to service_role using (true) with check (true);
drop policy if exists raw_conversation_events_service_role_all on raw.conversation_events;
create policy raw_conversation_events_service_role_all on raw.conversation_events
  for all to service_role using (true) with check (true);
drop policy if exists raw_orders_service_role_all on raw.orders;
create policy raw_orders_service_role_all on raw.orders
  for all to service_role using (true) with check (true);
drop policy if exists raw_page_views_service_role_all on raw.page_views;
create policy raw_page_views_service_role_all on raw.page_views
  for all to service_role using (true) with check (true);
drop policy if exists raw_refund_events_service_role_all on raw.refund_events;
create policy raw_refund_events_service_role_all on raw.refund_events
  for all to service_role using (true) with check (true);
drop policy if exists norm_identity_edges_service_role_all on norm.identity_edges;
create policy norm_identity_edges_service_role_all on norm.identity_edges
  for all to service_role using (true) with check (true);
drop policy if exists norm_identity_profiles_service_role_all on norm.identity_profiles;
create policy norm_identity_profiles_service_role_all on norm.identity_profiles
  for all to service_role using (true) with check (true);
drop policy if exists norm_journey_paths_service_role_all on norm.journey_paths;
create policy norm_journey_paths_service_role_all on norm.journey_paths
  for all to service_role using (true) with check (true);
drop policy if exists feat_feature_vectors_service_role_all on feat.feature_vectors;
create policy feat_feature_vectors_service_role_all on feat.feature_vectors
  for all to service_role using (true) with check (true);
drop policy if exists feat_learning_dataset_service_role_all on feat.learning_dataset;
create policy feat_learning_dataset_service_role_all on feat.learning_dataset
  for all to service_role using (true) with check (true);
drop policy if exists feat_decision_outcomes_service_role_all on feat.decision_outcomes;
create policy feat_decision_outcomes_service_role_all on feat.decision_outcomes
  for all to service_role using (true) with check (true);
drop policy if exists feat_counterfactual_service_role_all on feat.counterfactual_dataset;
create policy feat_counterfactual_service_role_all on feat.counterfactual_dataset
  for all to service_role using (true) with check (true);
drop policy if exists feat_global_opt_in_service_role_all on feat.global_opt_in;
create policy feat_global_opt_in_service_role_all on feat.global_opt_in
  for all to service_role using (true) with check (true);
drop policy if exists serve_decision_log_service_role_all on serve.decision_log;
create policy serve_decision_log_service_role_all on serve.decision_log
  for all to service_role using (true) with check (true);
drop policy if exists serve_decision_queue_service_role_all on serve.decision_queue;
create policy serve_decision_queue_service_role_all on serve.decision_queue
  for all to service_role using (true) with check (true);

grant usage on schema raw, norm, feat, serve, audit to authenticated, service_role;
grant usage on schema raw_archive, norm_archive, feat_archive to service_role;
grant select, insert on raw.event_stream, raw.action_events, raw.click_events, raw.conversation_events, raw.orders, raw.page_views, raw.refund_events to authenticated;
grant select, insert, update, delete on raw.event_stream, raw.action_events, raw.click_events, raw.conversation_events, raw.orders, raw.page_views, raw.refund_events to service_role;
grant select on norm.identity_edges, norm.identity_profiles, norm.journey_paths to authenticated;
grant select, insert, update, delete on norm.identity_edges, norm.identity_profiles, norm.journey_paths to service_role;
grant select on feat.feature_versions, feat.feature_vectors, feat.learning_dataset, feat.decision_outcomes, feat.counterfactual_dataset, feat.global_opt_in to authenticated;
grant select, insert, update, delete on feat.feature_versions, feat.feature_vectors, feat.learning_dataset, feat.decision_outcomes, feat.counterfactual_dataset, feat.global_opt_in to service_role;
grant select, insert, update, delete on feat.global_campaign_dataset, feat.global_growth_signals to service_role;
grant select on serve.decision_inputs, serve.decision_log, serve.model_registry, serve.data_lifecycle_runs to authenticated;
grant select, insert, update, delete on serve.decision_log, serve.decision_queue, serve.worker_status, serve.model_registry, serve.data_lifecycle_policies, serve.data_lifecycle_runs to service_role;

grant execute on function audit.log_admin_event(text, text, text, jsonb) to service_role;
grant execute on function serve.seed_data_lifecycle_policies_v1() to service_role;
grant execute on function serve.run_data_retention_v1(text, boolean) to service_role;
grant execute on function serve.ensure_retention_schedule_v1() to service_role;
grant execute on function public.run_data_retention_v1(text, boolean) to service_role;
grant execute on function serve.upsert_worker_status_v1(text, text, text, jsonb) to service_role;
grant execute on function serve.enqueue_decisions_v1(uuid, text, int) to service_role;
grant execute on function serve.claim_decision_job_v1(text, int) to service_role;
grant execute on function serve.process_decision_job_v1(uuid, text, text, text, int) to service_role;
grant execute on function serve.run_decision_worker_tick_v1(text, text, text, int, int) to service_role;
grant execute on function serve.get_decisions_v1(uuid, text, int) to authenticated, service_role;
grant execute on function serve.apply_decision_v1(text, text) to service_role;
grant execute on function feat.record_decision_outcome_v1(text, numeric, numeric, text, jsonb, timestamptz) to service_role;
grant execute on function serve.get_stale_workers_v1(interval) to service_role;
grant execute on function public.enqueue_decisions_v1(uuid, text, int) to service_role;
grant execute on function public.get_decisions_v1(uuid, text, int) to authenticated, service_role;
grant execute on function public.run_decision_worker_tick_v1(text, text, text, int, int) to service_role;
grant execute on function public.apply_decision_v1(text, text) to service_role;
grant execute on function public.record_decision_outcome_v1(text, numeric, numeric, text, jsonb, timestamptz) to service_role;

commit;


