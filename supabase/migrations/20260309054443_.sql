
-- Create a safe view excluding sensitive token columns
CREATE OR REPLACE VIEW public.integrations_safe AS
SELECT
  id,
  platform,
  status,
  account_name,
  synced_sales,
  last_synced_at,
  tenant_id,
  external_account_id,
  metadata,
  created_at,
  updated_at
FROM public.integrations;

-- Grant access to the view for authenticated users
GRANT SELECT ON public.integrations_safe TO authenticated;

-- Revoke direct SELECT on the base integrations table from authenticated/anon
REVOKE SELECT ON public.integrations FROM authenticated;
REVOKE SELECT ON public.integrations FROM anon;

-- Grant INSERT, UPDATE, DELETE still on base table (needed for connect/disconnect)
GRANT INSERT, UPDATE, DELETE ON public.integrations TO authenticated;
;
