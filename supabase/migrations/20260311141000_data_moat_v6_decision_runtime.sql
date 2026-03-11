begin;

create or replace function serve.process_decision_job_v1(
  p_job_id uuid,
  p_worker_id text,
  p_model_name text default 'heuristic',
  p_model_version text default 'v1',
  p_top_n int default 3
)
returns jsonb
language plpgsql
security definer
set search_path = serve, feat, raw, audit, public
as $$
declare
  v_job serve.decision_queue;
  v_input record;
  v_decision_type text;
  v_decision_score numeric;
  v_decision_id text;
  v_confidence numeric;
  v_payload jsonb;
  v_inserted_action boolean := false;
  v_top_n int := greatest(1, least(coalesce(p_top_n, 3), 10));
  v_baseline_roas numeric;
begin
  select * into v_job
  from serve.decision_queue q
  where q.job_id = p_job_id
  for update;

  if not found then
    return jsonb_build_object('status', 'not_found', 'job_id', p_job_id);
  end if;

  select * into v_input
  from serve.decision_inputs di
  where di.tenant_id = v_job.tenant_id
    and di.entity_type = v_job.entity_type
    and di.entity_id = v_job.entity_id
  order by di."timestamp" desc
  limit 1;

  if not found then
    update serve.decision_queue
    set status = 'failed',
        last_error = 'decision_input_missing',
        updated_at = now()
    where job_id = p_job_id;
    return jsonb_build_object('status', 'failed', 'reason', 'decision_input_missing', 'job_id', p_job_id);
  end if;

  with opts as (
    select 'budget_down'::text as action_type, serve.score_decision_option('budget_down', v_input.ctr, v_input.cpa, v_input.roas, v_input.conversion_rate, v_input.spend_velocity, v_input.confidence_score) as score
    union all select 'budget_up', serve.score_decision_option('budget_up', v_input.ctr, v_input.cpa, v_input.roas, v_input.conversion_rate, v_input.spend_velocity, v_input.confidence_score)
    union all select 'creative_rotate', serve.score_decision_option('creative_rotate', v_input.ctr, v_input.cpa, v_input.roas, v_input.conversion_rate, v_input.spend_velocity, v_input.confidence_score)
    union all select 'audience_expand', serve.score_decision_option('audience_expand', v_input.ctr, v_input.cpa, v_input.roas, v_input.conversion_rate, v_input.spend_velocity, v_input.confidence_score)
    union all select 'campaign_pause', serve.score_decision_option('campaign_pause', v_input.ctr, v_input.cpa, v_input.roas, v_input.conversion_rate, v_input.spend_velocity, v_input.confidence_score)
  )
  select action_type, score
  into v_decision_type, v_decision_score
  from opts
  order by score desc
  limit 1;

  v_confidence := greatest(0, least(coalesce(v_input.confidence_score, 0.5), 1));

  v_decision_id := serve.compute_decision_id(
    v_job.tenant_id,
    v_job.entity_type,
    v_job.entity_id,
    v_decision_type,
    v_job.decision_window,
    v_job.window_start,
    v_job.window_end
  );

  insert into serve.model_registry (model_name, version, training_dataset, metadata)
  values (p_model_name, p_model_version, 'feat.learning_dataset', '{}'::jsonb)
  on conflict (model_name, version) do nothing;

  v_payload := jsonb_build_object(
    'decision_id', v_decision_id,
    'decision_type', v_decision_type,
    'decision_score', v_decision_score,
    'window', v_job.decision_window,
    'worker_id', p_worker_id,
    'model_name', p_model_name,
    'model_version', p_model_version,
    'feature_set', v_input.feature_set,
    'feature_version', v_input.feature_version,
    'feature_vector_id', v_input.feature_vector_id
  );

  insert into serve.decision_log (
    decision_id, tenant_id, entity_type, entity_id, decision_type, decision_window,
    window_start, window_end, confidence, feature_set, feature_version,
    feature_vector_id, features_snapshot, model_name, model_version, metadata
  )
  values (
    v_decision_id,
    v_job.tenant_id,
    v_job.entity_type,
    v_job.entity_id,
    v_decision_type,
    v_job.decision_window,
    v_job.window_start,
    v_job.window_end,
    v_confidence,
    v_input.feature_set,
    v_input.feature_version,
    v_input.feature_vector_id,
    jsonb_build_object(
      'ctr', v_input.ctr,
      'cpa', v_input.cpa,
      'roas', v_input.roas,
      'conversion_rate', v_input.conversion_rate,
      'spend_velocity', v_input.spend_velocity,
      'confidence_score', v_input.confidence_score,
      'vector', v_input.vector
    ),
    p_model_name,
    p_model_version,
    v_payload
  )
  on conflict (decision_id) do nothing;

  insert into raw.action_events (
    event_id, decision_id, tenant_id, entity_type, entity_id, action_type,
    payload, source, source_event_id, created_at
  )
  values (
    raw.compute_event_id(v_job.tenant_id, 'serve.process_decision_job_v1', v_decision_id, 'action_event', now(), v_payload),
    v_decision_id,
    v_job.tenant_id,
    v_job.entity_type,
    v_job.entity_id,
    v_decision_type,
    v_payload,
    'serve.process_decision_job_v1',
    v_decision_id,
    now()
  )
  on conflict do nothing;
  v_inserted_action := found;

  v_baseline_roas := coalesce(v_input.roas, 0);

  insert into feat.decision_outcomes (
    decision_id, tenant_id, entity_type, entity_id, decision_window,
    baseline_metric, result_metric, delta_metric, measured_at
  )
  values (
    v_decision_id,
    v_job.tenant_id,
    v_job.entity_type,
    v_job.entity_id,
    v_job.decision_window,
    v_baseline_roas,
    v_baseline_roas,
    0,
    now()
  )
  on conflict (decision_id, decision_window) do nothing;

  with opts as (
    select 'budget_down'::text as action_type, serve.score_decision_option('budget_down', v_input.ctr, v_input.cpa, v_input.roas, v_input.conversion_rate, v_input.spend_velocity, v_input.confidence_score) as score
    union all select 'budget_up', serve.score_decision_option('budget_up', v_input.ctr, v_input.cpa, v_input.roas, v_input.conversion_rate, v_input.spend_velocity, v_input.confidence_score)
    union all select 'creative_rotate', serve.score_decision_option('creative_rotate', v_input.ctr, v_input.cpa, v_input.roas, v_input.conversion_rate, v_input.spend_velocity, v_input.confidence_score)
    union all select 'audience_expand', serve.score_decision_option('audience_expand', v_input.ctr, v_input.cpa, v_input.roas, v_input.conversion_rate, v_input.spend_velocity, v_input.confidence_score)
    union all select 'campaign_pause', serve.score_decision_option('campaign_pause', v_input.ctr, v_input.cpa, v_input.roas, v_input.conversion_rate, v_input.spend_velocity, v_input.confidence_score)
  ), ranked as (
    select action_type, score, row_number() over (order by score desc) as rn
    from opts
    where action_type <> v_decision_type
  )
  insert into feat.counterfactual_dataset (
    decision_id, tenant_id, entity_type, entity_id, action_type, predicted_outcome,
    confidence, feature_vector_id, alternative_rank, created_at
  )
  select
    v_decision_id,
    v_job.tenant_id,
    v_job.entity_type,
    v_job.entity_id,
    r.action_type,
    r.score,
    greatest(0, least(v_confidence - ((r.rn - 1) * 0.05), 1)),
    v_input.feature_vector_id,
    r.rn,
    now()
  from ranked r
  where r.rn <= v_top_n
  on conflict (decision_id, action_type)
  do update
  set
    predicted_outcome = excluded.predicted_outcome,
    confidence = excluded.confidence,
    feature_vector_id = excluded.feature_vector_id,
    alternative_rank = excluded.alternative_rank,
    created_at = excluded.created_at;

  update serve.decision_queue
  set
    status = 'done',
    decision_type = coalesce(decision_type, v_decision_type),
    last_error = null,
    updated_at = now()
  where job_id = p_job_id;

  return jsonb_build_object(
    'status', 'processed',
    'job_id', p_job_id,
    'decision_id', v_decision_id,
    'decision_type', v_decision_type,
    'action_inserted', v_inserted_action,
    'worker_id', p_worker_id
  );
