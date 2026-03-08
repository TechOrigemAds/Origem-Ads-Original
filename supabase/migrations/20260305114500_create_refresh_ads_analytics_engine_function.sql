-- 20260305114500_create_refresh_ads_analytics_engine_function.sql
-- Periodic-safe refresh entrypoint for analytics materialized views.

begin;

create or replace function public.refresh_ads_analytics_engine()
returns void
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_has_unique_index boolean;
begin
  -- Prevent overlapping scheduler executions.
  if not pg_try_advisory_xact_lock(hashtext('public.refresh_ads_analytics_engine')) then
    return;
  end if;

  select exists (
    select 1
    from pg_class mv
    join pg_namespace n
      on n.oid = mv.relnamespace
    join pg_index i
      on i.indrelid = mv.oid
    where n.nspname = 'public'
      and mv.relname = 'ad_performance_mv'
      and mv.relkind = 'm'
      and i.indisunique
      and i.indisvalid
      and i.indpred is null
  )
  into v_has_unique_index;

  if v_has_unique_index then
    refresh materialized view concurrently public.ad_performance_mv;
  else
    refresh materialized view public.ad_performance_mv;
  end if;
end;
$$;

revoke all on function public.refresh_ads_analytics_engine() from public;
grant execute on function public.refresh_ads_analytics_engine() to service_role;

commit;
