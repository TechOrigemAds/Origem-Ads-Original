begin;

create or replace function public.dismiss_dashboard_handoff()
returns void
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_tenant uuid;
begin
  v_tenant := public.get_user_tenant();

  if v_tenant is null then
    raise exception 'tenant_not_found';
  end if;

  update public.dashboard_handoffs
  set handoff_dismissed_at = now(),
      updated_at = now()
  where tenant_id = v_tenant;
end;
$$;

revoke all on function public.dismiss_dashboard_handoff() from public;
grant execute on function public.dismiss_dashboard_handoff() to authenticated, service_role;

commit;
