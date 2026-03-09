
-- Fix security definer view by recreating with security_invoker
DROP VIEW IF EXISTS public.trial_stuck_leads;

CREATE VIEW public.trial_stuck_leads
WITH (security_invoker = true)
AS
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
