-- 20260306124000_stabilize_tenant_events_ad_accounts.sql
-- Stabilization layer before new features:
-- 1) tenant bootstrap hardening
-- 2) events compatibility normalization
-- 3) ad_accounts canonical platform contract

begin;

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- 1) Tenant bootstrap hardening
-- ---------------------------------------------------------------------------
create table if not exists public.tenants (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'workspace',
  created_at timestamptz not null default now()
);

alter table public.tenants
  add column if not exists name text,
  add column if not exists created_at timestamptz,
  add column if not exists owner_id uuid,
  add column if not exists platform text,
  add column if not exists store_domain text,
  add column if not exists webhook_secret text,
  add column if not exists attribution_window_days int;

update public.tenants
set
  name = coalesce(nullif(name, ''), 'workspace'),
  created_at = coalesce(created_at, now()),
  platform = coalesce(nullif(lower(trim(platform)), ''), 'shopify'),
  webhook_secret = coalesce(nullif(webhook_secret, ''), md5(random()::text || clock_timestamp()::text)),
  attribution_window_days = case
    when attribution_window_days is null or attribution_window_days <= 0 then 7
    else attribution_window_days
  end
where name is null
   or name = ''
   or created_at is null
   or platform is null
   or btrim(platform) = ''
   or webhook_secret is null
   or webhook_secret = ''
   or attribution_window_days is null
   or attribution_window_days <= 0;

alter table public.tenants
  alter column name set default 'workspace',
  alter column name set not null,
  alter column created_at set default now(),
  alter column created_at set not null,
  alter column platform set default 'shopify',
  alter column webhook_secret set default md5(random()::text || clock_timestamp()::text),
  alter column attribution_window_days set default 7;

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
    raise notice 'auth.users unavailable, skipping tenants_owner_id_fkey.';
end
$$;

create unique index if not exists idx_tenants_owner_id_unique
  on public.tenants (owner_id)
  where owner_id is not null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'tenants_attribution_window_days_check'
      and conrelid = 'public.tenants'::regclass
  ) then
    alter table public.tenants
      add constraint tenants_attribution_window_days_check
      check (attribution_window_days >= 1);
  end if;
end
$$;

create table if not exists public.user_tenants (
  user_id uuid not null,
  tenant_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (user_id, tenant_id)
);

alter table public.user_tenants
  add column if not exists user_id uuid,
  add column if not exists tenant_id uuid,
  add column if not exists created_at timestamptz;

update public.user_tenants
set created_at = coalesce(created_at, now())
where created_at is null;

alter table public.user_tenants
  alter column created_at set default now(),
  alter column created_at set not null;

create index if not exists idx_user_tenants_tenant_id
  on public.user_tenants (tenant_id);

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
  alter column role set default 'owner',
  alter column role set not null,
  alter column is_default set default false,
  alter column is_default set not null,
  alter column created_at set default now(),
  alter column created_at set not null;

create index if not exists idx_tenant_members_user_id
  on public.tenant_members (user_id);

do $$
begin
  if to_regclass('public.user_tenants') is not null then
    insert into public.tenants (id, name, created_at)
    select
      src.tenant_id,
      'workspace',
      src.created_at
    from (
      select
        ut.tenant_id,
        min(coalesce(ut.created_at, now())) as created_at
      from public.user_tenants ut
      where ut.tenant_id is not null
      group by ut.tenant_id
    ) src
    left join public.tenants t
      on t.id = src.tenant_id
    where t.id is null;
  end if;

  if to_regclass('public.tenant_members') is not null then
    insert into public.tenants (id, name, created_at)
    select
      src.tenant_id,
      'workspace',
      src.created_at
    from (
      select
        tm.tenant_id,
        min(coalesce(tm.created_at, now())) as created_at
      from public.tenant_members tm
      where tm.tenant_id is not null
      group by tm.tenant_id
    ) src
    left join public.tenants t
      on t.id = src.tenant_id
    where t.id is null;
  end if;

  if to_regclass('public.ad_accounts') is not null then
    insert into public.tenants (id, name, created_at)
    select
      src.tenant_id,
      'workspace',
      src.created_at
    from (
      select
        aa.tenant_id,
        min(coalesce(aa.created_at, now())) as created_at
      from public.ad_accounts aa
      where aa.tenant_id is not null
      group by aa.tenant_id
    ) src
    left join public.tenants t
      on t.id = src.tenant_id
    where t.id is null;
  end if;
end
$$;

