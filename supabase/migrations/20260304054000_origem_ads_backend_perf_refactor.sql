begin;

-- =========================================================
-- Origem Ads | Backend Upgrade + Performance Refactor
-- Target: 100k ads, 1M+ sales rows, dashboard query path via dashboard_cache
-- =========================================================

-- ---------------------------------------------------------
-- SECTION 1 — SALES STATUS SYSTEM
-- ---------------------------------------------------------
alter table public.sales
  add column if not exists value numeric(14, 2),
  add column if not exists status text default 'pending',
  add column if not exists confirmed_at timestamptz,
  add column if not exists refunded_at timestamptz,
  add column if not exists refund_amount numeric(12, 2) default 0,
  add column if not exists click_id uuid;

alter table public.sales
  alter column value set default 0,
  alter column status set default 'pending',
  alter column refund_amount set default 0;

update public.sales
set value = coalesce(value, revenue, 0)
where value is null;

update public.sales
set refund_amount = 0
where refund_amount is null;

update public.sales
set status = 'confirmed',
    confirmed_at = coalesce(confirmed_at, created_at)
where status is null;

update public.sales
set status = 'pending'
where status not in ('pending', 'confirmed', 'refunded');

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'sales_status_check'
      and conrelid = 'public.sales'::regclass
  ) then
    alter table public.sales
      add constraint sales_status_check
      check (status in ('pending', 'confirmed', 'refunded'));
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'sales_refund_amount_non_negative'
      and conrelid = 'public.sales'::regclass
  ) then
    alter table public.sales
      add constraint sales_refund_amount_non_negative
      check (refund_amount >= 0);
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'sales_value_non_negative'
      and conrelid = 'public.sales'::regclass
  ) then
    alter table public.sales
      add constraint sales_value_non_negative
      check (value >= 0);
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'sales_click_id_fk'
      and conrelid = 'public.sales'::regclass
  ) then
    alter table public.sales
      add constraint sales_click_id_fk
      foreign key (click_id)
      references public.clicks (id)
      on delete set null;
  end if;
exception
  when undefined_table then
    raise notice 'clicks table not available, skipping sales_click_id_fk for now.';
end
$$;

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

  new.revenue := coalesce(new.value, 0) - coalesce(new.refund_amount, 0);

  return new;
end;
$$;

drop trigger if exists trg_sync_sales_amounts on public.sales;
create trigger trg_sync_sales_amounts
before insert or update on public.sales
for each row
execute function public.sync_sales_amounts();

-- ---------------------------------------------------------
-- SECTION 2 — SALE STATUS TRIGGER
-- ---------------------------------------------------------
create or replace function public.mark_sale_status()
returns trigger
language plpgsql
as $$
begin
  if new.status = 'confirmed'
     and old.status is distinct from 'confirmed'
     and new.confirmed_at is null then
    new.confirmed_at := now();
  end if;

  if new.status = 'refunded'
     and old.status is distinct from 'refunded'
     and new.refunded_at is null then
    new.refunded_at := now();
  end if;

  return new;
end;
$$;

drop trigger if exists trg_mark_sale_status on public.sales;
create trigger trg_mark_sale_status
before update on public.sales
for each row
execute function public.mark_sale_status();

-- ---------------------------------------------------------
-- SECTION 3 — MULTI PLATFORM SPEND
-- ---------------------------------------------------------
alter table public.ad_spend_daily
  add column if not exists platform text default 'meta',
  add column if not exists date date;

update public.ad_spend_daily
set date = recorded_at
where date is null
  and recorded_at is not null;

alter table public.ad_spend_daily
  alter column platform set default 'meta',
  alter column date set default current_date;

create or replace function public.sync_ad_spend_date_columns()
returns trigger
language plpgsql
as $$
begin
  if new.date is null and new.recorded_at is not null then
    new.date := new.recorded_at;
  end if;

  if new.recorded_at is null and new.date is not null then
    new.recorded_at := new.date;
  end if;

  if new.date is null then
    new.date := current_date;
  end if;

  if new.recorded_at is null then
    new.recorded_at := new.date;
  end if;

  if new.platform is null or btrim(new.platform) = '' then
    new.platform := 'meta';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_sync_ad_spend_date_columns on public.ad_spend_daily;
create trigger trg_sync_ad_spend_date_columns
before insert or update on public.ad_spend_daily
for each row
execute function public.sync_ad_spend_date_columns();

