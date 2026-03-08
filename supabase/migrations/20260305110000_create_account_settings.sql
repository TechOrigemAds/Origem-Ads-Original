-- 20260305110000_create_account_settings.sql
-- Create account_settings table for account-level analytics configuration.

begin;

create table if not exists public.account_settings (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  ad_account_id uuid,
  platform text not null,
  average_ticket numeric(14, 2) not null default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  constraint account_settings_tenant_fk
    foreign key (tenant_id)
    references public.tenants (id),
  constraint account_settings_ad_account_fk
    foreign key (ad_account_id)
    references public.ad_accounts (id),
  constraint account_settings_average_ticket_non_negative
    check (average_ticket >= 0),
  constraint account_settings_tenant_platform_ad_account_unique
    unique (tenant_id, platform, ad_account_id)
);

create index if not exists idx_account_settings_tenant_id
  on public.account_settings (tenant_id);

create index if not exists idx_account_settings_tenant_platform
  on public.account_settings (tenant_id, platform);

commit;
