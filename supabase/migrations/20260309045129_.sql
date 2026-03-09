
-- Leads table for trial_stuck tracking and email sequences
CREATE TABLE IF NOT EXISTS public.leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid REFERENCES public.tenants(id) ON DELETE CASCADE NOT NULL,
  email text NOT NULL,
  status text NOT NULL DEFAULT 'trial',
  trial_started_at timestamptz DEFAULT now(),
  last_active_at timestamptz DEFAULT now(),
  onboarding_step text DEFAULT 'signup',
  email_sequence_status text DEFAULT 'pending',
  metadata jsonb DEFAULT '{}',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Tenant members can view own leads"
  ON public.leads FOR SELECT
  TO authenticated
  USING (public.is_tenant_member(tenant_id));

CREATE POLICY "Tenant members can insert leads"
  ON public.leads FOR INSERT
  TO authenticated
  WITH CHECK (public.is_tenant_member(tenant_id));

CREATE POLICY "Tenant members can update own leads"
  ON public.leads FOR UPDATE
  TO authenticated
  USING (public.is_tenant_member(tenant_id));

-- Index for trial_stuck query
CREATE INDEX idx_leads_trial_stuck ON public.leads (status, last_active_at)
  WHERE status = 'trial';

-- View: trial_stuck leads (no activity in 48h, still on trial)
CREATE OR REPLACE VIEW public.trial_stuck_leads AS
SELECT
  l.id,
  l.tenant_id,
  l.email,
  l.trial_started_at,
  l.last_active_at,
  l.onboarding_step,
  l.email_sequence_status,
  now() - l.last_active_at AS inactive_duration
FROM public.leads l
WHERE l.status = 'trial'
  AND l.last_active_at < now() - interval '48 hours'
ORDER BY l.last_active_at ASC;
;