create index if not exists idx_ad_spend_daily_tenant_platform_date
  on public.ad_spend_daily (tenant_id, platform, date);

-- ---------------------------------------------------------
-- SECTION 4 — HIGH SCALE INDEX STRATEGY
-- ---------------------------------------------------------
create index if not exists idx_sales_tenant_confirmed_at_desc
  on public.sales (tenant_id, confirmed_at desc);

create index if not exists idx_sales_ad_confirmed_at_desc
  on public.sales (ad_id, confirmed_at desc);

create index if not exists idx_sales_tenant_ad_confirmed_at
  on public.sales (tenant_id, ad_id, confirmed_at);

create index if not exists idx_clicks_tenant_ad_created_at
  on public.clicks (tenant_id, ad_id, created_at);

create index if not exists idx_ad_spend_daily_tenant_date
  on public.ad_spend_daily (tenant_id, date);

create index if not exists idx_sales_click_id
  on public.sales (click_id);

-- Optional helper for hot path (confirmed only)
create index if not exists idx_sales_confirmed_tenant_ad_confirmed_at
  on public.sales (tenant_id, ad_id, confirmed_at desc)
  where status = 'confirmed';

-- ---------------------------------------------------------
-- SECTION 5 — ATTRIBUTION WINDOW
-- ---------------------------------------------------------
create or replace view public.sales_attributed as
select
  s.id as sale_id,
  s.tenant_id,
  s.ad_id,
  s.click_id,
  c.created_at as click_created_at,
  s.created_at as sale_created_at,
  s.confirmed_at,
  (coalesce(s.value, 0) - coalesce(s.refund_amount, 0))::numeric(14, 2) as net_revenue
from public.sales s
join public.clicks c
  on c.id = s.click_id
 and c.tenant_id = s.tenant_id
 and c.ad_id = s.ad_id
where s.status = 'confirmed'
  and s.confirmed_at is not null
  and s.confirmed_at between c.created_at and (c.created_at + interval '7 days');

-- ---------------------------------------------------------
-- SECTION 6 — DAILY SALES AGGREGATION
-- ---------------------------------------------------------
drop materialized view if exists public.sales_daily_agg;

create materialized view public.sales_daily_agg as
select
  s.tenant_id,
  s.ad_id,
  coalesce(s.confirmed_at, s.created_at)::date as day,
  count(*)::int as total_sales,
  count(*) filter (where s.status = 'confirmed')::int as confirmed_sales,
  coalesce(
    sum((coalesce(s.value, 0) - coalesce(s.refund_amount, 0)))
      filter (where s.status = 'confirmed'),
    0
  )::numeric(14, 2) as net_revenue,
  case
    when count(*) = 0 then 0::numeric
    else (
      (count(*) filter (where s.status = 'confirmed'))::numeric
      / count(*)::numeric
    )
  end::numeric(10, 6) as approval_rate
from public.sales s
group by s.tenant_id, s.ad_id, coalesce(s.confirmed_at, s.created_at)::date;

create unique index if not exists idx_sales_daily_agg_tenant_ad_day
  on public.sales_daily_agg (tenant_id, ad_id, day);

create index if not exists idx_sales_daily_agg_tenant_day
  on public.sales_daily_agg (tenant_id, day);

-- ---------------------------------------------------------
-- SECTION 7 — ROLLING ROAS WINDOWS
-- ---------------------------------------------------------
drop materialized view if exists public.roas_7d;
drop materialized view if exists public.roas_30d;

create materialized view public.roas_7d as
with sales_window as (
  select
    sda.tenant_id,
    sda.ad_id,
    sum(sda.confirmed_sales)::int as sales_7d,
    sum(sda.net_revenue)::numeric(14, 2) as revenue_7d
  from public.sales_daily_agg sda
  where sda.day >= (current_date - interval '6 day')::date
  group by sda.tenant_id, sda.ad_id
),
spend_window as (
  select
    d.tenant_id,
    d.ad_id,
    sum(coalesce(d.spend, 0))::numeric(14, 2) as spend_7d
  from public.ad_spend_daily d
  where coalesce(d.date, d.recorded_at) >= (current_date - interval '6 day')::date
  group by d.tenant_id, d.ad_id
),
keys as (
  select tenant_id, ad_id from sales_window
  union
  select tenant_id, ad_id from spend_window
)
select
  k.tenant_id,
  k.ad_id,
  coalesce(sw.sales_7d, 0)::int as sales_7d,
  coalesce(sw.revenue_7d, 0)::numeric(14, 2) as revenue_7d,
  coalesce(pw.spend_7d, 0)::numeric(14, 2) as spend_7d,
  case
    when coalesce(pw.spend_7d, 0) > 0
      then (coalesce(sw.revenue_7d, 0) / pw.spend_7d)::numeric(14, 6)
    else 0::numeric
  end as roas_7d
