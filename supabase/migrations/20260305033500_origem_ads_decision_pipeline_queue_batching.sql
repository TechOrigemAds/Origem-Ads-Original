begin;
alter table if exists internal.decision_jobs
  add column if not exists attempts integer not null default 0,
  add column if not exists started_at timestamptz,
  add column if not exists finished_at timestamptz,
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists last_error text;
update internal.decision_jobs
set status = 'pending'
where status is null;
update internal.decision_jobs
set updated_at = coalesce(updated_at, created_at, now())
where updated_at is null;
do $$
begin
  if to_regclass('internal.decision_jobs') is null then
    return;
  end if;

  if exists (
    select 1
    from pg_constraint
    where conname = 'decision_jobs_status_check'
      and conrelid = 'internal.decision_jobs'::regclass
  ) then
    alter table internal.decision_jobs
      drop constraint decision_jobs_status_check;
  end if;

  alter table internal.decision_jobs
    add constraint decision_jobs_status_check
    check (status in ('pending', 'processing', 'done', 'failed'));
end
$$;
with ranked as (
  select
    id,
    row_number() over (
      partition by tenant_id
      order by created_at asc, id asc
    ) as rn
  from internal.decision_jobs
  where status in ('pending', 'processing')
)
delete from internal.decision_jobs dj
using ranked
where dj.id = ranked.id
  and ranked.rn > 1;
create index if not exists idx_decision_jobs_status_created_at
  on internal.decision_jobs (status, created_at);
create index if not exists idx_decision_jobs_tenant_status_created_at
  on internal.decision_jobs (tenant_id, status, created_at);
create unique index if not exists idx_decision_jobs_active_tenant
  on internal.decision_jobs (tenant_id)
  where status in ('pending', 'processing');
create or replace function public.enqueue_decision_job(p_tenant_id uuid)
returns void
language plpgsql
security definer
set search_path = public, internal, pg_catalog
as $$
begin
  if p_tenant_id is null then
    raise exception 'p_tenant_id is required';
  end if;

  if to_regclass('internal.decision_jobs') is null then
    raise exception 'internal.decision_jobs table not found';
  end if;

  insert into internal.decision_jobs (tenant_id, status, created_at, updated_at)
  values (p_tenant_id, 'pending', now(), now())
  on conflict (tenant_id)
  where status in ('pending', 'processing')
  do update
    set updated_at = excluded.updated_at;
end;
$$;
create or replace function public.get_pending_decision_jobs()
returns table (
  id uuid,
  tenant_id uuid,
  status text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public, internal, pg_catalog
as $$
begin
  if to_regclass('internal.decision_jobs') is null then
    return;
  end if;

  return query
  select dj.id, dj.tenant_id, dj.status, dj.created_at
  from internal.decision_jobs dj
  where dj.status = 'pending'
  order by dj.created_at asc;
end;
$$;
create or replace function public.claim_pending_decision_jobs(p_limit integer default 50)
returns table (
  id uuid,
  tenant_id uuid,
  status text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public, internal, pg_catalog
as $$
declare
  v_limit integer;
begin
  if to_regclass('internal.decision_jobs') is null then
    return;
  end if;

  v_limit := greatest(1, least(coalesce(p_limit, 50), 1000));

  update internal.decision_jobs
  set
    status = 'pending',
    started_at = null,
    updated_at = now(),
    last_error = coalesce(last_error, 'stale_processing_requeued')
  where status = 'processing'
    and started_at is not null
    and started_at < (now() - interval '15 minutes');

  return query
  with to_claim as (
    select dj.id
    from internal.decision_jobs dj
    where dj.status = 'pending'
    order by dj.created_at asc
    limit v_limit
    for update skip locked
  ),
  updated as (
    update internal.decision_jobs dj
    set
      status = 'processing',
      attempts = coalesce(dj.attempts, 0) + 1,
      started_at = now(),
      finished_at = null,
      updated_at = now(),
      last_error = null
    from to_claim
    where dj.id = to_claim.id
    returning dj.id, dj.tenant_id, dj.status, dj.created_at
  )
  select updated.id, updated.tenant_id, updated.status, updated.created_at
  from updated
  order by updated.created_at asc;
end;
$$;
create or replace function public.mark_decision_job_done(p_job_id uuid)
returns void
language plpgsql
security definer
set search_path = public, internal, pg_catalog
as $$
begin
  if p_job_id is null then
    return;
  end if;

  if to_regclass('internal.decision_jobs') is null then
    return;
  end if;

  update internal.decision_jobs
  set
    status = 'done',
    finished_at = now(),
    updated_at = now(),
    last_error = null
  where id = p_job_id;
end;
$$;
create or replace function public.mark_decision_job_failed(
  p_job_id uuid,
  p_error text default null
)
returns void
language plpgsql
security definer
set search_path = public, internal, pg_catalog
as $$
begin
  if p_job_id is null then
    return;
  end if;

  if to_regclass('internal.decision_jobs') is null then
    return;
  end if;

  update internal.decision_jobs
  set
    status = 'failed',
    finished_at = now(),
    updated_at = now(),
    last_error = left(coalesce(p_error, 'decision pipeline failed'), 500)
  where id = p_job_id;
end;
$$;
delete from internal.decision_jobs
where status in ('done', 'failed')
  and coalesce(finished_at, updated_at, created_at) < (now() - interval '14 days');
revoke all on function public.enqueue_decision_job(uuid) from public;
revoke all on function public.get_pending_decision_jobs() from public;
revoke all on function public.claim_pending_decision_jobs(integer) from public;
revoke all on function public.mark_decision_job_done(uuid) from public;
revoke all on function public.mark_decision_job_failed(uuid, text) from public;
grant execute on function public.enqueue_decision_job(uuid) to service_role;
grant execute on function public.get_pending_decision_jobs() to service_role;
grant execute on function public.claim_pending_decision_jobs(integer) to service_role;
grant execute on function public.mark_decision_job_done(uuid) to service_role;
grant execute on function public.mark_decision_job_failed(uuid, text) to service_role;
commit;
