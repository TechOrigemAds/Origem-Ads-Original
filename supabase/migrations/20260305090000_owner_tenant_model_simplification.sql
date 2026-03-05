-- 20260305090000_owner_tenant_model_simplification.sql
-- Simplify tenant resolution for MVP by prioritizing owner/profile model.

begin;

alter table public.tenants
  add column if not exists owner_id uuid;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'tenants_owner_id_fkey'
      and conrelid = 'public.tenants'::regclass
  ) then
    alter table public.tenants
      add constraint tenants_owner_id_fkey
      foreign key (owner_id)
      references auth.users (id)
      on delete set null;
  end if;
exception
  when undefined_table then
    raise notice 'Skipping tenants_owner_id_fkey because dependencies are missing.';
end
$$;

create unique index if not exists idx_tenants_owner_id_unique
  on public.tenants (owner_id)
  where owner_id is not null;

alter table public.users_profile
  add column if not exists tenant_id uuid;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'users_profile_tenant_id_fkey'
      and conrelid = 'public.users_profile'::regclass
  ) then
    alter table public.users_profile
      add constraint users_profile_tenant_id_fkey
      foreign key (tenant_id)
      references public.tenants (id)
      on delete set null;
  end if;
exception
  when undefined_table then
    raise notice 'Skipping users_profile_tenant_id_fkey because dependencies are missing.';
end
$$;

create index if not exists idx_users_profile_tenant_id
  on public.users_profile (tenant_id);

-- Backfill tenants.owner_id using legacy membership tables.
do $$
begin
  if to_regclass('public.tenant_members') is not null then
    update public.tenants t
    set owner_id = src.user_id
    from (
      select distinct on (tm.tenant_id)
        tm.tenant_id,
        tm.user_id
      from public.tenant_members tm
      where tm.user_id is not null
      order by tm.tenant_id, tm.created_at asc, tm.user_id asc
    ) src
    where t.id = src.tenant_id
      and t.owner_id is null;
  end if;

  if to_regclass('public.user_tenants') is not null then
    update public.tenants t
    set owner_id = src.user_id
    from (
      select distinct on (ut.tenant_id)
        ut.tenant_id,
        ut.user_id
      from public.user_tenants ut
      where ut.user_id is not null
      order by ut.tenant_id, ut.created_at asc, ut.user_id asc
    ) src
    where t.id = src.tenant_id
      and t.owner_id is null;
  end if;
end
$$;

-- Backfill users_profile.tenant_id using owner and legacy memberships.
update public.users_profile up
set tenant_id = t.id
from public.tenants t
where up.tenant_id is null
  and t.owner_id = up.user_id;

do $$
begin
  if to_regclass('public.tenant_members') is not null then
    update public.users_profile up
    set tenant_id = src.tenant_id
    from (
      select distinct on (tm.user_id)
        tm.user_id,
        tm.tenant_id
      from public.tenant_members tm
      where tm.user_id is not null
      order by tm.user_id, tm.created_at asc, tm.tenant_id asc
    ) src
    where up.user_id = src.user_id
      and up.tenant_id is null;
  end if;

  if to_regclass('public.user_tenants') is not null then
    update public.users_profile up
    set tenant_id = src.tenant_id
    from (
      select distinct on (ut.user_id)
        ut.user_id,
        ut.tenant_id
      from public.user_tenants ut
      where ut.user_id is not null
      order by ut.user_id, ut.created_at asc, ut.tenant_id asc
    ) src
    where up.user_id = src.user_id
      and up.tenant_id is null;
  end if;
end
$$;

-- Ensure each profile has a tenant, creating one when required.
do $$
declare
  v_profile record;
  v_tenant_id uuid;
begin
  for v_profile in
    select up.user_id, up.email
    from public.users_profile up
    where up.tenant_id is null
  loop
    if to_regprocedure('public.create_tenant_for_user(uuid,text)') is not null then
      select public.create_tenant_for_user(v_profile.user_id, v_profile.email)
      into v_tenant_id;
    else
      insert into public.tenants (id, name, owner_id, created_at)
      values (
        gen_random_uuid(),
        coalesce(nullif(split_part(coalesce(v_profile.email, ''), '@', 1), ''), 'workspace'),
        v_profile.user_id,
        now()
      )
      returning id into v_tenant_id;
    end if;

    update public.users_profile
    set
      tenant_id = v_tenant_id,
      updated_at = timezone('utc', now())
    where user_id = v_profile.user_id
      and tenant_id is null;

    update public.tenants
    set owner_id = coalesce(owner_id, v_profile.user_id)
    where id = v_tenant_id;
  end loop;
