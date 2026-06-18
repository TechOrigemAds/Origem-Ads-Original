-- 20260618000000_add_tenants_missing_columns_compat.sql
-- Compat: add columns present in remote but missing locally.
-- These were added directly in the remote DB without a migration file.

alter table public.tenants add column if not exists email text;
alter table public.tenants add column if not exists currency_code text default 'BRL';
alter table public.tenants add column if not exists timezone text default 'America/Sao_Paulo';
alter table public.tenants add column if not exists locale text default 'pt-BR';
