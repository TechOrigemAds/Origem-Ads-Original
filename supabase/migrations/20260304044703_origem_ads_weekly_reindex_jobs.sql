begin;

do $cron$
declare
	existing_job_id bigint;
begin
	if exists (select 1 from pg_namespace where nspname = 'cron') then
		-- Sales indexes
		select jobid into existing_job_id from cron.job where jobname = 'origem-ads-reindex-sales-created' limit 1;
		if existing_job_id is not null then
			perform cron.unschedule(existing_job_id);
		end if;
		perform cron.schedule(
			'origem-ads-reindex-sales-created',
			'15 3 * * 0',
			$job$reindex index concurrently public.idx_sales_ad_tenant_created_at;$job$
		);

		select jobid into existing_job_id from cron.job where jobname = 'origem-ads-reindex-sales-tenant' limit 1;
		if existing_job_id is not null then
			perform cron.unschedule(existing_job_id);
		end if;
		perform cron.schedule(
			'origem-ads-reindex-sales-tenant',
			'25 3 * * 0',
			$job$reindex index concurrently public.idx_sales_tenant_id;$job$
		);

		-- Click / spend / feature indexes
		select jobid into existing_job_id from cron.job where jobname = 'origem-ads-reindex-clicks-ad' limit 1;
		if existing_job_id is not null then
			perform cron.unschedule(existing_job_id);
		end if;
		perform cron.schedule(
			'origem-ads-reindex-clicks-ad',
			'35 3 * * 0',
			$job$reindex index concurrently public.idx_clicks_ad_id;$job$
		);

		select jobid into existing_job_id from cron.job where jobname = 'origem-ads-reindex-spend-ad-date' limit 1;
		if existing_job_id is not null then
			perform cron.unschedule(existing_job_id);
		end if;
		perform cron.schedule(
			'origem-ads-reindex-spend-ad-date',
			'45 3 * * 0',
			$job$reindex index concurrently public.idx_ad_spend_daily_ad_recorded_at;$job$
		);

		select jobid into existing_job_id from cron.job where jobname = 'origem-ads-reindex-features-tenant-date' limit 1;
		if existing_job_id is not null then
			perform cron.unschedule(existing_job_id);
		end if;
		perform cron.schedule(
			'origem-ads-reindex-features-tenant-date',
			'55 3 * * 0',
			$job$reindex index concurrently public.idx_ad_features_daily_tenant_date;$job$
		);

		-- Decision cache indexes
		select jobid into existing_job_id from cron.job where jobname = 'origem-ads-reindex-decisions-pkey' limit 1;
		if existing_job_id is not null then
			perform cron.unschedule(existing_job_id);
		end if;
		perform cron.schedule(
			'origem-ads-reindex-decisions-pkey',
			'05 4 * * 0',
			$job$reindex index concurrently public.ad_decisions_pkey;$job$
		);

		select jobid into existing_job_id from cron.job where jobname = 'origem-ads-reindex-roas30d' limit 1;
		if existing_job_id is not null then
			perform cron.unschedule(existing_job_id);
		end if;
		perform cron.schedule(
			'origem-ads-reindex-roas30d',
			'15 4 * * 0',
			$job$reindex index concurrently public.idx_ad_roas_30d_ad_tenant;$job$
		);
	end if;
exception
	when undefined_table then
		raise notice 'cron.job metadata not available in this environment.';
end
$cron$;

commit;
