begin;

-- E4D-7E: add explicit event correlation for internal.decision_jobs.
-- This migration is intentionally limited to schema/RPC correlation.
-- It does not change workers, receipt runtime, revenue, attribution, or radar.

alter table if exists internal.decision_jobs
  add column if not exists source_event_id text;

comment on column internal.decision_jobs.source_event_id is
  'Optional deterministic source event key for audit/checker/cleanup correlation; not a revenue, attribution, or radar source of truth.';

create index if not exists idx_decision_jobs_tenant_source_event_id
  on internal.decision_jobs (tenant_id, source_event_id)
  where source_event_id is not null;

-- The previous idx_decision_jobs_active_tenant enforced one active job per tenant
-- regardless of event correlation. Split active uniqueness so legacy null jobs keep
-- tenant-level behavior while correlated jobs are idempotent by tenant + source.
drop index if exists internal.idx_decision_jobs_active_tenant;

create unique index if not exists idx_decision_jobs_active_tenant
  on internal.decision_jobs (tenant_id)
  where source_event_id is null
    and status in ('pending', 'processing');

create unique index if not exists idx_decision_jobs_active_tenant_source_event
  on internal.decision_jobs (tenant_id, source_event_id)
  where source_event_id is not null
    and status in ('pending', 'processing');

-- Replace the legacy one-argument RPC with a two-argument signature whose second
-- argument defaults to null. This keeps enqueue_decision_job(p_tenant_id) callers
-- compatible while allowing future explicit correlation when separately wired.
drop function if exists public.enqueue_decision_job(uuid, text);
drop function if exists public.enqueue_decision_job(uuid);

create or replace function public.enqueue_decision_job(
  p_tenant_id uuid,
  p_source_event_id text default null
)
returns void
language plpgsql
security definer
set search_path = public, internal, pg_catalog
as $$
declare
  v_source_event_id text;
begin
  if p_tenant_id is null then
    raise exception 'p_tenant_id is required';
  end if;

  if to_regclass('internal.decision_jobs') is null then
    raise exception 'internal.decision_jobs table not found';
  end if;

  if p_source_event_id is null then
    v_source_event_id := null;
  else
    v_source_event_id := btrim(p_source_event_id);

    if v_source_event_id = '' or v_source_event_id <> p_source_event_id then
      raise exception 'p_source_event_id must be null or trimmed non-empty text';
    end if;
  end if;

  if v_source_event_id is null then
    insert into internal.decision_jobs (
      tenant_id,
      status,
      created_at,
      updated_at,
      source_event_id
    )
    values (
      p_tenant_id,
      'pending',
      now(),
      now(),
      null
    )
    on conflict (tenant_id)
    where source_event_id is null
      and status in ('pending', 'processing')
    do update
      set updated_at = excluded.updated_at;

    return;
  end if;

  insert into internal.decision_jobs (
    tenant_id,
    status,
    created_at,
    updated_at,
    source_event_id
  )
  values (
    p_tenant_id,
    'pending',
    now(),
    now(),
    v_source_event_id
  )
  on conflict (tenant_id, source_event_id)
  where source_event_id is not null
    and status in ('pending', 'processing')
  do update
    set updated_at = excluded.updated_at;
end;
$$;

comment on function public.enqueue_decision_job(uuid, text) is
  'Queues or reuses a decision job by tenant, optionally correlated by deterministic source_event_id for audit/checker/cleanup only.';

revoke all on function public.enqueue_decision_job(uuid, text) from public;
grant execute on function public.enqueue_decision_job(uuid, text) to service_role;

commit;
