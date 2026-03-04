begin;

-- Utility 1: list backend cron jobs through an RPC-safe function
create or replace function public.get_backend_cron_jobs()
returns table (
  jobname text,
  schedule text,
  active boolean
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (select 1 from pg_namespace where nspname = 'cron') then
    return query
    select
      j.jobname::text,
      j.schedule::text,
      j.active
    from cron.job j
    where j.jobname in (
      'origem-ads-refresh-analytics-5m',
      'origem-ads-process-decisions-5m'
    )
    order by j.jobname;
  end if;

  return;
exception
  when undefined_table then
    return;
end;
$$;

-- Utility 2: performance probe for dashboard_cache using EXPLAIN ANALYZE
create or replace function public.dashboard_cache_perf_probe(p_tenant_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_plan jsonb;
begin
  execute format(
    'explain (analyze, buffers, format json) select * from public.dashboard_cache where tenant_id = %L::uuid',
    p_tenant_id::text
  )
  into v_plan;

  return v_plan;
end;
$$;

revoke all on function public.get_backend_cron_jobs() from public;
revoke all on function public.dashboard_cache_perf_probe(uuid) from public;
grant execute on function public.get_backend_cron_jobs() to service_role;
grant execute on function public.dashboard_cache_perf_probe(uuid) to service_role;

commit;
