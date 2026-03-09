
-- Re-grant SELECT but only on safe columns (column-level privileges)
GRANT SELECT (id, platform, status, account_name, synced_sales, last_synced_at, tenant_id, external_account_id, metadata, created_at, updated_at) ON public.integrations TO authenticated;
;
