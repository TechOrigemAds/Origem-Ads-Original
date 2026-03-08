begin;

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Core tenant model
-- ---------------------------------------------------------------------------
create table if not exists public.tenants (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'workspace',
  created_at timestamptz not null default now()
);

alter table public.tenants
  add column if not exists name text,
  add column if not exists created_at timestamptz;

update public.tenants
set
  name = coalesce(nullif(name, ''), 'workspace'),
  created_at = coalesce(created_at, now())
where name is null
   or name = ''
   or created_at is null;

alter table public.tenants
  alter column name set default 'workspace',
  alter column name set not null,
  alter column created_at set default now(),
  alter column created_at set not null;

create table if not exists public.tenant_members (
  tenant_id uuid not null,
  user_id uuid not null,
  role text not null default 'owner',
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (tenant_id, user_id)
);

alter table public.tenant_members
  add column if not exists tenant_id uuid,
  add column if not exists user_id uuid,
  add column if not exists role text,
  add column if not exists is_default boolean,
  add column if not exists created_at timestamptz;

delete from public.tenant_members
where tenant_id is null
   or user_id is null;

update public.tenant_members
set
  role = case
    when lower(coalesce(role, '')) in ('owner', 'admin', 'member') then lower(role)
    else 'owner'
  end,
  is_default = coalesce(is_default, false),
  created_at = coalesce(created_at, now())
where role is null
   or role = ''
   or lower(role) not in ('owner', 'admin', 'member')
   or is_default is null
   or created_at is null;

alter table public.tenant_members
  alter column tenant_id set not null,
  alter column user_id set not null,
  alter column role set default 'owner',
  alter column role set not null,
  alter column is_default set default false,
  alter column is_default set not null,
  alter column created_at set default now(),
  alter column created_at set not null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'tenant_members_role_check'
      and conrelid = 'public.tenant_members'::regclass
  ) then
    alter table public.tenant_members
      add constraint tenant_members_role_check
      check (role in ('owner', 'admin', 'member'));
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'tenant_members_tenant_fk'
      and conrelid = 'public.tenant_members'::regclass
  ) then
    alter table public.tenant_members
      add constraint tenant_members_tenant_fk
      foreign key (tenant_id)
      references public.tenants (id)
      on delete cascade;
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'tenant_members_user_fk'
      and conrelid = 'public.tenant_members'::regclass
  ) then
    alter table public.tenant_members
      add constraint tenant_members_user_fk
      foreign key (user_id)
      references auth.users (id)
      on delete cascade;
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- Legacy backfill (user_tenants -> tenant_members)
-- ---------------------------------------------------------------------------
do $$
begin
  if to_regclass('public.user_tenants') is not null then
    insert into public.tenants (id, name, created_at)
    select
      ut.tenant_id,
      'workspace',
      coalesce(min(ut.created_at), now())
    from public.user_tenants ut
    left join public.tenants t
      on t.id = ut.tenant_id
    where ut.tenant_id is not null
      and t.id is null
    group by ut.tenant_id;

    insert into public.tenant_members (
      tenant_id,
      user_id,
      role,
      is_default,
      created_at
    )
    select
      src.tenant_id,
      src.user_id,
      'owner',
      src.rn = 1,
      src.created_at
    from (
      select
        ut.tenant_id,
        ut.user_id,
        coalesce(ut.created_at, now()) as created_at,
        row_number() over (
          partition by ut.user_id
          order by coalesce(ut.created_at, now()) asc, ut.tenant_id asc
        ) as rn
      from public.user_tenants ut
      where ut.tenant_id is not null
        and ut.user_id is not null
    ) src
    on conflict (tenant_id, user_id) do nothing;
  end if;
end
$$;

with ranked as (
  select
    ctid,
    row_number() over (
      partition by user_id
      order by is_default desc, created_at asc, tenant_id asc
    ) as rn
  from public.tenant_members
)
update public.tenant_members tm
set is_default = (ranked.rn = 1)
from ranked
where ranked.ctid = tm.ctid
  and tm.is_default is distinct from (ranked.rn = 1);

create index if not exists idx_tenant_members_user_id
  on public.tenant_members (user_id);

create unique index if not exists idx_tenant_members_user_default
  on public.tenant_members (user_id)
  where is_default = true;

-- ---------------------------------------------------------------------------
-- Tenant resolution function used by app
-- ---------------------------------------------------------------------------
create or replace function public.get_user_tenant()
returns uuid
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select tm.tenant_id
  from public.tenant_members tm
  where tm.user_id = auth.uid()
  order by tm.is_default desc, tm.created_at asc, tm.tenant_id asc
  limit 1;
$$;

revoke all on function public.get_user_tenant() from public;
grant execute on function public.get_user_tenant() to authenticated, service_role;

