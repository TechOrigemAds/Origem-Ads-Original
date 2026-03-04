-- Origem Ads - Daily Operations Checklist (5 queries)
--
-- Instrução:
-- 1) Copie o TENANT_ID e substitua no CTE "p" de cada query.
-- 2) Rode no Supabase SQL Editor.
--
-- Exemplo de tenant placeholder:
-- '00000000-0000-0000-0000-000000000000'::uuid

-- =========================================================
-- QUERY 1: Funnel de ingestão (últimas 24h)
-- Objetivo: confirmar entrada de tráfego e vendas confirmadas.
-- =========================================================
with p as (
  select '00000000-0000-0000-0000-000000000000'::uuid as tenant_id
),
tracking as (
  select count(*)::int as tracking_sessions_24h
  from public.tracking_sessions ts
  join p on p.tenant_id = ts.tenant_id
  where ts.created_at >= now() - interval '24 hours'
),
clicks as (
  select count(*)::int as clicks_24h
  from public.clicks c
  join p on p.tenant_id = c.tenant_id
  where c.created_at >= now() - interval '24 hours'
),
sales as (
  select
    count(*)::int as confirmed_sales_24h,
    coalesce(sum(s.revenue), 0)::numeric(14,2) as confirmed_revenue_24h
  from public.sales s
  join p on p.tenant_id = s.tenant_id
  where s.status = 'confirmed'
    and s.confirmed_at >= now() - interval '24 hours'
)
select
  t.tracking_sessions_24h,
  c.clicks_24h,
  s.confirmed_sales_24h,
  s.confirmed_revenue_24h,
  case when c.clicks_24h = 0 then 0
       else round((s.confirmed_sales_24h::numeric / c.clicks_24h::numeric) * 100, 2)
  end as sales_per_click_pct
from tracking t, clicks c, sales s;

-- =========================================================
-- QUERY 2: Frescor do dashboard_cache
-- Objetivo: detectar atraso de pipeline/cache.
-- =========================================================
with p as (
  select '00000000-0000-0000-0000-000000000000'::uuid as tenant_id
),
cache as (
  select
    count(*)::int as cache_rows,
    max(dc.updated_at) as last_update
  from public.dashboard_cache dc
  join p on p.tenant_id = dc.tenant_id
)
select
  cache_rows,
  last_update,
  case
    when last_update is null then null
    else round(extract(epoch from (now() - last_update)) / 60.0, 2)
  end as stale_minutes,
  case
    when last_update is null then 'EMPTY'
    when now() - last_update <= interval '10 minutes' then 'HEALTHY'
    when now() - last_update <= interval '30 minutes' then 'WARNING'
    else 'CRITICAL'
  end as cache_health
from cache;

-- =========================================================
-- QUERY 3: Distribuição de decisões e confiança
-- Objetivo: acompanhar mix SCALE/MAINTAIN/REDUCE e qualidade de decisão.
-- =========================================================
with p as (
  select '00000000-0000-0000-0000-000000000000'::uuid as tenant_id
)
select
  dc.decision,
  dc.confidence,
  count(*)::int as ads,
  round(avg(dc.roas_30d)::numeric, 2) as avg_roas_30d,
  coalesce(sum(dc.net_revenue), 0)::numeric(14,2) as total_net_revenue
from public.dashboard_cache dc
join p on p.tenant_id = dc.tenant_id
group by dc.decision, dc.confidence
order by dc.decision, dc.confidence;

-- =========================================================
-- QUERY 4: Elegíveis vs decididos (regra de estabilidade)
-- Objetivo: garantir que ads elegíveis (>=5 sales, >=50 clicks) estão no cache.
-- =========================================================
with p as (
  select '00000000-0000-0000-0000-000000000000'::uuid as tenant_id
),
sales_30d as (
  select
    sda.ad_id,
    sum(sda.confirmed_sales)::int as sales_30d
  from public.sales_daily_agg sda
  join p on p.tenant_id = sda.tenant_id
  where sda.day >= (current_date - interval '29 days')::date
  group by sda.ad_id
),
clicks_30d as (
  select
    c.ad_id,
    count(*)::int as clicks_30d
  from public.clicks c
  join p on p.tenant_id = c.tenant_id
  where c.created_at >= now() - interval '30 days'
  group by c.ad_id
),
eligible as (
  select a.id as ad_id
  from public.ads a
  join p on p.tenant_id = a.tenant_id
  left join sales_30d s on s.ad_id = a.id
  left join clicks_30d c on c.ad_id = a.id
  where coalesce(s.sales_30d, 0) >= 5
    and coalesce(c.clicks_30d, 0) >= 50
),
decided as (
  select dc.ad_id
  from public.dashboard_cache dc
  join p on p.tenant_id = dc.tenant_id
),
missing as (
  select e.ad_id
  from eligible e
  left join decided d on d.ad_id = e.ad_id
  where d.ad_id is null
)
select
  (select count(*) from eligible)::int as eligible_ads,
  (select count(*) from decided)::int as decided_ads,
  (select count(*) from missing)::int as eligible_missing_in_cache,
  (select array_agg(ad_id) from (select ad_id from missing limit 20) x) as sample_missing_ad_ids;

-- =========================================================
-- QUERY 5: Saúde do cron job de decisão
-- Objetivo: confirmar agendamento e falhas recentes da pipeline.
-- =========================================================
select
  j.jobid,
  j.jobname,
  j.schedule,
  j.active,
  max(r.start_time) as last_start_time,
  max(r.end_time) as last_end_time,
  (array_agg(r.status order by r.start_time desc))[1] as last_run_status,
  count(*) filter (
    where r.status = 'failed'
      and r.start_time >= now() - interval '24 hours'
  )::int as failures_24h
from cron.job j
left join cron.job_run_details r
  on r.jobid = j.jobid
where j.jobname = 'origem-ads-decision-pipeline-5m'
group by j.jobid, j.jobname, j.schedule, j.active;
