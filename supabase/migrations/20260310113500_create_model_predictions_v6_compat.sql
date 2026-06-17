-- 20260310113500_create_model_predictions_v6_compat.sql
-- Compat: garante public.model_predictions antes de 20260310114000_campaign_expected_revenue_v6.sql
-- Idempotente. Não destrutivo. Não altera migrations existentes.

CREATE TABLE IF NOT EXISTS public.model_predictions (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid        NOT NULL,
  model_name  text        NOT NULL,
  entity_type text        NOT NULL,
  entity_id   text,
  prediction  numeric     NOT NULL DEFAULT 0,
  confidence  numeric     NOT NULL DEFAULT 0,
  metadata    jsonb       NOT NULL DEFAULT '{}'::jsonb,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

-- FK para tenants apenas se a tabela existir (é criada antes desta migration)
DO $$
BEGIN
  IF to_regclass('public.tenants') IS NOT NULL
     AND NOT EXISTS (
       SELECT 1 FROM information_schema.table_constraints
       WHERE constraint_name = 'model_predictions_tenant_id_fkey'
         AND table_name = 'model_predictions'
         AND table_schema = 'public'
     )
  THEN
    ALTER TABLE public.model_predictions
      ADD CONSTRAINT model_predictions_tenant_id_fkey
      FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
  END IF;
END;
$$;

-- Índices não destrutivos
CREATE INDEX IF NOT EXISTS idx_model_predictions_tenant_model
  ON public.model_predictions (tenant_id, model_name);

CREATE INDEX IF NOT EXISTS idx_model_predictions_tenant_entity
  ON public.model_predictions (tenant_id, entity_type, entity_id);

-- RLS
ALTER TABLE public.model_predictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.model_predictions FORCE ROW LEVEL SECURITY;

-- Policies idempotentes
DROP POLICY IF EXISTS "model_predictions_tenant_read"  ON public.model_predictions;
DROP POLICY IF EXISTS "model_predictions_tenant_write" ON public.model_predictions;
DROP POLICY IF EXISTS "model_predictions_service_role" ON public.model_predictions;

-- Policy authenticated — usa is_tenant_member, que já existe na 20260304042552
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_proc p
    JOIN pg_namespace n ON p.pronamespace = n.oid
    WHERE n.nspname = 'public' AND p.proname = 'is_tenant_member'
  ) THEN
    EXECUTE $policy$
      CREATE POLICY "model_predictions_tenant_read"
        ON public.model_predictions
        FOR SELECT
        TO authenticated
        USING (public.is_tenant_member(tenant_id));
    $policy$;

    EXECUTE $policy$
      CREATE POLICY "model_predictions_tenant_write"
        ON public.model_predictions
        FOR ALL
        TO authenticated
        USING (public.is_tenant_member(tenant_id))
        WITH CHECK (public.is_tenant_member(tenant_id));
    $policy$;
  END IF;
END;
$$;

CREATE POLICY "model_predictions_service_role"
  ON public.model_predictions
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Permissões
REVOKE ALL ON public.model_predictions FROM public, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.model_predictions TO authenticated, service_role;
