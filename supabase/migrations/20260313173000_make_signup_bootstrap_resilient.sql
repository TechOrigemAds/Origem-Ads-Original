begin;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_tenant_id uuid;
begin
  begin
    if to_regprocedure('public.create_tenant_for_user(uuid,text)') is not null then
      select public.create_tenant_for_user(new.id, new.email)
      into v_tenant_id;
    end if;
  exception
    when others then
      v_tenant_id := null;
  end;

  begin
    if to_regclass('public.users_profile') is not null then
      insert into public.users_profile (
        user_id,
        tenant_id,
        email,
        full_name,
        avatar_url,
        created_at,
        updated_at
      )
      values (
        new.id,
        v_tenant_id,
        new.email,
        coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
        new.raw_user_meta_data ->> 'avatar_url',
        timezone('utc', now()),
        timezone('utc', now())
      )
      on conflict (user_id) do update
      set
        tenant_id = coalesce(excluded.tenant_id, public.users_profile.tenant_id),
        email = excluded.email,
        full_name = coalesce(excluded.full_name, public.users_profile.full_name),
        avatar_url = coalesce(excluded.avatar_url, public.users_profile.avatar_url),
        updated_at = timezone('utc', now());
    end if;
  exception
    when others then
      null;
  end;

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public;
grant execute on function public.handle_new_user() to service_role;

create or replace function public.get_user_tenant()
returns uuid
language plpgsql
stable
security definer
set search_path = public, pg_catalog
as $$
declare
  v_tenant_id uuid;
  v_email text;
  v_user_id uuid;
begin
  v_user_id := auth.uid();

  if v_user_id is null then
    return null;
  end if;

  select up.tenant_id
  into v_tenant_id
  from public.users_profile up
  where up.user_id = v_user_id
  limit 1;

  if v_tenant_id is not null then
    return v_tenant_id;
  end if;

  select t.id
  into v_tenant_id
  from public.tenants t
  where t.owner_id = v_user_id
  order by t.created_at asc, t.id asc
  limit 1;

  if v_tenant_id is not null then
    return v_tenant_id;
  end if;

  if to_regclass('public.tenant_members') is not null then
    select tm.tenant_id
    into v_tenant_id
    from public.tenant_members tm
    where tm.user_id = v_user_id
    order by tm.is_default desc, tm.created_at asc, tm.tenant_id asc
    limit 1;
  end if;

  if v_tenant_id is not null then
    return v_tenant_id;
  end if;

  if to_regclass('public.user_tenants') is not null then
    select ut.tenant_id
    into v_tenant_id
    from public.user_tenants ut
    where ut.user_id = v_user_id
    order by ut.created_at asc, ut.tenant_id asc
    limit 1;
  end if;

  if v_tenant_id is not null then
    return v_tenant_id;
  end if;

  select au.email
  into v_email
  from auth.users au
  where au.id = v_user_id
  limit 1;

  if to_regprocedure('public.create_tenant_for_user(uuid,text)') is not null then
    begin
      select public.create_tenant_for_user(v_user_id, v_email)
      into v_tenant_id;
    exception
      when others then
        return null;
    end;
  end if;

  return v_tenant_id;
end;
$$;

revoke all on function public.get_user_tenant() from public;
grant execute on function public.get_user_tenant() to authenticated, service_role;

commit;
