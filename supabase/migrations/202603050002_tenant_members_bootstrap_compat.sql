-- 202603050002_tenant_members_bootstrap_compat.sql
-- Bootstrap compatibility for public.tenant_members before 202603050003.
-- Non-destructive and idempotent for clean and existing environments.

begin;

create extension if not exists pgcrypto;

create table if not exists public.tenant_members (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  user_id uuid not null,
  role text not null default 'owner',
  created_at timestamptz not null default now(),
  is_default boolean not null default false
);

alter table public.tenant_members
  add column if not exists id uuid default gen_random_uuid(),
  add column if not exists tenant_id uuid,
  add column if not exists user_id uuid,
  add column if not exists role text,
  add column if not exists created_at timestamptz,
  add column if not exists is_default boolean;

update public.tenant_members
set
  id = coalesce(id, gen_random_uuid()),
  role = coalesce(nullif(role, ''), 'owner'),
  created_at = coalesce(created_at, now()),
  is_default = coalesce(is_default, false)
where id is null
   or role is null
   or role = ''
   or created_at is null
   or is_default is null;

alter table public.tenant_members
  alter column id set default gen_random_uuid(),
  alter column role set default 'owner',
  alter column created_at set default now(),
  alter column is_default set default false;

do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'tenant_members'
      and column_name = 'id'
  ) and not exists (
    select 1
    from public.tenant_members tm
    where tm.id is null
  ) then
    begin
      alter table public.tenant_members
        alter column id set not null;
    exception
      when others then
        raise notice 'Skipping tenant_members.id NOT NULL: %', sqlerrm;
    end;
  end if;

  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'tenant_members'
      and column_name = 'tenant_id'
  ) and not exists (
    select 1
    from public.tenant_members tm
    where tm.tenant_id is null
  ) then
    begin
      alter table public.tenant_members
        alter column tenant_id set not null;
    exception
      when others then
        raise notice 'Skipping tenant_members.tenant_id NOT NULL: %', sqlerrm;
    end;
  end if;

  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'tenant_members'
      and column_name = 'user_id'
  ) and not exists (
    select 1
    from public.tenant_members tm
    where tm.user_id is null
  ) then
    begin
      alter table public.tenant_members
        alter column user_id set not null;
    exception
      when others then
        raise notice 'Skipping tenant_members.user_id NOT NULL: %', sqlerrm;
    end;
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.tenant_members'::regclass
      and contype = 'p'
  ) then
    begin
      if not exists (
        select 1
        from public.tenant_members tm
        where tm.id is null
      ) and not exists (
        select 1
        from public.tenant_members tm
        group by tm.id
        having count(*) > 1
      ) then
        alter table public.tenant_members
          add constraint tenant_members_pkey primary key (id);
      else
        raise notice 'Skipping tenant_members_pkey creation due null/duplicate id values.';
      end if;
    exception
      when others then
        raise notice 'Skipping tenant_members_pkey creation: %', sqlerrm;
    end;
  end if;
end
$$;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'tenant_members_tenant_fk'
      and conrelid = 'public.tenant_members'::regclass
  ) then
    begin
      alter table public.tenant_members
        add constraint tenant_members_tenant_fk
        foreign key (tenant_id)
        references public.tenants (id)
        on delete cascade
        not valid;
    exception
      when undefined_table then
        raise notice 'Skipping tenant_members_tenant_fk because dependencies are missing.';
      when undefined_column then
        raise notice 'Skipping tenant_members_tenant_fk because required columns are missing.';
      when others then
        raise notice 'Skipping tenant_members_tenant_fk: %', sqlerrm;
    end;
  end if;
end
$$;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'tenant_members_user_fk'
      and conrelid = 'public.tenant_members'::regclass
  ) then
    begin
      alter table public.tenant_members
        add constraint tenant_members_user_fk
        foreign key (user_id)
        references auth.users (id)
        on delete cascade
        not valid;
    exception
      when undefined_table then
        raise notice 'Skipping tenant_members_user_fk because dependencies are missing.';
      when undefined_column then
        raise notice 'Skipping tenant_members_user_fk because required columns are missing.';
      when others then
        raise notice 'Skipping tenant_members_user_fk: %', sqlerrm;
    end;
  end if;
end
$$;

commit;
