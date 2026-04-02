create or replace function public.run_daily_analyze()
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
	analyze public.user_tenants;
	analyze public.ads;
	analyze public.clicks;
	analyze public.sales;
	-- Canonical spend source.
	analyze public.ad_metrics_daily;
	-- Legacy compatibility fallback.
	analyze public.ad_spend_daily;
	analyze public.ad_features_daily;
	analyze public.ad_decisions;
	analyze public.decision_outcomes;
end;
$function$;