from keys k
left join sales_window sw
  on sw.tenant_id = k.tenant_id
 and sw.ad_id = k.ad_id
left join spend_window pw
  on pw.tenant_id = k.tenant_id
 and pw.ad_id = k.ad_id;

create unique index if not exists idx_roas_7d_tenant_ad
  on public.roas_7d (tenant_id, ad_id);

create materialized view public.roas_30d as
with sales_window as (
  select
    sda.tenant_id,
    sda.ad_id,
    sum(sda.confirmed_sales)::int as sales_30d,
    sum(sda.net_revenue)::numeric(14, 2) as revenue_30d
  from public.sales_daily_agg sda
  where sda.day >= (current_date - interval '29 day')::date
  group by sda.tenant_id, sda.ad_id
),
spend_window as (
  select
    d.tenant_id,
    d.ad_id,
    sum(coalesce(d.spend, 0))::numeric(14, 2) as spend_30d
  from public.ad_spend_daily d
  where coalesce(d.date, d.recorded_at) >= (current_date - interval '29 day')::date
  group by d.tenant_id, d.ad_id
),
keys as (
  select tenant_id, ad_id from sales_window
  union
  select tenant_id, ad_id from spend_window
)
select
  k.tenant_id,
  k.ad_id,
  coalesce(sw.sales_30d, 0)::int as sales_30d,
  coalesce(sw.revenue_30d, 0)::numeric(14, 2) as revenue_30d,
  coalesce(pw.spend_30d, 0)::numeric(14, 2) as spend_30d,
  case
    when coalesce(pw.spend_30d, 0) > 0
      then (coalesce(sw.revenue_30d, 0) / pw.spend_30d)::numeric(14, 6)
    else 0::numeric
  end as roas_30d
from keys k
left join sales_window sw
  on sw.tenant_id = k.tenant_id
 and sw.ad_id = k.ad_id
left join spend_window pw
  on pw.tenant_id = k.tenant_id
 and pw.ad_id = k.ad_id;

create unique index if not exists idx_roas_30d_tenant_ad
  on public.roas_30d (tenant_id, ad_id);

-- Harden direct access to analytics materialized views (service role only)
revoke all on public.sales_daily_agg from public;
revoke all on public.sales_daily_agg from anon;
revoke all on public.sales_daily_agg from authenticated;
grant select on public.sales_daily_agg to service_role;

revoke all on public.roas_7d from public;
revoke all on public.roas_7d from anon;
revoke all on public.roas_7d from authenticated;
grant select on public.roas_7d to service_role;

revoke all on public.roas_30d from public;
revoke all on public.roas_30d from anon;
revoke all on public.roas_30d from authenticated;
grant select on public.roas_30d to service_role;

-- ---------------------------------------------------------
-- SECTION 10 — DASHBOARD CACHE (created before engine/view usage)
-- ---------------------------------------------------------
create table if not exists public.dashboard_cache (
  tenant_id uuid not null,
  ad_id uuid not null,
  ad_name text,
  roas_7d numeric(14, 6) not null default 0,
  roas_30d numeric(14, 6) not null default 0,
  total_sales int not null default 0,
  approval_rate numeric(10, 6) not null default 0,
  net_revenue numeric(14, 2) not null default 0,
  fatigue_score numeric(10, 6) not null default 0,
  decision text not null,
  confidence text not null,
  updated_at timestamptz not null default now(),
  primary key (tenant_id, ad_id)
);

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'dashboard_cache_ad_tenant_fk'
      and conrelid = 'public.dashboard_cache'::regclass
  ) then
    alter table public.dashboard_cache
      add constraint dashboard_cache_ad_tenant_fk
      foreign key (ad_id, tenant_id)
      references public.ads (id, tenant_id)
      on delete cascade;
  end if;
end
$$;

create index if not exists idx_dashboard_cache_tenant_updated_at
  on public.dashboard_cache (tenant_id, updated_at desc);

alter table public.dashboard_cache enable row level security;
alter table public.dashboard_cache force row level security;

