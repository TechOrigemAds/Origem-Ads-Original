CREATE TABLE public.integrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  platform text NOT NULL CHECK (platform IN ('meta', 'google', 'shopify', 'nuvemshop')),
  status text NOT NULL DEFAULT 'disconnected' CHECK (status IN ('connected', 'disconnected', 'pending', 'error')),
  access_token text,
  refresh_token text,
  token_expires_at timestamptz,
  external_account_id text,
  account_name text,
  metadata jsonb DEFAULT '{}'::jsonb,
  synced_sales integer DEFAULT 0,
  last_synced_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(tenant_id, platform)
);

ALTER TABLE public.integrations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own tenant integrations"
  ON public.integrations FOR SELECT TO authenticated
  USING (public.is_tenant_member(tenant_id));

CREATE POLICY "Users can insert own tenant integrations"
  ON public.integrations FOR INSERT TO authenticated
  WITH CHECK (public.is_tenant_member(tenant_id));

CREATE POLICY "Users can update own tenant integrations"
  ON public.integrations FOR UPDATE TO authenticated
  USING (public.is_tenant_member(tenant_id));

CREATE POLICY "Users can delete own tenant integrations"
  ON public.integrations FOR DELETE TO authenticated
  USING (public.is_tenant_member(tenant_id));

CREATE TRIGGER set_integrations_updated_at
  BEFORE UPDATE ON public.integrations
  FOR EACH ROW EXECUTE FUNCTION public.trigger_set_timestamp();;
