begin;

-- =========================================================
-- BLOCO 3 — RLS EM TABELAS PÚBLICAS
-- - Move decision_jobs and user_tenants_backup to internal schema
-- - Keep whatsapp_clicks in public with tenant RLS
-- =========================================================

create schema if not exists internal;

do $$
begin
  if to_regclass('public.decision_jobs') is not null then
    execute 'alter table public.decision_jobs set schema internal';
  end if;

  if to_regclass('public.user_tenants_backup') is not null then
    execute 'alter table public.user_tenants_backup set schema internal';
  end if;

  if to_regclass('internal.decision_jobs') is not null then
    execute 'revoke all on table internal.decision_jobs from public';
    execute 'revoke all on table internal.decision_jobs from anon';
    execute 'revoke all on table internal.decision_jobs from authenticated';
    execute 'grant select, insert, update, delete on table internal.decision_jobs to service_role';
  end if;

  if to_regclass('internal.user_tenants_backup') is not null then
    execute 'revoke all on table internal.user_tenants_backup from public';
    execute 'revoke all on table internal.user_tenants_backup from anon';
    execute 'revoke all on table internal.user_tenants_backup from authenticated';
    execute 'grant select, insert, update, delete on table internal.user_tenants_backup to service_role';
  end if;

  if to_regclass('public.whatsapp_clicks') is not null then
    execute 'alter table public.whatsapp_clicks enable row level security';
    execute 'alter table public.whatsapp_clicks force row level security';

    execute 'revoke all on table public.whatsapp_clicks from anon';
    execute 'grant select, insert, update, delete on table public.whatsapp_clicks to authenticated';

    execute 'drop policy if exists tenant_isolation_whatsapp on public.whatsapp_clicks';

    if exists (
      select 1
      from information_schema.columns
      where table_schema = 'public'
        and table_name = 'whatsapp_clicks'
        and column_name = 'tenant_id'
    ) then
      execute $policy$
        create policy tenant_isolation_whatsapp
        on public.whatsapp_clicks
        for all
        using (tenant_id = public.get_current_tenant_id())
        with check (tenant_id = public.get_current_tenant_id())
      $policy$;
    else
      raise notice 'public.whatsapp_clicks exists but tenant_id column not found. Policy not created.';
    end if;
  end if;
end
$$;

create or replace function public.audit_block3_tables()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_whatsapp_rls boolean;
  v_whatsapp_force_rls boolean;
  v_whatsapp_policy_count integer;
begin
  if to_regclass('public.whatsapp_clicks') is not null then
    select c.relrowsecurity, c.relforcerowsecurity
    into v_whatsapp_rls, v_whatsapp_force_rls
    from pg_class c
    where c.oid = 'public.whatsapp_clicks'::regclass;

    select count(*)::int
    into v_whatsapp_policy_count
    from pg_policy p
    where p.polrelid = 'public.whatsapp_clicks'::regclass;
  else
    v_whatsapp_rls := null;
    v_whatsapp_force_rls := null;
    v_whatsapp_policy_count := null;
  end if;

  return jsonb_build_object(
    'decision_jobs_public_exists', to_regclass('public.decision_jobs') is not null,
    'decision_jobs_internal_exists', to_regclass('internal.decision_jobs') is not null,
    'user_tenants_backup_public_exists', to_regclass('public.user_tenants_backup') is not null,
    'user_tenants_backup_internal_exists', to_regclass('internal.user_tenants_backup') is not null,
    'whatsapp_clicks_exists', to_regclass('public.whatsapp_clicks') is not null,
    'whatsapp_clicks_rls_enabled', v_whatsapp_rls,
    'whatsapp_clicks_force_rls', v_whatsapp_force_rls,
    'whatsapp_clicks_policy_count', v_whatsapp_policy_count
  );
end;
$$;

revoke all on function public.audit_block3_tables() from public;
grant execute on function public.audit_block3_tables() to service_role;

commit;
