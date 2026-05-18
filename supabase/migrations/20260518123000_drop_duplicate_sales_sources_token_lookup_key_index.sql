-- Migration: drop duplicate token lookup key index on sales_sources
-- Keeps the canonical index created by the original sales_sources migration.

begin;

do $$
begin
  if exists (
    select 1
    from pg_indexes
    where schemaname = 'public'
      and tablename = 'sales_sources'
      and indexname = 'idx_sales_sources_token_lookup_key_unique'
  )
  and exists (
    select 1
    from pg_indexes
    where schemaname = 'public'
      and tablename = 'sales_sources'
      and indexname = 'idx_sales_sources_token_lookup_key'
  ) then
    drop index if exists public.idx_sales_sources_token_lookup_key;
  end if;
end
$$;

commit;
