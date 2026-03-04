begin;

-- =========================================================
-- BLOCO 2 — Fixar search_path em funções do schema public
-- Padrão enterprise: public, pg_catalog
-- =========================================================

do $$
declare
  v record;
begin
  for v in
    select
      n.nspname as schema_name,
      p.proname as function_name,
      pg_get_function_identity_arguments(p.oid) as identity_arguments
    from pg_proc p
    join pg_namespace n
      on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = any(array[
        'handle_new_user',
        'get_current_tenant_id',
        'set_tenant_id',
        'update_ad_metrics_daily',
        'refresh_ad_performance_cache',
        'process_ad_decisions_v3',
        'create_tenant_for_user',
        'bootstrap_dashboard',
        'mark_sale_status',
        'sync_ad_spend_date_columns',
        'sync_sales_amounts',
        'sync_ad_decisions_sales_alias',
        'refresh_ad_roas_mat',
        'get_user_tenant'
      ])
  loop
    execute format(
      'alter function %I.%I(%s) set search_path = public, pg_catalog',
      v.schema_name,
      v.function_name,
      v.identity_arguments
    );
  end loop;
end
$$;

create or replace function public.audit_public_functions_search_path()
returns table (
  schema_name text,
  function_name text,
  identity_arguments text,
  security_definer boolean,
  has_fixed_search_path boolean,
  proconfig text[]
)
language sql
security definer
set search_path = public, pg_catalog
as $$
  select
    n.nspname::text as schema_name,
    p.proname::text as function_name,
    pg_get_function_identity_arguments(p.oid)::text as identity_arguments,
    p.prosecdef as security_definer,
    coalesce(
      exists (
        select 1
        from unnest(p.proconfig) as cfg
        where lower(replace(cfg, ' ', '')) = 'search_path=public,pg_catalog'
      ),
      false
    ) as has_fixed_search_path,
    p.proconfig
  from pg_proc p
  join pg_namespace n
    on n.oid = p.pronamespace
  where n.nspname = 'public';
$$;

revoke all on function public.audit_public_functions_search_path() from public;
grant execute on function public.audit_public_functions_search_path() to service_role;

commit;
