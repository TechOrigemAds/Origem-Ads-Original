create or replace function public.process_ad_decisions()
returns void
language plpgsql
security definer
set search_path = 'public'
as $function$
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
  canonical_spend_daily as (
    select
      amd.tenant_id,
      amd.ad_id,
      amd.date as day,
      coalesce(amd.spend, 0)::numeric as spend,
      case
        when coalesce(amd.impressions, 0) <= 0 then 0::numeric
        else (coalesce(amd.clicks, 0)::numeric / nullif(amd.impressions::numeric, 0))
      end::numeric as ctr,
      case
        when coalesce(amd.impressions, 0) <= 0 then 0::numeric
        else ((coalesce(amd.spend, 0)::numeric * 1000::numeric) / nullif(amd.impressions::numeric, 0))
      end::numeric as cpm,
      null::numeric as frequency
    from public.ad_metrics_daily amd
    where amd.date >= (current_date - interval '29 day')::date
  ),
  compatibility_spend_daily as (
    select
      d.tenant_id,
      d.ad_id,
      coalesce(d.date, d.recorded_at) as day,
      coalesce(d.spend, 0)::numeric as spend,
      coalesce(d.ctr, 0)::numeric as ctr,
      coalesce(d.cpm, 0)::numeric as cpm,
      d.frequency::numeric as frequency
    from public.ad_spend_daily d
    where coalesce(d.date, d.recorded_at) >= (current_date - interval '29 day')::date
      and not exists (
        select 1
        from public.ad_metrics_daily amd
        where amd.tenant_id = d.tenant_id
          and amd.ad_id = d.ad_id
          and amd.date = coalesce(d.date, d.recorded_at)
      )
  ),
  spend_daily_30d as (
    select * from canonical_spend_daily
    union all
    select * from compatibility_spend_daily
  ),
  spend_rollup_30d as (
    select
      d.tenant_id,
      d.ad_id,
      sum(case when d.day >= (current_date - interval '6 day')::date then d.spend else 0 end)::numeric(14, 2) as spend_7d,
      sum(case when d.day >= (current_date - interval '29 day')::date then d.spend else 0 end)::numeric(14, 2) as spend_30d
    from spend_daily_30d d
    group by d.tenant_id, d.ad_id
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
    from spend_daily_30d d
    group by d.tenant_id, d.ad_id
  ),
  merged as (
    select
      a.tenant_id,
      a.id as ad_id,
      a.name as ad_name,
      coalesce(ap7.sales, r7.sales_7d, 0)::int as sales_7d,
      coalesce(ap7.revenue, r7.revenue_7d, 0)::numeric(14, 2) as revenue_7d,
      coalesce(sp30.spend_7d, r7.spend_7d, 0)::numeric(14, 2) as spend_7d,
      coalesce(r7.roas_7d, 0)::numeric(14, 6) as roas_7d,
      coalesce(r30.sales_30d, 0)::int as sales_30d,
      coalesce(r30.revenue_30d, 0)::numeric(14, 2) as revenue_30d,
      coalesce(sp30.spend_30d, r30.spend_30d, 0)::numeric(14, 2) as spend_30d,
      coalesce(r30.roas_30d, 0)::numeric(14, 6) as roas_30d,
      coalesce(sr.total_sales_30d, 0)::int as total_sales_30d,
      coalesce(sr.confirmed_sales_30d, 0)::int as confirmed_sales_30d,
      coalesce(sr.net_revenue_30d, 0)::numeric(14, 2) as net_revenue_30d,
      coalesce(sr.approval_rate_30d, 0)::numeric(10, 6) as approval_rate_30d,
      coalesce(cr.clicks_30d, 0)::int as clicks_30d,
      coalesce(fr.fatigue_score_30d, 0)::numeric(10, 6) as fatigue_score_30d
    from public.ads a
    left join public.ad_performance_7d ap7
      on ap7.tenant_id = a.tenant_id
     and ap7.ad_id = a.id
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
    left join spend_rollup_30d sp30
      on sp30.tenant_id = a.tenant_id
     and sp30.ad_id = a.id
  ),
  eligible as (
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
$function$;
