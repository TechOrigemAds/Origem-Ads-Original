
-- Plan tier limits table
CREATE TABLE public.tenant_limits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  plan text NOT NULL DEFAULT 'trial',
  max_ads integer NOT NULL DEFAULT 10,
  trial_ends_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(tenant_id)
);

ALTER TABLE public.tenant_limits ENABLE ROW LEVEL SECURITY;

-- RLS: tenant members can read their own limits
CREATE POLICY "Users can view own tenant limits"
  ON public.tenant_limits
  FOR SELECT
  TO authenticated
  USING (public.is_tenant_member(tenant_id));

-- Function to check if tenant can add more ads
CREATE OR REPLACE FUNCTION public.can_add_ad(p_tenant_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = 'public', 'pg_catalog'
AS $$
DECLARE
  v_max_ads integer;
  v_current_ads integer;
  v_plan text;
  v_trial_ends_at timestamptz;
BEGIN
  SELECT max_ads, plan, trial_ends_at
  INTO v_max_ads, v_plan, v_trial_ends_at
  FROM public.tenant_limits
  WHERE tenant_id = p_tenant_id;

  IF v_max_ads IS NULL THEN
    v_max_ads := 10;
    v_plan := 'trial';
  END IF;

  SELECT count(*)::int INTO v_current_ads
  FROM public.ads
  WHERE tenant_id = p_tenant_id;

  RETURN jsonb_build_object(
    'allowed', v_current_ads < v_max_ads,
    'current', v_current_ads,
    'max', v_max_ads,
    'plan', v_plan,
    'trial_ends_at', v_trial_ends_at
  );
END;
$$;

-- Function to get tenant limits (callable from client)
CREATE OR REPLACE FUNCTION public.get_tenant_limits()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = 'public', 'pg_catalog'
AS $$
DECLARE
  v_tenant_id uuid;
  v_result jsonb;
BEGIN
  v_tenant_id := public.get_user_tenant();
  
  IF v_tenant_id IS NULL THEN
    RETURN jsonb_build_object('error', 'no_tenant');
  END IF;

  SELECT public.can_add_ad(v_tenant_id) INTO v_result;
  RETURN v_result;
END;
$$;

-- Auto-create tenant_limits on new tenant
CREATE OR REPLACE FUNCTION public.auto_create_tenant_limits()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public', 'pg_catalog'
AS $$
BEGIN
  INSERT INTO public.tenant_limits (tenant_id, plan, max_ads, trial_ends_at)
  VALUES (NEW.id, 'trial', 10, now() + interval '7 days')
  ON CONFLICT (tenant_id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_auto_create_tenant_limits
  AFTER INSERT ON public.tenants
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_create_tenant_limits();
;
