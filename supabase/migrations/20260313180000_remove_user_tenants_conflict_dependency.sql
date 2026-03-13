begin;

create or replace function public.create_tenant_for_user(
  p_user_id uuid,
  p_email text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_tenant_id uuid;
  v_tenant_name text;
begin
  if p_user_id is null then
    raise exception 'p_user_id is required';
  end if;

  select tm.tenant_id
  into v_tenant_id
  from public.tenant_members tm
  where tm.user_id = p_user_id
  order by tm.is_default desc, tm.created_at asc, tm.tenant_id asc
  limit 1;

  if v_tenant_id is null and to_regclass('public.users_profile') is not null then
    select up.tenant_id
    into v_tenant_id
    from public.users_profile up
    where up.user_id = p_user_id
      and up.tenant_id is not null
    limit 1;
  end if;

  if v_tenant_id is null then
    select t.id
    into v_tenant_id
    from public.tenants t
    where t.owner_id = p_user_id
    order by t.created_at asc, t.id asc
    limit 1;
  end if;

  if v_tenant_id is null and to_regclass('public.user_tenants') is not null then
    select ut.tenant_id
    into v_tenant_id
    from public.user_tenants ut
    where ut.user_id = p_user_id
    order by ut.created_at asc, ut.tenant_id asc
    limit 1;
  end if;

  v_tenant_name := coalesce(nullif(split_part(coalesce(p_email, ''), '@', 1), ''), 'workspace');

  if v_tenant_id is null then
    insert into public.tenants (
      id,
      name,
      owner_id,
      platform,
      webhook_secret,
      attribution_window_days,
      created_at
    )
    values (
      gen_random_uuid(),
      v_tenant_name,
      p_user_id,
      'shopify',
      md5(random()::text || clock_timestamp()::text),
      7,
      now()
    )
    returning id into v_tenant_id;
  else
    update public.tenants
    set
      owner_id = coalesce(owner_id, p_user_id),
      name = coalesce(nullif(name, ''), v_tenant_name),
      platform = coalesce(nullif(platform, ''), 'shopify'),
      webhook_secret = coalesce(nullif(webhook_secret, ''), md5(random()::text || clock_timestamp()::text)),
      attribution_window_days = case
        when attribution_window_days is null or attribution_window_days <= 0 then 7
        else attribution_window_days
      end
    where id = v_tenant_id;
  end if;

  update public.tenant_members
  set
    tenant_id = v_tenant_id,
    role = 'owner',
    is_default = true,
    created_at = coalesce(created_at, now())
  where user_id = p_user_id;

  if not found then
    insert into public.tenant_members (
      tenant_id,
      user_id,
      role,
      is_default,
      created_at
    )
    values (
      v_tenant_id,
      p_user_id,
      'owner',
      true,
      now()
    )
    on conflict (user_id)
    do update set
      tenant_id = excluded.tenant_id,
      role = excluded.role,
      is_default = true;
  end if;

  if to_regclass('public.user_tenants') is not null then
    delete from public.user_tenants
    where user_id = p_user_id
      and tenant_id <> v_tenant_id;

    if not exists (
      select 1
      from public.user_tenants ut
      where ut.user_id = p_user_id
        and ut.tenant_id = v_tenant_id
    ) then
      insert into public.user_tenants (
        user_id,
        tenant_id,
        created_at
      )
      values (
        p_user_id,
        v_tenant_id,
        now()
      );
    end if;
  end if;

  if to_regclass('public.users_profile') is not null then
    update public.users_profile
    set
      tenant_id = v_tenant_id,
      updated_at = timezone('utc', now())
    where user_id = p_user_id
      and tenant_id is distinct from v_tenant_id;
  end if;

  return v_tenant_id;
end;
$$;

revoke all on function public.create_tenant_for_user(uuid, text) from public;
grant execute on function public.create_tenant_for_user(uuid, text) to authenticated, service_role;

create or replace function public.sync_tenant_members_to_user_tenants()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  if to_regclass('public.user_tenants') is null then
    return new;
  end if;

  if exists (
    select 1
    from public.user_tenants ut
    where ut.user_id = new.user_id
      and ut.tenant_id = new.tenant_id
  ) then
    return new;
  end if;

  insert into public.user_tenants (
    user_id,
    tenant_id,
    created_at
  )
  values (
    new.user_id,
    new.tenant_id,
    coalesce(new.created_at, now())
  );

  return new;
end;
$$;

revoke all on function public.sync_tenant_members_to_user_tenants() from public;
grant execute on function public.sync_tenant_members_to_user_tenants() to service_role;

commit;
