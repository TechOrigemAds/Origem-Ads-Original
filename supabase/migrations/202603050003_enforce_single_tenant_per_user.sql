-- 202603050003_enforce_single_tenant_per_user.sql
-- Enforce single tenant per user

CREATE OR REPLACE FUNCTION public.get_user_tenant()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT tenant_id
  FROM public.tenant_members
  WHERE user_id = auth.uid();
$$;

REVOKE EXECUTE ON FUNCTION public.get_user_tenant() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_user_tenant() TO authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'tenant_members_user_unique'
  ) THEN
    ALTER TABLE public.tenant_members
    ADD CONSTRAINT tenant_members_user_unique
    UNIQUE (user_id);
  END IF;
END;
$$;
