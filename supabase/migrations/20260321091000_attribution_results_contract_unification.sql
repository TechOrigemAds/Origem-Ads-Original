begin;

create extension if not exists pgcrypto;

create table if not exists public.attribution_results (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  order_id uuid null,
  click_id uuid null,
  conversation_id uuid null,
  engine_type text not null,
  engine_version text not null default 'v1',
  platform text null,
  external_ad_id text null,
  campaign_id text null,
  attributed_revenue numeric(14,2) not null default 0,
  confidence_score numeric(6,4) null,
  attribution_window text null,
  created_at timestamptz not null default now()
);

alter table public.attribution_results
  add column if not exists id uuid default gen_random_uuid(),
  add column if not exists tenant_id uuid,
  add column if not exists order_id uuid,
  add column if not exists click_id uuid,
  add column if not exists conversation_id uuid,
  add column if not exists engine_type text,
  add column if not exists engine_version text default 'v1',
  add column if not exists platform text,
  add column if not exists external_ad_id text,
  add column if not exists campaign_id text,
  add column if not exists attributed_revenue numeric(14,2) default 0,
  add column if not exists confidence_score numeric(6,4),
  add column if not exists attribution_window text,
  add column if not exists created_at timestamptz default now();

update public.attribution_results
set
  engine_type = coalesce(nullif(trim(engine_type), ''), 'unknown'),
  engine_version = coalesce(nullif(trim(engine_version), ''), 'v1'),
  attributed_revenue = coalesce(attributed_revenue, 0),
  created_at = coalesce(created_at, now())
where engine_type is null
   or trim(engine_type) = ''
   or engine_version is null
   or trim(engine_version) = ''
   or attributed_revenue is null
   or created_at is null;

alter table public.attribution_results
  alter column engine_version set default 'v1',
  alter column attributed_revenue set default 0,
  alter column created_at set default now();

do $$
begin
  if not exists (
    select 1
    from public.attribution_results
    where tenant_id is null
  ) then
    alter table public.attribution_results
      alter column tenant_id set not null;
  end if;
end
$$;

do $$
begin
  if not exists (
    select 1
    from public.attribution_results
    where engine_type is null
       or trim(engine_type) = ''
  ) then
    alter table public.attribution_results
      alter column engine_type set not null;
  end if;
end
$$;

do $$
begin
  if not exists (
    select 1
    from public.attribution_results
    where engine_version is null
       or trim(engine_version) = ''
  ) then
    alter table public.attribution_results
      alter column engine_version set not null;
  end if;
end
$$;

do $$
begin
  if not exists (
    select 1
    from public.attribution_results
    where attributed_revenue is null
  ) then
    alter table public.attribution_results
      alter column attributed_revenue set not null;
  end if;
end
$$;

do $$
begin
  if not exists (
    select 1
    from public.attribution_results
    where created_at is null
  ) then
    alter table public.attribution_results
      alter column created_at set not null;
  end if;
end
$$;

do $$
begin
  if to_regclass('public.tenants') is not null
     and not exists (
       select 1
       from pg_constraint c
       join pg_class t
         on t.oid = c.conrelid
       join pg_namespace n
         on n.oid = t.relnamespace
       join unnest(c.conkey) as k(attnum)
         on true
       join pg_attribute a
         on a.attrelid = t.oid
        and a.attnum = k.attnum
       where c.contype = 'f'
         and n.nspname = 'public'
         and t.relname = 'attribution_results'
         and a.attname = 'tenant_id'
         and c.confrelid = 'public.tenants'::regclass
     ) then
    alter table public.attribution_results
      add constraint attribution_results_tenant_fk
      foreign key (tenant_id)
      references public.tenants(id)
      on delete cascade;
  end if;
end
$$;

create index if not exists idx_attribution_results_tenant_id
  on public.attribution_results (tenant_id);

create index if not exists idx_attribution_results_external_ad_id
  on public.attribution_results (external_ad_id);

create index if not exists idx_attribution_results_campaign_id
  on public.attribution_results (campaign_id);

create index if not exists idx_attribution_results_engine_type
  on public.attribution_results (engine_type);

commit;
