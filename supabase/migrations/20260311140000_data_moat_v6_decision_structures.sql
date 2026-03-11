begin;

create table if not exists serve.model_registry (
  id uuid primary key default gen_random_uuid(),
  model_name text not null,
  version text not null,
  training_dataset text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (model_name, version)
);

create table if not exists serve.decision_log (
  decision_id text primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  entity_type text not null,
  entity_id text not null,
  decision_type text not null,
  decision_window text not null,
  window_start timestamptz not null,
  window_end timestamptz not null,
  confidence numeric(6,4) not null default 0.5,
  feature_set text not null,
  feature_version int not null,
  feature_vector_id uuid,
  features_snapshot jsonb not null default '{}'::jsonb,
  model_name text not null,
  model_version text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (tenant_id, entity_type, entity_id, decision_type, decision_window, window_start, window_end)
);

create trigger trg_serve_decision_log_append_only
before update or delete on serve.decision_log
for each row execute function raw.tg_append_only_guard();

create table if not exists serve.decision_queue (
  job_id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  entity_type text not null,
  entity_id text not null,
  decision_type text,
  decision_window text not null,
  window_start timestamptz not null,
  window_end timestamptz not null,
  status text not null default 'pending' check (status in ('pending', 'processing', 'done', 'failed')),
  attempts int not null default 0,
  last_error text,
  locked_by text,
  locked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, entity_type, entity_id, decision_window, window_start, window_end)
);

create index if not exists idx_serve_decision_queue_status_created_at
  on serve.decision_queue (status, created_at);

create trigger trg_serve_decision_queue_updated_at
before update on serve.decision_queue
for each row execute function serve.tg_set_updated_at();

