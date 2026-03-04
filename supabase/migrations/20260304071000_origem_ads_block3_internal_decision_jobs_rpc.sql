begin;

-- =========================================================
-- Block 3 follow-up: safe RPC wrappers for internal.decision_jobs
-- This avoids direct PostgREST access to internal schema tables.
-- =========================================================

create or replace function public.enqueue_decision_job(p_tenant_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  if p_tenant_id is null then
    raise exception 'p_tenant_id is required';
  end if;

  if to_regclass('internal.decision_jobs') is null then
    raise exception 'internal.decision_jobs table not found';
  end if;

  insert into internal.decision_jobs (tenant_id, status, created_at)
  values (p_tenant_id, 'pending', now());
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
set search_path = public, pg_catalog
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

create or replace function public.mark_decision_job_done(p_job_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  if p_job_id is null then
    return;
  end if;

  if to_regclass('internal.decision_jobs') is null then
    return;
  end if;

  update internal.decision_jobs
  set status = 'done'
  where id = p_job_id;
end;
$$;

revoke all on function public.enqueue_decision_job(uuid) from public;
revoke all on function public.get_pending_decision_jobs() from public;
revoke all on function public.mark_decision_job_done(uuid) from public;

grant execute on function public.enqueue_decision_job(uuid) to service_role;
grant execute on function public.get_pending_decision_jobs() to service_role;
grant execute on function public.mark_decision_job_done(uuid) to service_role;

commit;
