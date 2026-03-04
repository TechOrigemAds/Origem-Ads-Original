-- =========================================================
-- Origem Ads | Final backend checklist (before frontend)
-- =========================================================
-- This script validates the full chain:
-- RAW DATA -> FEATURE ENGINE -> DECISION ENGINE -> CACHE
--
-- It uses deterministic UUIDs (because tenant/ad are UUID columns).

begin;

-- Test IDs
-- tenant_test = 11111111-1111-1111-1111-111111111111
-- ad_test     = 22222222-2222-2222-2222-222222222222

insert into public.tenants (id, name)
values ('11111111-1111-1111-1111-111111111111'::uuid, 'tenant_test')
on conflict (id) do update set name = excluded.name;

insert into public.ads (id, tenant_id, name, platform, destination_url, ad_spend, created_at)
values (
  '22222222-2222-2222-2222-222222222222'::uuid,
  '11111111-1111-1111-1111-111111111111'::uuid,
  'ad_test',
  'meta',
  'https://example.com/ad-test',
  100,
  now()
)
on conflict (id) do update set
  tenant_id = excluded.tenant_id,
  name = excluded.name,
  platform = excluded.platform,
  destination_url = excluded.destination_url,
  ad_spend = excluded.ad_spend;

-- -----------------------------------------
-- TEST 1: Insert confirmed sale
-- -----------------------------------------
insert into public.sales (
  tenant_id,
  ad_id,
  value,
  status,
  created_at
)
values (
  '11111111-1111-1111-1111-111111111111'::uuid,
  '22222222-2222-2222-2222-222222222222'::uuid,
  100,
  'confirmed',
  now()
);

commit;

-- Expected: confirmed_at is filled
select
  id,
  status,
  value,
  refund_amount,
  revenue,
  confirmed_at,
  created_at
from public.sales
where tenant_id = '11111111-1111-1111-1111-111111111111'::uuid
  and ad_id = '22222222-2222-2222-2222-222222222222'::uuid
  and status = 'confirmed'
order by created_at desc
limit 5;

-- -----------------------------------------
-- TEST 2: Refresh materialized views
-- -----------------------------------------
select public.refresh_analytics_views();

-- Expected columns: tenant_id, ad_id, sales_7d, revenue_7d, spend_7d, roas_7d
select
  tenant_id,
  ad_id,
  sales_7d,
  revenue_7d,
  spend_7d,
  roas_7d
from public.roas_7d
where tenant_id = '11111111-1111-1111-1111-111111111111'::uuid
limit 5;

-- -----------------------------------------
-- TEST 3: Run decision engine
-- -----------------------------------------
select public.process_ad_decisions();

-- Expected fields: decision, confidence, roas, sales
select
  tenant_id,
  ad_id,
  decision,
  confidence,
  roas,
  sales,
  total_sales,
  calculated_at
from public.ad_decisions
where tenant_id = '11111111-1111-1111-1111-111111111111'::uuid
order by calculated_at desc
limit 10;

-- -----------------------------------------
-- TEST 4: Verify dashboard cache
-- -----------------------------------------
select
  tenant_id,
  ad_id,
  ad_name,
  roas_7d,
  roas_30d,
  total_sales,
  decision,
  confidence,
  updated_at
from public.dashboard_cache
where tenant_id = '11111111-1111-1111-1111-111111111111'::uuid
order by updated_at desc
limit 10;

-- -----------------------------------------
-- TEST 5: Real performance
-- -----------------------------------------
explain analyze
select *
from public.dashboard_cache
where tenant_id = '11111111-1111-1111-1111-111111111111'::uuid;

-- -----------------------------------------
-- Cron health (requested automation)
-- -----------------------------------------
select
  j.jobid,
  j.jobname,
  j.schedule,
  j.active,
  max(r.start_time) as last_start_time,
  (array_agg(r.status order by r.start_time desc))[1] as last_status
from cron.job j
left join cron.job_run_details r on r.jobid = j.jobid
where j.jobname in (
  'origem-ads-refresh-analytics-5m',
  'origem-ads-process-decisions-5m'
)
group by j.jobid, j.jobname, j.schedule, j.active
order by j.jobname;