drop policy if exists dashboard_cache_tenant_isolation on public.dashboard_cache;
create policy dashboard_cache_tenant_isolation
on public.dashboard_cache
for all
using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));

revoke all on table public.dashboard_cache from public;
revoke all on table public.dashboard_cache from anon;
revoke all on table public.dashboard_cache from authenticated;
grant select on table public.dashboard_cache to authenticated;
grant select, insert, update, delete on table public.dashboard_cache to service_role;

-- ---------------------------------------------------------
-- SECTION 11 — DECISION ENGINE
-- ---------------------------------------------------------
alter table public.ad_decisions
  add column if not exists roas_7d numeric(14, 6) default 0,
  add column if not exists roas_30d numeric(14, 6) default 0,
  add column if not exists approval_rate numeric(10, 6) default 0,
  add column if not exists net_revenue numeric(14, 2) default 0,
  add column if not exists total_clicks int default 0;

create or replace function public.process_ad_decisions()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  drop table if exists tmp_decision_rows;

  create temporary table tmp_decision_rows
  on commit drop
  as
  with sales_rollup_30d as (
    select
      sda.tenant_id,
      sda.ad_id,
      sum(sda.total_sales)::int as total_sales_30d,
      sum(sda.confirmed_sales)::int as confirmed_sales_30d,
      sum(sda.net_revenue)::numeric(14, 2) as net_revenue_30d,
      case
        when sum(sda.total_sales) = 0 then 0::numeric
        else (sum(sda.confirmed_sales)::numeric / sum(sda.total_sales)::numeric)
      end::numeric(10, 6) as approval_rate_30d
    from public.sales_daily_agg sda
    where sda.day >= (current_date - interval '29 day')::date
    group by sda.tenant_id, sda.ad_id
  ),
  click_rollup_30d as (
    select
      c.tenant_id,
      c.ad_id,
      count(*)::int as clicks_30d
    from public.clicks c
    where c.created_at >= (now() - interval '30 day')
    group by c.tenant_id, c.ad_id
  ),
  fatigue_rollup_30d as (
    select
      d.tenant_id,
      d.ad_id,
      greatest(
        0::numeric,
        least(
          1::numeric,
          (
            (coalesce(avg(d.frequency), 0) / 5::numeric) +
            (coalesce(avg(d.cpm), 0) / 100::numeric) +
            (greatest(0::numeric, 0.03::numeric - coalesce(avg(d.ctr), 0)) / 0.03::numeric)
          ) / 3::numeric
        )
      )::numeric(10, 6) as fatigue_score_30d
    from public.ad_spend_daily d
    where coalesce(d.date, d.recorded_at) >= (current_date - interval '29 day')::date
    group by d.tenant_id, d.ad_id
  ),
  merged as (
    select
      a.tenant_id,
      a.id as ad_id,
      a.name as ad_name,
      coalesce(r7.sales_7d, 0)::int as sales_7d,
      coalesce(r7.revenue_7d, 0)::numeric(14, 2) as revenue_7d,
      coalesce(r7.spend_7d, 0)::numeric(14, 2) as spend_7d,
      coalesce(r7.roas_7d, 0)::numeric(14, 6) as roas_7d,
      coalesce(r30.sales_30d, 0)::int as sales_30d,
      coalesce(r30.revenue_30d, 0)::numeric(14, 2) as revenue_30d,
      coalesce(r30.spend_30d, 0)::numeric(14, 2) as spend_30d,
      coalesce(r30.roas_30d, 0)::numeric(14, 6) as roas_30d,
      coalesce(sr.total_sales_30d, 0)::int as total_sales_30d,
      coalesce(sr.confirmed_sales_30d, 0)::int as confirmed_sales_30d,
      coalesce(sr.net_revenue_30d, 0)::numeric(14, 2) as net_revenue_30d,
      coalesce(sr.approval_rate_30d, 0)::numeric(10, 6) as approval_rate_30d,
      coalesce(cr.clicks_30d, 0)::int as clicks_30d,
      coalesce(fr.fatigue_score_30d, 0)::numeric(10, 6) as fatigue_score_30d
    from public.ads a
    left join public.roas_7d r7
      on r7.tenant_id = a.tenant_id
     and r7.ad_id = a.id
    left join public.roas_30d r30
      on r30.tenant_id = a.tenant_id
     and r30.ad_id = a.id
    left join sales_rollup_30d sr
      on sr.tenant_id = a.tenant_id
     and sr.ad_id = a.id
    left join click_rollup_30d cr
      on cr.tenant_id = a.tenant_id
     and cr.ad_id = a.id
    left join fatigue_rollup_30d fr
      on fr.tenant_id = a.tenant_id
     and fr.ad_id = a.id
  ),
  eligible as (
    -- SECTION 8 — DECISION STABILITY RULES
    select *
    from merged
    where sales_30d >= 5
      and clicks_30d >= 50
  )
  select
    e.tenant_id,
    e.ad_id,
    e.ad_name,
    e.roas_7d,
    e.roas_30d,
    e.sales_30d,
    e.clicks_30d,
    e.approval_rate_30d,
    e.net_revenue_30d,
    e.fatigue_score_30d,
    e.spend_30d,
    case
      when e.roas_30d >= 3 then 'SCALE'
      when e.roas_30d >= 1 then 'MAINTAIN'
      else 'REDUCE'
    end as decision,
    case
      when e.sales_30d >= 20 and e.clicks_30d >= 200 then 'high'
      when e.sales_30d >= 10 and e.clicks_30d >= 100 then 'medium'
      else 'low'
    end as confidence
  from eligible e;

  insert into public.ad_decisions (
    ad_id,
    tenant_id,
    roas,
    roas_7d,
    roas_30d,
    total_sales,
    total_clicks,
    approval_rate,
    net_revenue,
    fatigue_score,
    marginal_profit,
    decision,
    confidence,
    calculated_at
  )
  select
    t.ad_id,
    t.tenant_id,
    t.roas_30d,
    t.roas_7d,
    t.roas_30d,
    t.sales_30d,
    t.clicks_30d,
    t.approval_rate_30d,
    t.net_revenue_30d,
    t.fatigue_score_30d,
    (t.net_revenue_30d - coalesce(t.spend_30d, 0))::numeric(14, 2) as marginal_profit,
    t.decision,
    t.confidence,
    now()
  from tmp_decision_rows t
  on conflict (ad_id, tenant_id)
  do update set
    roas = excluded.roas,
    roas_7d = excluded.roas_7d,
    roas_30d = excluded.roas_30d,
    total_sales = excluded.total_sales,
    total_clicks = excluded.total_clicks,
    approval_rate = excluded.approval_rate,
    net_revenue = excluded.net_revenue,
    fatigue_score = excluded.fatigue_score,
    marginal_profit = excluded.marginal_profit,
    decision = excluded.decision,
    confidence = excluded.confidence,
    calculated_at = excluded.calculated_at;

  insert into public.dashboard_cache (
    tenant_id,
    ad_id,
    ad_name,
    roas_7d,
    roas_30d,
    total_sales,
    approval_rate,
    net_revenue,
    fatigue_score,
    decision,
    confidence,
    updated_at
  )
  select
    t.tenant_id,
    t.ad_id,
    t.ad_name,
    t.roas_7d,
    t.roas_30d,
    t.sales_30d,
    t.approval_rate_30d,
    t.net_revenue_30d,
    t.fatigue_score_30d,
    t.decision,
    t.confidence,
    now()
  from tmp_decision_rows t
  on conflict (tenant_id, ad_id)
  do update set
    ad_name = excluded.ad_name,
    roas_7d = excluded.roas_7d,
    roas_30d = excluded.roas_30d,
    total_sales = excluded.total_sales,
    approval_rate = excluded.approval_rate,
    net_revenue = excluded.net_revenue,
    fatigue_score = excluded.fatigue_score,
    decision = excluded.decision,
    confidence = excluded.confidence,
    updated_at = excluded.updated_at;

  -- Compatibilidade temporária com o cache legado
  insert into public.ad_decisions_cache (
    ad_id,
    tenant_id,
    roas,
    total_sales,
    decision,
    confidence,
    calculated_at
  )
  select
    t.ad_id,
    t.tenant_id,
    t.roas_30d,
    t.sales_30d,
    t.decision,
    t.confidence,
    now()
  from tmp_decision_rows t
  on conflict (ad_id, tenant_id)
  do update set
    roas = excluded.roas,
    total_sales = excluded.total_sales,
    decision = excluded.decision,
    confidence = excluded.confidence,
    calculated_at = excluded.calculated_at;

  -- Remove decisões antigas de anúncios que não atingem mais a amostra mínima
  delete from public.ad_decisions d
  where exists (
      select 1
      from public.ads a
      where a.id = d.ad_id
        and a.tenant_id = d.tenant_id
    )
    and not exists (
      select 1
      from tmp_decision_rows t
      where t.ad_id = d.ad_id
        and t.tenant_id = d.tenant_id
    );

  delete from public.dashboard_cache dc
  where exists (
      select 1
      from public.ads a
      where a.id = dc.ad_id
        and a.tenant_id = dc.tenant_id
    )
    and not exists (
      select 1
      from tmp_decision_rows t
      where t.ad_id = dc.ad_id
        and t.tenant_id = dc.tenant_id
    );
