begin;

create extension if not exists pgcrypto;

create table if not exists public.sales_sources (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  source_type text not null,
  provider text not null default 'custom',
  name text not null,
  status text not null default 'active',
  health_status text not null default 'pending',
  auth_type text not null default 'bearer_token',
  token_lookup_key text not null,
  secret_hash text not null,
  secret_alg text not null default 'hmac_sha256',
  secret_preview text null,
  secret_rotated_at timestamptz null,
  last_event_at timestamptz null,
  last_success_at timestamptz null,
  last_error_at timestamptz null,
  last_error_code text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint sales_sources_source_type_check
    check (source_type in ('crm', 'gateway', 'management_system', 'custom')),
  constraint sales_sources_status_check
    check (status in ('active', 'inactive', 'revoked')),
  constraint sales_sources_health_status_check
    check (health_status in ('pending', 'healthy', 'error')),
  constraint sales_sources_auth_type_check
    check (auth_type in ('bearer_token', 'hmac_header', 'legacy_query_token')),
  constraint sales_sources_secret_hash_minlen
    check (char_length(secret_hash) >= 32),
  constraint sales_sources_token_lookup_key_minlen
    check (char_length(token_lookup_key) >= 16)
);

do $$
begin
  if to_regclass('public.tenants') is not null
     and not exists (
       select 1
       from pg_constraint
       where conname = 'sales_sources_tenant_fk'
         and conrelid = 'public.sales_sources'::regclass
     ) then
    alter table public.sales_sources
      add constraint sales_sources_tenant_fk
      foreign key (tenant_id)
      references public.tenants(id)
      on delete cascade;
  end if;
end
$$;

create unique index if not exists idx_sales_sources_token_lookup_key_unique
  on public.sales_sources (token_lookup_key);

create index if not exists idx_sales_sources_tenant_status_source_type
  on public.sales_sources (tenant_id, status, source_type);

create index if not exists idx_sales_sources_tenant_provider
  on public.sales_sources (tenant_id, provider);

create index if not exists idx_sales_sources_tenant_last_event_at
  on public.sales_sources (tenant_id, last_event_at desc);

drop trigger if exists trg_sales_sources_set_updated_at on public.sales_sources;
create trigger trg_sales_sources_set_updated_at
before update on public.sales_sources
for each row execute function public.trigger_set_timestamp();

alter table public.sales_sources enable row level security;
alter table public.sales_sources force row level security;

drop policy if exists sales_sources_service_role_all on public.sales_sources;
create policy sales_sources_service_role_all
on public.sales_sources
for all
to service_role
using (true)
with check (true);

revoke all on table public.sales_sources from public;
revoke all on table public.sales_sources from anon;
revoke all on table public.sales_sources from authenticated;
grant select, insert, update, delete on table public.sales_sources to service_role;

commit;