exception
  when others then
    update serve.decision_queue
    set status = 'failed', last_error = left(sqlerrm, 2000), updated_at = now()
    where job_id = p_job_id;
    return jsonb_build_object('status', 'failed', 'job_id', p_job_id, 'error', left(sqlerrm, 2000));
end;
$$;

create or replace function serve.run_decision_worker_tick_v1(
  p_worker_id text,
  p_worker_type text default 'decision-worker',
  p_worker_version text default 'v1',
  p_top_n int default 3,
  p_max_attempts int default 5
)
returns jsonb
language plpgsql
security definer
set search_path = serve, feat, raw, public
as $$
declare
  v_job serve.decision_queue;
begin
  perform serve.upsert_worker_status_v1(p_worker_id, p_worker_type, p_worker_version, jsonb_build_object('last_tick', now()));
  v_job := serve.claim_decision_job_v1(p_worker_id, p_max_attempts);
  if v_job.job_id is null then
    return jsonb_build_object('status', 'idle', 'worker_id', p_worker_id);
  end if;
  return serve.process_decision_job_v1(v_job.job_id, p_worker_id, 'heuristic', p_worker_version, p_top_n);
end;
$$;

create or replace function serve.apply_decision_v1(
  p_decision_id text,
  p_actor text default 'manual'
)
returns jsonb
language plpgsql
security definer
set search_path = serve, raw, audit, public
as $$
declare
  v_decision serve.decision_log;
  v_payload jsonb;
  v_event_id text;
  v_inserted boolean := false;