end;
$$;

revoke all on function public.process_ad_decisions() from public;
grant execute on function public.process_ad_decisions() to service_role;

-- ---------------------------------------------------------
-- SECTION 9 — DECISION EXPLANATION VIEW
-- ---------------------------------------------------------
create or replace view public.ad_decision_full as
select
  d.tenant_id,
  d.ad_id,
  a.name as ad_name,
  d.decision,
  d.confidence,
  d.total_sales,
  d.total_clicks,
  d.approval_rate,
  d.net_revenue,
  d.fatigue_score,
  coalesce(r7.roas_7d, d.roas_7d, 0)::numeric(14, 6) as roas_7d,
  coalesce(r30.roas_30d, d.roas_30d, 0)::numeric(14, 6) as roas_30d,
  d.calculated_at,
  concat(
    'ROAS ', round(coalesce(r30.roas_30d, d.roas_30d, 0)::numeric, 1),
    'x | Sales ', coalesce(d.total_sales, 0),
    ' | Approval ', round((coalesce(d.approval_rate, 0) * 100)::numeric, 0),
    '%'
  ) as explanation
from public.ad_decisions d
join public.ads a
  on a.id = d.ad_id
 and a.tenant_id = d.tenant_id
left join public.roas_7d r7
  on r7.tenant_id = d.tenant_id
 and r7.ad_id = d.ad_id