end
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_tenant_id uuid;
begin
  if to_regprocedure('public.create_tenant_for_user(uuid,text)') is not null then
    select public.create_tenant_for_user(new.id, new.email)
    into v_tenant_id;
  else
    insert into public.tenants (id, name, owner_id, created_at)
    values (
      gen_random_uuid(),
      coalesce(nullif(split_part(coalesce(new.email, ''), '@', 1), ''), 'workspace'),
      new.id,
      now()
    )
    returning id into v_tenant_id;
  end if;

  if v_tenant_id is not null then
    update public.tenants
    set owner_id = coalesce(owner_id, new.id)
    where id = v_tenant_id;
  end if;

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
begin
  select up.tenant_id
  into v_tenant_id
  from public.users_profile up
  where up.user_id = auth.uid()
  limit 1;

  if v_tenant_id is not null then
    return v_tenant_id;
  end if;

  select t.id
  into v_tenant_id
  from public.tenants t
  where t.owner_id = auth.uid()
  order by t.created_at asc, t.id asc
  limit 1;

  if v_tenant_id is not null then
    return v_tenant_id;
  end if;

  if to_regclass('public.tenant_members') is not null then
    select tm.tenant_id
    into v_tenant_id
    from public.tenant_members tm
    where tm.user_id = auth.uid()
    order by tm.created_at asc, tm.tenant_id asc
    limit 1;
  end if;

  if v_tenant_id is not null then
    return v_tenant_id;
  end if;

  if to_regclass('public.user_tenants') is not null then
    select ut.tenant_id
    into v_tenant_id
    from public.user_tenants ut
    where ut.user_id = auth.uid()
    order by ut.created_at asc, ut.tenant_id asc
    limit 1;
  end if;

  return v_tenant_id;
end;
$$;

revoke all on function public.get_user_tenant() from public;
grant execute on function public.get_user_tenant() to authenticated, service_role;

create or replace function public.is_tenant_member(p_tenant_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public, pg_catalog
as $$
begin
  if p_tenant_id is null then
    return false;
  end if;

  if exists (
    select 1
    from public.users_profile up
    where up.user_id = auth.uid()
      and up.tenant_id = p_tenant_id
  ) then
    return true;
  end if;

  if exists (
    select 1
    from public.tenants t
    where t.id = p_tenant_id
      and t.owner_id = auth.uid()
  ) then
    return true;
  end if;

  if to_regclass('public.tenant_members') is not null and exists (
    select 1
    from public.tenant_members tm
    where tm.tenant_id = p_tenant_id
      and tm.user_id = auth.uid()
  ) then
    return true;
  end if;

  if to_regclass('public.user_tenants') is not null and exists (
    select 1
    from public.user_tenants ut
    where ut.tenant_id = p_tenant_id
      and ut.user_id = auth.uid()
  ) then
    return true;
  end if;

  return false;
end;
$$;

revoke all on function public.is_tenant_member(uuid) from public;
grant execute on function public.is_tenant_member(uuid) to authenticated, service_role;

-- Align ad_accounts with simplified owner model while keeping backward compatibility.
alter table public.ad_accounts
  add column if not exists platform text,
  add column if not exists account_id text,
  add column if not exists access_token text;

update public.ad_accounts
set
  platform = coalesce(platform, provider, 'meta'),
  account_id = coalesce(account_id, external_account_id),
  account_name = coalesce(nullif(account_name, ''), 'placeholder')
where platform is null
   or account_id is null
   or account_name is null
   or account_name = '';

alter table public.ad_accounts
  alter column account_name set default 'placeholder',
  alter column account_name set not null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'ad_accounts_platform_check'
      and conrelid = 'public.ad_accounts'::regclass
  ) then
    alter table public.ad_accounts
      add constraint ad_accounts_platform_check
      check (platform in ('meta', 'google'));
  end if;
end
$$;

create unique index if not exists idx_ad_accounts_tenant_platform
  on public.ad_accounts (tenant_id, platform);

drop policy if exists ad_accounts_select_tenant_members on public.ad_accounts;
drop policy if exists ad_accounts_insert_tenant_members on public.ad_accounts;
drop policy if exists ad_accounts_update_tenant_members on public.ad_accounts;

drop policy if exists ad_accounts_select_owner_profile on public.ad_accounts;
create policy ad_accounts_select_owner_profile
on public.ad_accounts
for select
to authenticated
using (
  exists (
    select 1
    from public.users_profile up
    where up.user_id = auth.uid()
      and up.tenant_id = ad_accounts.tenant_id
  )
);

drop policy if exists ad_accounts_insert_owner_profile on public.ad_accounts;
create policy ad_accounts_insert_owner_profile
on public.ad_accounts
for insert
to authenticated
with check (
  exists (
    select 1
    from public.users_profile up
    where up.user_id = auth.uid()
      and up.tenant_id = ad_accounts.tenant_id
  )
);

drop policy if exists ad_accounts_update_owner_profile on public.ad_accounts;
create policy ad_accounts_update_owner_profile
on public.ad_accounts
for update
to authenticated
using (
  exists (
    select 1
    from public.users_profile up
    where up.user_id = auth.uid()
      and up.tenant_id = ad_accounts.tenant_id
  )
)
with check (
  exists (
    select 1
    from public.users_profile up
    where up.user_id = auth.uid()
      and up.tenant_id = ad_accounts.tenant_id
  )
);

commit;