do $$
begin
  if to_regclass('public.tenant_members') is not null
     and not exists (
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

  if to_regclass('public.user_tenants') is not null
     and not exists (
       select 1
       from pg_constraint
       where conname = 'user_tenants_tenant_fk'
         and conrelid = 'public.user_tenants'::regclass
     ) then
    alter table public.user_tenants
      add constraint user_tenants_tenant_fk
      foreign key (tenant_id)
      references public.tenants (id)
      on delete cascade;
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- 2) public.events compatibility normalization
-- ---------------------------------------------------------------------------
do $$
declare
  v_events_kind "char";
begin
  if to_regclass('public.tracking_events') is null then
    raise notice 'public.tracking_events not found, skipping public.events compatibility view.';
    return;
  end if;

  select c.relkind
    into v_events_kind
  from pg_class c
  join pg_namespace n
    on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relname = 'events'
  limit 1;

  if v_events_kind is null then
    execute 'create view public.events as select * from public.tracking_events';
  elsif v_events_kind = 'v' then
    execute 'create or replace view public.events as select * from public.tracking_events';
  else
    raise notice 'public.events exists as physical relation (relkind=%), skipping compatibility view.', v_events_kind;
    return;
  end if;

  execute 'grant select on public.events to authenticated, service_role';
end
$$;

-- ---------------------------------------------------------------------------
-- 3) ad_accounts canonical platform contract
-- ---------------------------------------------------------------------------
create or replace function public.normalize_ads_provider_alias(p_value text)
returns text
language sql
immutable
as $$
  select case
    when p_value is null then null
    when lower(trim(p_value)) in ('meta', 'facebook', 'facebook_ads', 'meta_ads') then 'meta'
    when lower(trim(p_value)) in ('google', 'google_ads', 'googleads') then 'google'
    when lower(trim(p_value)) = '' then null
    else lower(trim(p_value))
  end;
$$;

create or replace function public.normalize_ad_accounts_platform_alias()
returns trigger
language plpgsql
set search_path = public, pg_catalog
as $$
declare
  v_platform text;
begin
  v_platform := coalesce(
    public.normalize_ads_provider_alias(new.platform),
    public.normalize_ads_provider_alias(new.provider),
    'meta'
  );

  if v_platform not in ('meta', 'google') then
    v_platform := 'meta';
  end if;

  new.platform := v_platform;
  new.provider := v_platform;

  new.account_name := coalesce(nullif(new.account_name, ''), 'placeholder');

  if new.account_id is null or btrim(new.account_id) = '' then
    new.account_id := nullif(new.external_account_id, '');
  end if;

  new.status := case
    when new.status is null or btrim(new.status) = '' then 'connected'
    when lower(new.status) in ('connected', 'pending', 'syncing', 'expired', 'error') then lower(new.status)
    else 'error'
  end;

  new.connected_at := coalesce(new.connected_at, now());
  new.created_at := coalesce(new.created_at, now());
  new.updated_at := now();

  return new;
end;
$$;

