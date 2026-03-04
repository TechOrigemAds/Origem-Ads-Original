-- Origem Ads seed + benchmark script
-- Safe/idempotent script for QA/performance checks on dashboard_cache
-- Run in Supabase SQL Editor

begin;

do $$
declare
  v_tenant_id uuid;
  v_user_id uuid;

  v_ad_scale uuid := '8f6d4f50-6a62-4ec3-8ec7-5bc957b00101';
  v_ad_maintain uuid := '8f6d4f50-6a62-4ec3-8ec7-5bc957b00102';
  v_ad_reduce uuid := '8f6d4f50-6a62-4ec3-8ec7-5bc957b00103';
begin
  -- Reuse an existing tenant when possible to reduce friction with current users
  select ut.tenant_id
  into v_tenant_id
  from public.user_tenants ut
  order by ut.created_at asc
  limit 1;

  if v_tenant_id is null then
    v_tenant_id := gen_random_uuid();

    insert into public.tenants (id, name)
    values (v_tenant_id, 'Origem Ads Seed Tenant')
    on conflict (id) do update set name = excluded.name;

    select au.id
    into v_user_id
    from auth.users au
    order by au.created_at asc
    limit 1;

    if v_user_id is not null then
      insert into public.user_tenants (user_id, tenant_id)
      values (v_user_id, v_tenant_id)
      on conflict (user_id, tenant_id) do nothing;
    end if;
  end if;

  perform set_config('origem.seed_tenant_id', v_tenant_id::text, false);

  -- Upsert deterministic ads for idempotent reruns
  insert into public.ads (id, tenant_id, name, platform, destination_url, ad_spend, created_at)
  values
    (v_ad_scale, v_tenant_id, 'Seed Ad | SCALE', 'meta', 'https://example.com/scale', 1200, now()),
    (v_ad_maintain, v_tenant_id, 'Seed Ad | MAINTAIN', 'meta', 'https://example.com/maintain', 1200, now()),
    (v_ad_reduce, v_tenant_id, 'Seed Ad | REDUCE', 'meta', 'https://example.com/reduce', 1200, now())
  on conflict (id)
  do update set
    tenant_id = excluded.tenant_id,
    name = excluded.name,
    platform = excluded.platform,
    destination_url = excluded.destination_url,
    ad_spend = excluded.ad_spend;

  -- Clean prior seed rows to keep deterministic outcomes
  delete from public.sales
  where tenant_id = v_tenant_id
    and ad_id in (v_ad_scale, v_ad_maintain, v_ad_reduce);

  delete from public.clicks
  where tenant_id = v_tenant_id
    and ad_id in (v_ad_scale, v_ad_maintain, v_ad_reduce);

  delete from public.ad_spend_daily
  where tenant_id = v_tenant_id
    and ad_id in (v_ad_scale, v_ad_maintain, v_ad_reduce)
    and coalesce(date, recorded_at) >= (current_date - interval '40 day')::date;

  delete from public.dashboard_cache
  where tenant_id = v_tenant_id
    and ad_id in (v_ad_scale, v_ad_maintain, v_ad_reduce);

  delete from public.ad_decisions
  where tenant_id = v_tenant_id
    and ad_id in (v_ad_scale, v_ad_maintain, v_ad_reduce);

  delete from public.ad_decisions_cache
  where tenant_id = v_tenant_id
    and ad_id in (v_ad_scale, v_ad_maintain, v_ad_reduce);

  -- Insert clicks (>= 50 each ad over 30d)
  insert into public.clicks (id, ad_id, tenant_id, tracking_id, channel, created_at)
  select
    gen_random_uuid(),
    src.ad_id,
    v_tenant_id,
    concat('seed-click-', src.ad_id::text, '-', gs.n::text),
    'meta',
    now() - make_interval(days => (gs.n % 29), hours => (gs.n % 24), mins => (gs.n % 50))
  from (
    values (v_ad_scale), (v_ad_maintain), (v_ad_reduce)
  ) as src(ad_id)
  cross join generate_series(1, 80) as gs(n);

  -- Insert spend for 30 days by ad (total 1200 each)
  insert into public.ad_spend_daily (
    id,
    tenant_id,
    ad_id,
    platform,
    spend,
    impressions,
    clicks,
    ctr,
    cpm,
    frequency,
    date,
    recorded_at
  )
  select
    gen_random_uuid(),
    v_tenant_id,
    src.ad_id,
    'meta',
    src.daily_spend,
    2500,
    80,
    0.032,
    14.5,
    1.8,
    d.day_ts::date,
    d.day_ts::date
  from (
    values
      (v_ad_scale, 40::numeric),
      (v_ad_maintain, 40::numeric),
      (v_ad_reduce, 40::numeric)
  ) as src(ad_id, daily_spend)
  cross join generate_series(
    (current_date - interval '29 day')::timestamp,
    current_date::timestamp,
    interval '1 day'
  ) as d(day_ts);

  -- Build temp ranked clicks to map sales->click_id
  create temporary table tmp_seed_clicks on commit drop as
  select
    c.id as click_id,
    c.ad_id,
    c.tenant_id,
    row_number() over (partition by c.ad_id order by c.created_at desc) as rn
  from public.clicks c
  where c.tenant_id = v_tenant_id
    and c.ad_id in (v_ad_scale, v_ad_maintain, v_ad_reduce);

  -- Insert confirmed sales with controlled ROAS
  -- SCALE: 18 sales x 350 = 6300 revenue / 1200 spend => 5.25x
  -- MAINTAIN: 12 sales x 120 = 1440 revenue / 1200 spend => 1.20x
  -- REDUCE: 8 sales x 40 = 320 revenue / 1200 spend => 0.27x
  insert into public.sales (
    id,
    tenant_id,
    ad_id,
    click_id,
    tracking_id,
    value,
    refund_amount,
    revenue,
    status,
    confirmed_at,
    created_at
  )
  select
    gen_random_uuid(),
    t.tenant_id,
    t.ad_id,
    t.click_id,
    concat('seed-sale-', t.ad_id::text, '-', t.rn::text),
    case
      when t.ad_id = v_ad_scale then 350::numeric
      when t.ad_id = v_ad_maintain then 120::numeric
      else 40::numeric
    end as value,
    0::numeric as refund_amount,
    case
      when t.ad_id = v_ad_scale then 350::numeric
      when t.ad_id = v_ad_maintain then 120::numeric
      else 40::numeric
    end as revenue,
    'confirmed'::text,
    now() - make_interval(days => (t.rn % 20), hours => (t.rn % 24)),
    now() - make_interval(days => (t.rn % 20), hours => (t.rn % 24))
  from tmp_seed_clicks t
  where
    (t.ad_id = v_ad_scale and t.rn <= 18)
    or (t.ad_id = v_ad_maintain and t.rn <= 12)
    or (t.ad_id = v_ad_reduce and t.rn <= 8);

  -- Execute pipeline end-to-end
  perform public.refresh_analytics_views();
  perform public.process_ad_decisions();

  raise notice 'Seed completed for tenant: %', v_tenant_id;
end
$$;

commit;

-- Preview decisions generated for seeded tenant
select
  dc.tenant_id,
  dc.ad_id,
  dc.ad_name,
  dc.roas_7d,
  dc.roas_30d,
  dc.total_sales,
  dc.approval_rate,
  dc.net_revenue,
  dc.decision,
  dc.confidence,
  dc.updated_at
from public.dashboard_cache dc
where dc.tenant_id = current_setting('origem.seed_tenant_id', true)::uuid
order by dc.roas_30d desc;

-- Optional latency check (target: < 50ms)
explain (analyze, buffers)
select
  dc.ad_id,
  dc.ad_name,
  dc.roas_30d,
  dc.total_sales,
  dc.decision,
  dc.confidence,
  dc.updated_at
from public.dashboard_cache dc
where dc.tenant_id = current_setting('origem.seed_tenant_id', true)::uuid
order by dc.updated_at desc
limit 50;