begin
  select * into v_decision from serve.decision_log where decision_id = p_decision_id;
  if not found then
    return jsonb_build_object('status', 'not_found', 'decision_id', p_decision_id);
  end if;

  v_payload := jsonb_build_object(
    'decision_id', v_decision.decision_id,
    'decision_type', v_decision.decision_type,
    'manual_apply', true,
    'actor', coalesce(nullif(btrim(p_actor), ''), 'manual')
  );

  v_event_id := raw.compute_event_id(v_decision.tenant_id, 'serve.apply_decision_v1', v_decision.decision_id, 'action_event', now(), v_payload);

  insert into raw.action_events (
    event_id, decision_id, tenant_id, entity_type, entity_id, action_type,
    payload, source, source_event_id, created_at
  )
  values (
    v_event_id,
    v_decision.decision_id,
    v_decision.tenant_id,
    v_decision.entity_type,
    v_decision.entity_id,
    v_decision.decision_type,
    v_payload,
    'serve.apply_decision_v1',
    v_decision.decision_id,
    now()
  )
  on conflict do nothing;
  v_inserted := found;

  perform audit.log_admin_event(
    coalesce(nullif(btrim(p_actor), ''), 'manual'),
    'apply_decision',
    'raw.action_events',
    jsonb_build_object('decision_id', p_decision_id, 'inserted', v_inserted, 'event_id', v_event_id)
  );

  return jsonb_build_object(
    'status', case when v_inserted then 'applied' else 'already_applied' end,
    'decision_id', p_decision_id,
    'event_id', v_event_id,
    'inserted', v_inserted
  );
end;
$$;

create or replace function feat.record_decision_outcome_v1(
  p_decision_id text,
  p_result_metric numeric,
  p_baseline_metric numeric default null,
  p_window text default '24h',
  p_confidence_interval jsonb default null,
  p_measured_at timestamptz default now()
)
returns feat.decision_outcomes
language plpgsql
security definer
set search_path = feat, serve, public
as $$
declare
  v_decision serve.decision_log;
  v_baseline numeric;
  v_row feat.decision_outcomes;
begin
  select * into v_decision from serve.decision_log where decision_id = p_decision_id;
  if not found then
    raise exception 'decision_id % not found in serve.decision_log', p_decision_id;
  end if;

  v_baseline := coalesce(p_baseline_metric, (v_decision.features_snapshot ->> 'roas')::numeric, 0);

  insert into feat.decision_outcomes (
    decision_id, tenant_id, entity_type, entity_id, decision_window,
    baseline_metric, result_metric, delta_metric, confidence_interval, measured_at
  )
  values (
    v_decision.decision_id,
    v_decision.tenant_id,
    v_decision.entity_type,
    v_decision.entity_id,
    coalesce(nullif(btrim(p_window), ''), '24h'),
    v_baseline,
    p_result_metric,
    p_result_metric - v_baseline,
    p_confidence_interval,
    coalesce(p_measured_at, now())
  )
  on conflict (decision_id, decision_window)
  do update
  set
    baseline_metric = excluded.baseline_metric,
    result_metric = excluded.result_metric,
    delta_metric = excluded.delta_metric,
    confidence_interval = excluded.confidence_interval,
    measured_at = excluded.measured_at,
    created_at = now()
  returning * into v_row;

  return v_row;
end;
$$;

create or replace function serve.get_stale_workers_v1(
  p_stale_after interval default interval '2 minutes'
)
returns table (
  worker_id text,
  worker_type text,
  version text,
  last_heartbeat timestamptz,
  seconds_since_heartbeat numeric
)
language sql
security definer
set search_path = serve, public
as $$
  select
    ws.worker_id,
    ws.worker_type,
    ws.version,
    ws.last_heartbeat,
    extract(epoch from (now() - ws.last_heartbeat)) as seconds_since_heartbeat
  from serve.worker_status ws
  where ws.last_heartbeat < now() - p_stale_after
  order by ws.last_heartbeat asc;
$$;

create or replace function public.run_decision_worker_tick_v1(
  p_worker_id text,
  p_worker_type text default 'decision-worker',
  p_worker_version text default 'v1',
  p_top_n int default 3,
  p_max_attempts int default 5
)
returns jsonb
language sql
security definer
set search_path = serve, public
as $$
  select serve.run_decision_worker_tick_v1(p_worker_id, p_worker_type, p_worker_version, p_top_n, p_max_attempts);
$$;

create or replace function public.apply_decision_v1(
  p_decision_id text,
  p_actor text default 'manual'
)
returns jsonb
language sql
security definer
set search_path = serve, public
as $$ select serve.apply_decision_v1(p_decision_id, p_actor); $$;

create or replace function public.record_decision_outcome_v1(
  p_decision_id text,
  p_result_metric numeric,
  p_baseline_metric numeric default null,
  p_window text default '24h',
  p_confidence_interval jsonb default null,
  p_measured_at timestamptz default now()
)
returns feat.decision_outcomes
language sql
security definer
set search_path = feat, serve, public
as $$
  select feat.record_decision_outcome_v1(
    p_decision_id,
    p_result_metric,
    p_baseline_metric,
    p_window,
    p_confidence_interval,
    p_measured_at
  );
$$;

commit;
