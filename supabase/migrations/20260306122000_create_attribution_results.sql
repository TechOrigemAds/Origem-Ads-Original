-- 20260306122000_create_attribution_results.sql
-- Tenant-scoped attribution outcomes with minimal governance and read isolation.

begin;

create extension if not exists pgcrypto;

create table if not exists public.attribution_results (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  order_id uuid,
  engine_type text,
  external_ad_id text,
  credit numeric(14, 6) not null default 0,
  confidence_score numeric(6, 5),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.attribution_results
  add column if not exists id uuid default gen_random_uuid(),
  add column if not exists tenant_id uuid,
  add column if not exists order_id uuid,
  add column if not exists engine_type text,
  add column if not exists external_ad_id text,
  add column if not exists credit numeric(14, 6),
  add column if not exists confidence_score numeric(6, 5),
  add column if not exists metadata jsonb,
  add column if not exists created_at timestamptz,
  add column if not exists updated_at timestamptz;

update public.attribution_results
set
  credit = coalesce(credit, 0),
  metadata = coalesce(metadata, '{}'::jsonb),
  created_at = coalesce(created_at, now()),
  updated_at = coalesce(updated_at, coalesce(created_at, now()))
where credit is null
   or metadata is null
   or created_at is null
   or updated_at is null;

alter table public.attribution_results
  alter column credit set default 0,
  alter column credit set not null,
  alter column metadata set default '{}'::jsonb,
  alter column metadata set not null,
  alter column created_at set default now(),
  alter column created_at set not null,
  alter column updated_at set default now(),
  alter column updated_at set not null;

do $$
begin
  if to_regclass('public.tenants') is not null
     and not exists (
       select 1
       from pg_constraint
       where conname = 'attribution_results_tenant_fk'
         and conrelid = 'public.attribution_results'::regclass
     ) then
    alter table public.attribution_results
      add constraint attribution_results_tenant_fk
      foreign key (tenant_id)
      references public.tenants (id)
      on delete cascade;
  end if;
end
$$;

do $$
begin
  if to_regclass('public.orders') is not null
     and not exists (
       select 1
       from pg_constraint
       where conname = 'attribution_results_order_fk'
         and conrelid = 'public.attribution_results'::regclass
     ) then
    alter table public.attribution_results
      add constraint attribution_results_order_fk
      foreign key (order_id)
      references public.orders (id)
      on delete set null;
  end if;
end
$$;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'attribution_results_credit_non_negative'
      and conrelid = 'public.attribution_results'::regclass
  ) then
    alter table public.attribution_results
      add constraint attribution_results_credit_non_negative
      check (credit >= 0);
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'attribution_results_confidence_score_range'
      and conrelid = 'public.attribution_results'::regclass
  ) then
    alter table public.attribution_results
      add constraint attribution_results_confidence_score_range
      check (
        confidence_score is null
        or (confidence_score >= 0 and confidence_score <= 1)
      );
  end if;
end
$$;

create index if not exists idx_attribution_results_tenant_id
  on public.attribution_results (tenant_id);

create index if not exists idx_attribution_results_tenant_engine_type
  on public.attribution_results (tenant_id, engine_type);

create index if not exists idx_attribution_results_external_ad_id
  on public.attribution_results (external_ad_id);

alter table public.attribution_results enable row level security;

do $$
begin
  if to_regclass('public.tenant_members') is not null
     and not exists (
       select 1
       from pg_policies
       where schemaname = 'public'
         and tablename = 'attribution_results'
         and policyname = 'attribution_results_select_tenant_members'
     ) then
    create policy attribution_results_select_tenant_members
      on public.attribution_results
      for select
      to authenticated
      using (
        exists (
          select 1
          from public.tenant_members tm
          where tm.tenant_id = attribution_results.tenant_id
            and tm.user_id = auth.uid()
        )
      );
  end if;
end
$$;

commit;
