-- Create tables first (no extension needed)
CREATE TABLE IF NOT EXISTS public.api_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  name text NOT NULL DEFAULT 'Default',
  hashed_key text NOT NULL UNIQUE,
  key_prefix text NOT NULL,
  scopes text[] NOT NULL DEFAULT ARRAY['track-sale','roas-report','links'],
  revoked boolean NOT NULL DEFAULT false,
  last_used_at timestamp with time zone,
  usage_count integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.api_keys ENABLE ROW LEVEL SECURITY;

CREATE POLICY "api_keys_tenant_isolation" ON public.api_keys
  FOR ALL
  USING (is_tenant_member(tenant_id))
  WITH CHECK (is_tenant_member(tenant_id));

CREATE TABLE IF NOT EXISTS public.api_key_usage (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  api_key_id uuid NOT NULL REFERENCES public.api_keys(id) ON DELETE CASCADE,
  endpoint text NOT NULL,
  sale_value numeric,
  roas numeric,
  tracked_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.api_key_usage ENABLE ROW LEVEL SECURITY;

CREATE POLICY "api_key_usage_tenant_isolation" ON public.api_key_usage
  FOR ALL
  USING (is_tenant_member(tenant_id))
  WITH CHECK (is_tenant_member(tenant_id));

-- Use native pg sha256() (no extension needed, Postgres 11+)
CREATE OR REPLACE FUNCTION public.validate_api_key(raw_key text)
RETURNS TABLE(tenant_id uuid, key_id uuid, scopes text[])
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT ak.tenant_id, ak.id, ak.scopes
  FROM public.api_keys ak
  WHERE ak.hashed_key = encode(sha256(raw_key::bytea), 'hex')
    AND ak.revoked = false
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.validate_api_key TO service_role;;