-- Keep tenant isolation helper aligned with tenant_members.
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
    from public.tenant_members tm
    where tm.tenant_id = p_tenant_id
      and tm.user_id = auth.uid()
  ) then
    return true;
  end if;

  if to_regclass('public.user_tenants') is not null then
    return exists (
      select 1
      from public.user_tenants ut
      where ut.tenant_id = p_tenant_id
        and ut.user_id = auth.uid()
    );
  end if;

  return false;
end;
$$;

revoke all on function public.is_tenant_member(uuid) from public;
grant execute on function public.is_tenant_member(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Signup bootstrap
-- ---------------------------------------------------------------------------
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

  if v_tenant_id is not null then
    return v_tenant_id;
  end if;

  v_tenant_name := nullif(split_part(coalesce(p_email, ''), '@', 1), '');

  if v_tenant_name is null then
    v_tenant_name := 'workspace';
  end if;

  insert into public.tenants (id, name, created_at)
  values (gen_random_uuid(), v_tenant_name, now())
  returning id into v_tenant_id;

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
  on conflict (tenant_id, user_id)
  do update set
    role = excluded.role,
    is_default = true;

  if to_regclass('public.user_tenants') is not null then
    insert into public.user_tenants (user_id, tenant_id, created_at)
    values (p_user_id, v_tenant_id, now())
    on conflict (user_id, tenant_id) do nothing;
  end if;

  return v_tenant_id;
end;
$$;

revoke all on function public.create_tenant_for_user(uuid, text) from public;
grant execute on function public.create_tenant_for_user(uuid, text) to authenticated, service_role;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  perform public.create_tenant_for_user(new.id, new.email);
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public;
grant execute on function public.handle_new_user() to service_role;

do $$
begin
  if to_regclass('auth.users') is null then
    return;
  end if;

  if exists (
    select 1
    from pg_trigger t
    join pg_class c on c.oid = t.tgrelid
    join pg_namespace n on n.oid = c.relnamespace
    where t.tgname = 'on_auth_user_created'
      and n.nspname = 'auth'
      and c.relname = 'users'
  ) then
    execute 'drop trigger on_auth_user_created on auth.users';
  end if;

  execute 'create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user()';
exception
  when undefined_table then
    raise notice 'auth.users not available, trigger bootstrap skipped';
end
$$;

-- Backfill bootstrap for existing users without membership.
do $$
declare
  v_user record;
begin
  if to_regclass('auth.users') is null then
    return;
  end if;

  for v_user in
    select au.id, au.email
    from auth.users au
    where not exists (
      select 1
      from public.tenant_members tm
      where tm.user_id = au.id
    )
  loop
    perform public.create_tenant_for_user(v_user.id, v_user.email);
  end loop;
end
$$;

-- ---------------------------------------------------------------------------
-- Legacy sync bridge (tenant_members <-> user_tenants)
-- ---------------------------------------------------------------------------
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

  insert into public.user_tenants (user_id, tenant_id, created_at)
  values (new.user_id, new.tenant_id, coalesce(new.created_at, now()))
  on conflict (user_id, tenant_id) do nothing;

  return new;
end;
$$;

revoke all on function public.sync_tenant_members_to_user_tenants() from public;
grant execute on function public.sync_tenant_members_to_user_tenants() to service_role;

drop trigger if exists trg_sync_tenant_members_to_user_tenants on public.tenant_members;
create trigger trg_sync_tenant_members_to_user_tenants
after insert on public.tenant_members
for each row
execute function public.sync_tenant_members_to_user_tenants();

create or replace function public.sync_user_tenants_to_tenant_members()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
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
    not exists (
      select 1
      from public.tenant_members tm
      where tm.user_id = new.user_id
    ),
    coalesce(new.created_at, now())
  )
  on conflict (tenant_id, user_id) do nothing;

  return new;
end;
$$;

revoke all on function public.sync_user_tenants_to_tenant_members() from public;
grant execute on function public.sync_user_tenants_to_tenant_members() to service_role;

do $$
begin
  if to_regclass('public.user_tenants') is null then
    return;
  end if;

  execute 'drop trigger if exists trg_sync_user_tenants_to_tenant_members on public.user_tenants';
  execute 'create trigger trg_sync_user_tenants_to_tenant_members after insert on public.user_tenants for each row execute function public.sync_user_tenants_to_tenant_members()';
end
$$;

-- ---------------------------------------------------------------------------
-- Security and grants for tenant_members
-- ---------------------------------------------------------------------------
alter table public.tenant_members enable row level security;
alter table public.tenant_members force row level security;

drop policy if exists tenant_members_select_self on public.tenant_members;
create policy tenant_members_select_self
on public.tenant_members
for select
to authenticated
using (user_id = auth.uid());

drop policy if exists tenant_members_service_role_all on public.tenant_members;
create policy tenant_members_service_role_all
on public.tenant_members
for all
to service_role
using (true)
with check (true);

revoke all on table public.tenant_members from public;
revoke all on table public.tenant_members from anon;
revoke all on table public.tenant_members from authenticated;
grant select on table public.tenant_members to authenticated;
grant select, insert, update, delete on table public.tenant_members to service_role;

commit;
