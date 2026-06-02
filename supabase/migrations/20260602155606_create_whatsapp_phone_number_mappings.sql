begin;

create extension if not exists pgcrypto;

do $$
begin
  if to_regclass('public.tenants') is null then
    raise exception 'whatsapp_phone_number_mappings_requires_public_tenants';
  end if;

  if to_regclass('public.sales_sources') is null then
    raise exception 'whatsapp_phone_number_mappings_requires_public_sales_sources';
  end if;
end
$$;

create table if not exists public.whatsapp_phone_number_mappings (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  sales_source_id uuid not null,
  phone_number_id text not null,
  business_account_id text null,
  status text not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint whatsapp_phone_number_mappings_status_check
    check (status in ('active', 'inactive', 'revoked')),
  constraint whatsapp_phone_number_mappings_phone_number_id_not_blank
    check (
      phone_number_id = btrim(phone_number_id)
      and length(phone_number_id) > 0
    ),
  constraint whatsapp_phone_number_mappings_business_account_id_not_blank
    check (
      business_account_id is null
      or (
        business_account_id = btrim(business_account_id)
        and length(business_account_id) > 0
      )
    )
);

do $$
begin
  if to_regclass('public.tenants') is not null
     and not exists (
       select 1
       from pg_constraint
       where conname = 'whatsapp_phone_number_mappings_tenant_fk'
         and conrelid = 'public.whatsapp_phone_number_mappings'::regclass
     ) then
    alter table public.whatsapp_phone_number_mappings
      add constraint whatsapp_phone_number_mappings_tenant_fk
      foreign key (tenant_id)
      references public.tenants(id)
      on delete cascade;
  end if;
end
$$;

do $$
begin
  if to_regclass('public.sales_sources') is not null
     and not exists (
       select 1
       from pg_constraint
       where conname = 'whatsapp_phone_number_mappings_sales_source_fk'
         and conrelid = 'public.whatsapp_phone_number_mappings'::regclass
     ) then
    alter table public.whatsapp_phone_number_mappings
      add constraint whatsapp_phone_number_mappings_sales_source_fk
      foreign key (sales_source_id)
      references public.sales_sources(id)
      on delete cascade;
  end if;
end
$$;

create unique index if not exists idx_whatsapp_phone_number_mappings_active_phone_number_id
  on public.whatsapp_phone_number_mappings (phone_number_id)
  where status = 'active';

create index if not exists idx_whatsapp_phone_number_mappings_tenant_id
  on public.whatsapp_phone_number_mappings (tenant_id);

create index if not exists idx_whatsapp_phone_number_mappings_sales_source_id
  on public.whatsapp_phone_number_mappings (sales_source_id);

create index if not exists idx_whatsapp_phone_number_mappings_business_account_id
  on public.whatsapp_phone_number_mappings (business_account_id)
  where business_account_id is not null;

create index if not exists idx_whatsapp_phone_number_mappings_tenant_status
  on public.whatsapp_phone_number_mappings (tenant_id, status);

create or replace function public.whatsapp_phone_number_mappings_assert_sales_source_tenant()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if not exists (
    select 1
    from public.sales_sources
    where id = new.sales_source_id
      and tenant_id = new.tenant_id
  ) then
    raise exception 'whatsapp_phone_number_mappings_sales_source_tenant_mismatch'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_whatsapp_phone_number_mappings_assert_sales_source_tenant
  on public.whatsapp_phone_number_mappings;
create trigger trg_whatsapp_phone_number_mappings_assert_sales_source_tenant
before insert or update of tenant_id, sales_source_id
on public.whatsapp_phone_number_mappings
for each row
execute function public.whatsapp_phone_number_mappings_assert_sales_source_tenant();

create or replace function public.whatsapp_phone_number_mappings_set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_whatsapp_phone_number_mappings_set_updated_at
  on public.whatsapp_phone_number_mappings;
create trigger trg_whatsapp_phone_number_mappings_set_updated_at
before update
on public.whatsapp_phone_number_mappings
for each row
execute function public.whatsapp_phone_number_mappings_set_updated_at();

alter table public.whatsapp_phone_number_mappings enable row level security;
alter table public.whatsapp_phone_number_mappings force row level security;

drop policy if exists whatsapp_phone_number_mappings_service_role_all
  on public.whatsapp_phone_number_mappings;
create policy whatsapp_phone_number_mappings_service_role_all
on public.whatsapp_phone_number_mappings
for all
to service_role
using (true)
with check (true);

revoke all on table public.whatsapp_phone_number_mappings from public;
revoke all on table public.whatsapp_phone_number_mappings from anon;
revoke all on table public.whatsapp_phone_number_mappings from authenticated;

grant all on table public.whatsapp_phone_number_mappings to service_role;

revoke all on function public.whatsapp_phone_number_mappings_assert_sales_source_tenant() from public;
revoke all on function public.whatsapp_phone_number_mappings_assert_sales_source_tenant() from anon;
revoke all on function public.whatsapp_phone_number_mappings_assert_sales_source_tenant() from authenticated;
revoke all on function public.whatsapp_phone_number_mappings_set_updated_at() from public;
revoke all on function public.whatsapp_phone_number_mappings_set_updated_at() from anon;
revoke all on function public.whatsapp_phone_number_mappings_set_updated_at() from authenticated;

grant execute on function public.whatsapp_phone_number_mappings_assert_sales_source_tenant() to service_role;
grant execute on function public.whatsapp_phone_number_mappings_set_updated_at() to service_role;

commit;