left join public.roas_30d r30
  on r30.tenant_id = d.tenant_id
 and r30.ad_id = d.ad_id;

-- ---------------------------------------------------------
-- SECTION 12 — MATERIALIZED VIEW REFRESH
-- ---------------------------------------------------------
create or replace function public.refresh_analytics_views()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  begin
    refresh materialized view concurrently public.sales_daily_agg;
  exception
    when object_not_in_prerequisite_state
      or feature_not_supported
      or invalid_transaction_state then
      refresh materialized view public.sales_daily_agg;
  end;

  begin
    refresh materialized view concurrently public.roas_7d;
  exception
    when object_not_in_prerequisite_state
      or feature_not_supported
      or invalid_transaction_state then
      refresh materialized view public.roas_7d;
  end;

  begin
    refresh materialized view concurrently public.roas_30d;
  exception
    when object_not_in_prerequisite_state
      or feature_not_supported
      or invalid_transaction_state then
      refresh materialized view public.roas_30d;
  end;
end;
$$;

revoke all on function public.refresh_analytics_views() from public;
grant execute on function public.refresh_analytics_views() to service_role;

-- Keep existing cron pipeline entrypoint but route to new analytics refresh
create or replace function public.run_decision_pipeline()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.refresh_analytics_views();
  perform public.process_ad_decisions();
end;
$$;

revoke all on function public.run_decision_pipeline() from public;
grant execute on function public.run_decision_pipeline() to service_role;

-- ---------------------------------------------------------
-- SECTION 13 — OPTIONAL PARTITION STRATEGY (NOT APPLIED)
-- ---------------------------------------------------------
-- The following statements are examples only. Keep commented unless scheduled migration window is approved.
--
-- -- 1) Create partitioned parent table (new)
-- create table public.sales_partitioned (
--   like public.sales including defaults including constraints
-- ) partition by range (created_at);
--
-- -- 2) Create monthly partitions
-- create table public.sales_2026_01 partition of public.sales_partitioned
--   for values from ('2026-01-01') to ('2026-02-01');
--
-- create table public.sales_2026_02 partition of public.sales_partitioned
--   for values from ('2026-02-01') to ('2026-03-01');
--
-- -- 3) Migrate data by month in controlled batches
-- -- insert into public.sales_partitioned
-- -- select * from public.sales
-- -- where created_at >= '2026-01-01' and created_at < '2026-03-01';
--
-- -- 4) Swap tables in maintenance window (rename + dependency refresh)
-- -- alter table public.sales rename to sales_legacy;
-- -- alter table public.sales_partitioned rename to sales;

commit;