create table if not exists serve.worker_status (
  worker_id text primary key,
  worker_type text not null,
  version text not null,
  last_heartbeat timestamptz not null default now(),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_serve_worker_status_updated_at
before update on serve.worker_status
for each row execute function serve.tg_set_updated_at();

create table if not exists feat.decision_outcomes (
  id uuid primary key default gen_random_uuid(),
  decision_id text not null references serve.decision_log(decision_id) on delete cascade,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  entity_type text not null,
  entity_id text not null,
  decision_window text not null,
  baseline_metric numeric,
  result_metric numeric,
  delta_metric numeric,
  confidence_interval jsonb,
  measured_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (decision_id, decision_window)
);

create table if not exists feat.counterfactual_dataset (
  counterfactual_id uuid primary key default gen_random_uuid(),
  decision_id text not null references serve.decision_log(decision_id) on delete cascade,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  entity_type text not null,
  entity_id text not null,
  action_type text not null,
  predicted_outcome numeric not null,
  confidence numeric(6,4) not null default 0.5,
  feature_vector_id uuid,
  alternative_rank smallint not null check (alternative_rank >= 1 and alternative_rank <= 10),
  created_at timestamptz not null default now(),
  unique (decision_id, action_type)
);

create index if not exists idx_feat_counterfactual_decision_rank
  on feat.counterfactual_dataset (decision_id, alternative_rank);

create or replace view serve.decision_inputs as
with latest_vectors as (
  select
    fv.tenant_id,
    fv.entity_type,
    fv.entity_id,
    fv.feature_set,
    fv.version as feature_version,
    fv.feature_vector_id,
    fv.vector,
    fv.computed_at,
    row_number() over (
      partition by fv.tenant_id, fv.entity_type, fv.entity_id, fv.feature_set
      order by fv.computed_at desc
    ) as rn
  from feat.feature_vectors fv
  join feat.feature_versions fver
    on fver.feature_set = fv.feature_set
   and fver.version = fv.version
   and fver.is_active
)
select
  lv.tenant_id,
  lv.entity_type,
  lv.entity_id,
  lv.computed_at as "timestamp",
  coalesce((lv.vector ->> 'ctr')::numeric, 0) as ctr,
  coalesce((lv.vector ->> 'cpa')::numeric, 0) as cpa,
  coalesce((lv.vector ->> 'roas')::numeric, 0) as roas,
  coalesce((lv.vector ->> 'conversion_rate')::numeric, 0) as conversion_rate,
  coalesce((lv.vector ->> 'spend_velocity')::numeric, 0) as spend_velocity,
  coalesce((lv.vector ->> 'confidence_score')::numeric, 0.5) as confidence_score,
  lv.feature_set,
  lv.feature_version,
  lv.feature_vector_id,
  lv.vector
from latest_vectors lv
where lv.rn = 1;

create or replace function serve.score_decision_option(
  p_action text,
  p_ctr numeric,
  p_cpa numeric,
  p_roas numeric,
  p_conversion_rate numeric,
  p_spend_velocity numeric,
  p_confidence numeric
)
returns numeric
language plpgsql
immutable
as $$
begin
  case lower(p_action)
    when 'budget_up' then
      return (coalesce(p_roas, 0) * 0.70)
           + (coalesce(p_conversion_rate, 0) * 10)
           + (coalesce(p_ctr, 0) * 5)
           - (coalesce(p_cpa, 0) * 0.02);
    when 'budget_down' then
      return (coalesce(p_cpa, 0) * 0.03)
           - (coalesce(p_roas, 0) * 0.20)
           + (coalesce(p_spend_velocity, 0) * 0.10);
    when 'creative_rotate' then
      return (1 - coalesce(p_ctr, 0)) * 5 + (coalesce(p_cpa, 0) * 0.01);
    when 'audience_expand' then
      return (coalesce(p_conversion_rate, 0) * 8)
           + (coalesce(p_roas, 0) * 0.10)
           - (coalesce(p_cpa, 0) * 0.01);
    when 'campaign_pause' then
      return (case when coalesce(p_roas, 0) < 1 then 10 else 0 end)
           + (coalesce(p_cpa, 0) * 0.03)
           - (coalesce(p_ctr, 0) * 2);
    else
      return 0;
  end case;
end;
$$;

create or replace function serve.upsert_worker_status_v1(
  p_worker_id text,
  p_worker_type text,
  p_version text,
  p_metadata jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = serve, public
as $$
begin
  insert into serve.worker_status (worker_id, worker_type, version, last_heartbeat, metadata)
  values (p_worker_id, p_worker_type, p_version, now(), coalesce(p_metadata, '{}'::jsonb))
  on conflict (worker_id)
  do update set
    worker_type = excluded.worker_type,
    version = excluded.version,
    last_heartbeat = excluded.last_heartbeat,
    metadata = excluded.metadata,
    updated_at = now();
end;
$$;

create or replace function serve.enqueue_decisions_v1(
  p_tenant_id uuid default null,
  p_window text default '24h',
  p_limit int default 1000
)
returns int
language plpgsql
security definer
set search_path = serve, feat, public
as $$
declare
  v_window interval := serve.window_to_interval(p_window);
  v_inserted int := 0;
begin
  with candidates as (
    select
      di.tenant_id,
      di.entity_type,
      di.entity_id,
      p_window as decision_window,
      now() - v_window as window_start,
      now() as window_end
    from serve.decision_inputs di
    where (p_tenant_id is null or di.tenant_id = p_tenant_id)
    order by di."timestamp" desc
    limit greatest(coalesce(p_limit, 1000), 1)
  ), ins as (
    insert into serve.decision_queue (
      tenant_id,
      entity_type,
      entity_id,
      decision_window,
      window_start,
      window_end,
      status
    )
    select
      c.tenant_id,
      c.entity_type,
      c.entity_id,
      c.decision_window,
      c.window_start,
      c.window_end,
      'pending'
    from candidates c
    on conflict (tenant_id, entity_type, entity_id, decision_window, window_start, window_end)
    do nothing
    returning 1
  )
  select count(*) into v_inserted from ins;

  return v_inserted;
end;
$$;

create or replace function serve.claim_decision_job_v1(
  p_worker_id text,
  p_max_attempts int default 5
)
returns serve.decision_queue
language plpgsql
security definer
set search_path = serve, public
as $$
declare
  v_job serve.decision_queue;
begin
  with candidate as (
    select q.job_id
    from serve.decision_queue q
    where q.status in ('pending', 'failed')
      and q.attempts < greatest(coalesce(p_max_attempts, 5), 1)
    order by q.created_at asc
    for update skip locked
    limit 1
  ), upd as (
    update serve.decision_queue q
    set
      status = 'processing',
      attempts = q.attempts + 1,
      locked_by = p_worker_id,
      locked_at = now(),
      updated_at = now()
    from candidate c
    where q.job_id = c.job_id
    returning q.*
  )
  select * into v_job from upd;

  return v_job;
end;
$$;

create or replace function serve.get_decisions_v1(
  p_tenant_id uuid,
  p_window text default null,
  p_limit int default 100
)
returns table (
  decision_id text,
  tenant_id uuid,
  entity_type text,
  entity_id text,
  decision_type text,
  decision_window text,
  confidence numeric,
  feature_set text,
  feature_version int,
  model_name text,
  model_version text,
  created_at timestamptz,
  metadata jsonb
)
language sql
security definer
set search_path = serve, public
as $$
  select
    d.decision_id,
    d.tenant_id,
    d.entity_type,
    d.entity_id,
    d.decision_type,
    d.decision_window,
    d.confidence,
    d.feature_set,
    d.feature_version,
    d.model_name,
    d.model_version,
    d.created_at,
    d.metadata
  from serve.decision_log d
  where d.tenant_id = p_tenant_id
    and (p_window is null or d.decision_window = p_window)
  order by d.created_at desc
  limit greatest(coalesce(p_limit, 100), 1);
$$;

create or replace function public.enqueue_decisions_v1(
  p_tenant_id uuid default null,
  p_window text default '24h',
  p_limit int default 1000
)
returns int
language sql
security definer
set search_path = serve, public
as $$ select serve.enqueue_decisions_v1(p_tenant_id, p_window, p_limit); $$;

create or replace function public.get_decisions_v1(
  p_tenant_id uuid,
  p_window text default null,
  p_limit int default 100
)
returns table (
  decision_id text,
  tenant_id uuid,
  entity_type text,
  entity_id text,
  decision_type text,
  decision_window text,
  confidence numeric,
  feature_set text,
  feature_version int,
  model_name text,
  model_version text,
  created_at timestamptz,
  metadata jsonb
)
language sql
security definer
set search_path = serve, public
as $$ select * from serve.get_decisions_v1(p_tenant_id, p_window, p_limit); $$;

commit;