do $$
begin
  if to_regclass('public.ad_accounts') is null then
    raise notice 'public.ad_accounts not found, skipping ad_accounts platform stabilization.';
    return;
  end if;

  alter table public.ad_accounts
    add column if not exists tenant_id uuid,
    add column if not exists platform text,
    add column if not exists provider text,
    add column if not exists external_account_id text,
    add column if not exists account_name text,
    add column if not exists account_id text,
    add column if not exists status text,
    add column if not exists metadata jsonb,
    add column if not exists connected_at timestamptz,
    add column if not exists created_by uuid,
    add column if not exists created_at timestamptz,
    add column if not exists updated_at timestamptz,
    add column if not exists access_token text,
    add column if not exists refresh_token text,
    add column if not exists token_expires_at timestamptz;

  update public.ad_accounts
  set
    platform = case
      when coalesce(
        public.normalize_ads_provider_alias(platform),
        public.normalize_ads_provider_alias(provider),
        'meta'
      ) in ('meta', 'google') then coalesce(
        public.normalize_ads_provider_alias(platform),
        public.normalize_ads_provider_alias(provider),
        'meta'
      )
      else 'meta'
    end,
    provider = case
      when coalesce(
        public.normalize_ads_provider_alias(provider),
        public.normalize_ads_provider_alias(platform),
        'meta'
      ) in ('meta', 'google') then coalesce(
        public.normalize_ads_provider_alias(provider),
        public.normalize_ads_provider_alias(platform),
        'meta'
      )
      else 'meta'
    end,
    account_id = coalesce(nullif(account_id, ''), nullif(external_account_id, ''), concat('legacy-', left(id::text, 8))),
    account_name = coalesce(nullif(account_name, ''), 'placeholder'),
    status = case
      when status is null or btrim(status) = '' then 'connected'
      when lower(status) in ('connected', 'pending', 'syncing', 'expired', 'error') then lower(status)
      else 'error'
    end,
    connected_at = coalesce(connected_at, now()),
    created_at = coalesce(created_at, now()),
    updated_at = coalesce(updated_at, now())
  where platform is null
     or btrim(platform) = ''
     or public.normalize_ads_provider_alias(platform) not in ('meta', 'google')
     or provider is null
     or btrim(provider) = ''
     or public.normalize_ads_provider_alias(provider) not in ('meta', 'google')
     or account_id is null
     or account_id = ''
     or account_name is null
     or account_name = ''
     or status is null
     or btrim(status) = ''
     or lower(status) not in ('connected', 'pending', 'syncing', 'expired', 'error')
     or connected_at is null
     or created_at is null
     or updated_at is null;

  alter table public.ad_accounts
    alter column platform set default 'meta',
    alter column platform set not null,
    alter column provider set default 'meta',
    alter column provider set not null,
    alter column account_name set default 'placeholder',
    alter column account_name set not null,
    alter column status set default 'connected',
    alter column status set not null,
    alter column connected_at set default now(),
    alter column connected_at set not null,
    alter column created_at set default now(),
    alter column created_at set not null,
    alter column updated_at set default now(),
    alter column updated_at set not null;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'ad_accounts_tenant_fk'
      and conrelid = 'public.ad_accounts'::regclass
  ) then
    alter table public.ad_accounts
      add constraint ad_accounts_tenant_fk
      foreign key (tenant_id)
      references public.tenants (id)
      on delete cascade;
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'ad_accounts_created_by_fk'
      and conrelid = 'public.ad_accounts'::regclass
  ) then
    begin
      alter table public.ad_accounts
        add constraint ad_accounts_created_by_fk
        foreign key (created_by)
        references auth.users (id)
        on delete set null;
    exception
      when undefined_table then
        raise notice 'auth.users unavailable, skipping ad_accounts_created_by_fk.';
    end;
  end if;

  if exists (
    select 1
    from pg_constraint
    where conname = 'ad_accounts_platform_check'
      and conrelid = 'public.ad_accounts'::regclass
  ) then
    alter table public.ad_accounts
      drop constraint ad_accounts_platform_check;
  end if;

  alter table public.ad_accounts
    add constraint ad_accounts_platform_check
    check (platform in ('meta', 'google'));

  if exists (
    select 1
    from pg_constraint
    where conname = 'ad_accounts_provider_check'
      and conrelid = 'public.ad_accounts'::regclass
  ) then
    alter table public.ad_accounts
      drop constraint ad_accounts_provider_check;
  end if;

  alter table public.ad_accounts
    add constraint ad_accounts_provider_check
    check (provider in ('meta', 'google'));

  if exists (
    select 1
    from pg_constraint
    where conname = 'ad_accounts_status_check'
      and conrelid = 'public.ad_accounts'::regclass
  ) then
    alter table public.ad_accounts
      drop constraint ad_accounts_status_check;
  end if;

  alter table public.ad_accounts
    add constraint ad_accounts_status_check
    check (status in ('connected', 'pending', 'syncing', 'expired', 'error'));

  create unique index if not exists idx_ad_accounts_tenant_platform
    on public.ad_accounts (tenant_id, platform);

  create unique index if not exists idx_ad_accounts_tenant_provider
    on public.ad_accounts (tenant_id, provider);

  create index if not exists idx_ad_accounts_tenant_status
    on public.ad_accounts (tenant_id, status);

  create index if not exists idx_ad_accounts_tenant_connected_at
    on public.ad_accounts (tenant_id, connected_at desc);

  if exists (
    select 1
    from pg_trigger
    where tgname = 'trg_normalize_ad_accounts_platform_alias'
      and tgrelid = 'public.ad_accounts'::regclass
  ) then
    drop trigger trg_normalize_ad_accounts_platform_alias
      on public.ad_accounts;
  end if;

  create trigger trg_normalize_ad_accounts_platform_alias
  before insert or update on public.ad_accounts
  for each row
  execute function public.normalize_ad_accounts_platform_alias();
end
$$;

commit;
