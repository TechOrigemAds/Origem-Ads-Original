begin;

-- =========================================================
-- Final checklist hardening (backend-only)
-- - Ensure confirmed_at/refunded_at behavior also works on INSERT
-- - Add compatibility alias field `sales` on ad_decisions
-- - Ensure two 5-minute cron jobs (refresh + decisions)
-- =========================================================

-- 1) Keep sales status timestamps reliable on insert/update
create or replace function public.sync_sales_amounts()
returns trigger
language plpgsql
as $$
begin
  if new.refund_amount is null then
    new.refund_amount := 0;
  end if;

  if new.value is null and new.revenue is not null then
    new.value := new.revenue + coalesce(new.refund_amount, 0);
  elsif new.value is null then
    new.value := 0;
  end if;

  if new.status is null then
    new.status := 'pending';
  end if;

  if new.status = 'confirmed' and new.confirmed_at is null then
    if tg_op = 'UPDATE' and old.status = 'confirmed' and old.confirmed_at is not null then
      new.confirmed_at := old.confirmed_at;
    else
      new.confirmed_at := now();
    end if;
  end if;

  if new.status = 'refunded' and new.refunded_at is null then
    if tg_op = 'UPDATE' and old.status = 'refunded' and old.refunded_at is not null then
      new.refunded_at := old.refunded_at;
    else
      new.refunded_at := now();
    end if;
  end if;

  new.revenue := coalesce(new.value, 0) - coalesce(new.refund_amount, 0);

  return new;
end;
$$;

-- 2) Compatibility alias expected by some checklist consumers
alter table public.ad_decisions
  add column if not exists sales int default 0;

update public.ad_decisions
set sales = coalesce(total_sales, 0)
where sales is distinct from coalesce(total_sales, 0);

create or replace function public.sync_ad_decisions_sales_alias()
returns trigger
language plpgsql
as $$
begin
  new.sales := coalesce(new.total_sales, 0);
  return new;
end;
$$;

drop trigger if exists trg_sync_ad_decisions_sales_alias on public.ad_decisions;
create trigger trg_sync_ad_decisions_sales_alias
before insert or update on public.ad_decisions
for each row
execute function public.sync_ad_decisions_sales_alias();

-- 3) Explicit jobs requested: refresh + decisions every 5 minutes
create or replace function public.run_refresh_analytics_job()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.refresh_analytics_views();
end;
$$;

create or replace function public.run_process_ad_decisions_job()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.process_ad_decisions();
end;
$$;

revoke all on function public.run_refresh_analytics_job() from public;
revoke all on function public.run_process_ad_decisions_job() from public;
grant execute on function public.run_refresh_analytics_job() to service_role;
grant execute on function public.run_process_ad_decisions_job() to service_role;

do $cron$
declare
  v_job_id bigint;
begin
  if exists (select 1 from pg_namespace where nspname = 'cron') then
    -- remove legacy combined pipeline job
    select jobid into v_job_id
    from cron.job
    where jobname = 'origem-ads-decision-pipeline-5m'
    limit 1;

    if v_job_id is not null then
      perform cron.unschedule(v_job_id);
    end if;

    -- refresh job
    select jobid into v_job_id
    from cron.job
    where jobname = 'origem-ads-refresh-analytics-5m'
    limit 1;

    if v_job_id is not null then
      perform cron.unschedule(v_job_id);
    end if;

    -- decision job
    select jobid into v_job_id
    from cron.job
    where jobname = 'origem-ads-process-decisions-5m'
    limit 1;

    if v_job_id is not null then
      perform cron.unschedule(v_job_id);
    end if;

    perform cron.schedule(
      'origem-ads-refresh-analytics-5m',
      '*/5 * * * *',
      $job$select public.run_refresh_analytics_job();$job$
    );

    perform cron.schedule(
      'origem-ads-process-decisions-5m',
      '1-59/5 * * * *',
      $job$select public.run_process_ad_decisions_job();$job$
    );
  end if;
exception
  when undefined_table then
    raise notice 'cron metadata not available; scheduling skipped.';
end
$cron$;

commit;
