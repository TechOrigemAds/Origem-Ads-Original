
-- Fix: Make the view use SECURITY INVOKER (the querying user's permissions)
ALTER VIEW public.integrations_safe SET (security_invoker = on);
;
