begin;

-- =========================================================
-- Origem Ads | Definitive production cutover
-- Goal: make the analytics pipeline self-sustaining with real data flow.
-- =========================================================

-- 1) Backfill clicks from existing tracking sessions (idempotent)
insert into public.clicks (
  id,
  ad_id,
  tenant_id,
  tracking_id,
  channel,
  created_at
)
select
  gen_random_uuid(),
  ts.ad_id,
  ts.tenant_id,
  ts.tracking_id,
  coalesce(nullif(ts.utm_source, ''), 'unknown') as channel,
  ts.created_at
from public.tracking_sessions ts
left join public.clicks c
  on c.tenant_id = ts.tenant_id
 and c.ad_id = ts.ad_id
 and c.tracking_id = ts.tracking_id
where ts.tracking_id is not null
  and ts.tenant_id is not null
  and ts.ad_id is not null
  and c.id is null;

-- 2) Keep clicks always synced from tracking sessions
create or replace function public.upsert_click_from_tracking_session()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_click_id uuid;
begin
  if new.tracking_id is null
     or new.tenant_id is null
     or new.ad_id is null then
    return new;
  end if;

  select c.id
  into v_click_id
  from public.clicks c
  where c.tenant_id = new.tenant_id
    and c.ad_id = new.ad_id
    and c.tracking_id = new.tracking_id
  order by c.created_at desc
  limit 1;

  if v_click_id is null then
    insert into public.clicks (
      id,
      ad_id,
      tenant_id,
      tracking_id,
      channel,
      created_at
    )
    values (
      gen_random_uuid(),
      new.ad_id,
      new.tenant_id,
      new.tracking_id,
      coalesce(nullif(new.utm_source, ''), 'unknown'),
      coalesce(new.created_at, now())
    );
  end if;

  return new;
end;
$$;

drop trigger if exists trg_tracking_sessions_to_clicks on public.tracking_sessions;
create trigger trg_tracking_sessions_to_clicks
after insert on public.tracking_sessions
for each row
execute function public.upsert_click_from_tracking_session();

-- 3) Resolve sales.click_id automatically from tracking_id
create or replace function public.resolve_sale_click_id()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_click_id uuid;
begin
  if new.click_id is not null then
    return new;
  end if;

  if new.tracking_id is null
     or new.tenant_id is null
     or new.ad_id is null then
    return new;
  end if;

  select c.id
  into v_click_id
  from public.clicks c
  where c.tenant_id = new.tenant_id
    and c.ad_id = new.ad_id
    and c.tracking_id = new.tracking_id
  order by c.created_at desc
  limit 1;

  if v_click_id is null then
    insert into public.clicks (
      id,
      ad_id,
      tenant_id,
      tracking_id,
      channel,
      created_at
    )
    values (
      gen_random_uuid(),
      new.ad_id,
      new.tenant_id,
      new.tracking_id,
      coalesce(nullif(new.metadata ->> 'utm_source', ''), 'unknown'),
      coalesce(new.confirmed_at, new.created_at, now())
    )
    returning id into v_click_id;
  end if;

  new.click_id := v_click_id;
  return new;
end;
$$;

drop trigger if exists trg_resolve_sale_click_id on public.sales;
create trigger trg_resolve_sale_click_id
before insert on public.sales
for each row
execute function public.resolve_sale_click_id();

-- Backfill click_id for existing sales when tracking_id exists
update public.sales s
set click_id = (
  select c.id
  from public.clicks c
  where c.tenant_id = s.tenant_id
    and c.ad_id = s.ad_id
    and c.tracking_id = s.tracking_id
  order by c.created_at desc
  limit 1
)
where s.click_id is null
  and s.tracking_id is not null
  and exists (
    select 1
    from public.clicks c
    where c.tenant_id = s.tenant_id
      and c.ad_id = s.ad_id
      and c.tracking_id = s.tracking_id
  );

-- 4) Ensure cron pipeline schedule exists exactly once
-- remove legacy job name if still present
do $cron$
declare
  v_old_job_id bigint;
  v_job_id bigint;
begin
  if exists (select 1 from pg_namespace where nspname = 'cron') then
    select jobid into v_old_job_id
    from cron.job
    where jobname = 'origem-ads-process-ad-decisions-5m'
    limit 1;

    if v_old_job_id is not null then
      perform cron.unschedule(v_old_job_id);
    end if;

    select jobid into v_job_id
    from cron.job
    where jobname = 'origem-ads-decision-pipeline-5m'
    limit 1;

    if v_job_id is null then
      perform cron.schedule(
        'origem-ads-decision-pipeline-5m',
        '*/5 * * * *',
        $job$select public.run_decision_pipeline();$job$
      );
    end if;
  end if;
exception
  when undefined_table then
    raise notice 'cron metadata not available; schedule step skipped.';
end
$cron$;

-- 5) Warm cache now
select public.run_decision_pipeline();

commit;
