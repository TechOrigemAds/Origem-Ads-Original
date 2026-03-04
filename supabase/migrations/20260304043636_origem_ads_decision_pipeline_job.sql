begin;

create or replace function public.run_decision_pipeline()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
	perform public.refresh_ad_features_daily(
		(current_date - interval '2 day')::date,
		current_date
	);

	perform public.process_ad_decisions();
end;
$$;

revoke all on function public.run_decision_pipeline() from public;
grant execute on function public.run_decision_pipeline() to service_role;

do $cron$
declare
	old_job_id bigint;
begin
	if exists (select 1 from pg_namespace where nspname = 'cron') then
		select jobid into old_job_id
		from cron.job
		where jobname = 'origem-ads-process-ad-decisions-5m'
		limit 1;

		if old_job_id is not null then
			perform cron.unschedule(old_job_id);
		end if;

		select jobid into old_job_id
		from cron.job
		where jobname = 'origem-ads-decision-pipeline-5m'
		limit 1;

		if old_job_id is null then
			perform cron.schedule(
				'origem-ads-decision-pipeline-5m',
				'*/5 * * * *',
				$job$select public.run_decision_pipeline();$job$
			);
		end if;
	end if;
exception
	when undefined_table then
		raise notice 'cron.job metadata not available in this environment.';
end
$cron$;

commit;
