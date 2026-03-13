begin;

create or replace function public.sync_user_tenants_to_tenant_members()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  -- tenant_members is the primary source of truth now. If the user already has
  -- a membership row, avoid re-inserting through the legacy mirror path.
  if exists (
    select 1
    from public.tenant_members tm
    where tm.user_id = new.user_id
  ) then
    return new;
  end if;

  insert into public.tenant_members (
    tenant_id,
    user_id,
    role,
    is_default,
    created_at
  )
  values (
    new.tenant_id,
    new.user_id,
    'owner',
    true,
    coalesce(new.created_at, now())
  )
  on conflict (tenant_id, user_id) do nothing;

  return new;
end;
$$;

revoke all on function public.sync_user_tenants_to_tenant_members() from public;
grant execute on function public.sync_user_tenants_to_tenant_members() to service_role;

commit;
