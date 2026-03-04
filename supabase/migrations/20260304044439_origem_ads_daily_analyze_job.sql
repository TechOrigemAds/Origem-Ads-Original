begin;

create or replace function public.run_daily_analyze()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
	analyze public.user_tenants;
	analyze public.ads;
	analyze public.clicks;
	analyze public.sales;
	analyze public.ad_spend_daily;
	analyze public.ad_features_daily;
	analyze public.ad_decisions;
	analyze public.decision_outcomes;
end;
$$;

revoke all on function public.run_daily_analyze() from public;
grant execute on function public.run_daily_analyze() to service_role;

do $cron$
declare
	existing_job_id bigint;
begin
	if exists (select 1 from pg_namespace where nspname = 'cron') then
		select jobid
			into existing_job_id
			from cron.job
		 where jobname = 'origem-ads-daily-analyze'
		 limit 1;

		if existing_job_id is null then
			perform cron.schedule(
				'origem-ads-daily-analyze',
				'30 2 * * *',
				$job$select public.run_daily_analyze();$job$
			);
		end if;
	end if;
exception
	when undefined_table then
		raise notice 'cron.job metadata not available in this environment.';
end
$cron$;

commit;
