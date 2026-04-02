create or replace function public.refresh_ad_features_daily(
  p_from date default ((current_date - interval '30 days'))::date,
  p_to date default current_date
)
returns void
language plpgsql
security definer
set search_path = 'public'
as $function$
begin
	insert into public.ad_features_daily (
		ad_id,
		tenant_id,
		date,
		spend,
		revenue,
		sales,
		roas,
		ctr,
		cpm,
		frequency,
		fatigue_score,
		created_at
	)
	with sales_daily as (
		select
			s.ad_id,
			s.tenant_id,
			s.created_at::date as date,
			count(*)::int as sales,
			sum(coalesce(s.revenue, 0))::numeric(14, 2) as revenue
		from public.sales s
		where s.created_at::date between p_from and p_to
		group by s.ad_id, s.tenant_id, s.created_at::date
	),
	canonical_spend_daily as (
		select
			amd.ad_id,
			amd.tenant_id,
			amd.date as date,
			sum(coalesce(amd.spend, 0))::numeric(14, 2) as spend,
			avg(
        case
          when coalesce(amd.impressions, 0) <= 0 then 0::numeric
          else (coalesce(amd.clicks, 0)::numeric / nullif(amd.impressions::numeric, 0))
        end
      )::numeric(10, 6) as ctr,
			avg(
        case
          when coalesce(amd.impressions, 0) <= 0 then 0::numeric
          else ((coalesce(amd.spend, 0)::numeric * 1000::numeric) / nullif(amd.impressions::numeric, 0))
        end
      )::numeric(14, 6) as cpm,
			null::numeric(14, 6) as frequency
		from public.ad_metrics_daily amd
		where amd.date between p_from and p_to
		group by amd.ad_id, amd.tenant_id, amd.date
	),
	compatibility_spend_daily as (
		select
			d.ad_id,
			d.tenant_id,
			coalesce(d.date, d.recorded_at) as date,
			sum(coalesce(d.spend, 0))::numeric(14, 2) as spend,
			avg(coalesce(d.ctr, 0))::numeric(10, 6) as ctr,
			avg(coalesce(d.cpm, 0))::numeric(14, 6) as cpm,
			avg(coalesce(d.frequency, 0))::numeric(14, 6) as frequency
		from public.ad_spend_daily d
		where coalesce(d.date, d.recorded_at) between p_from and p_to
      and not exists (
        select 1
        from public.ad_metrics_daily amd
        where amd.tenant_id = d.tenant_id
          and amd.ad_id = d.ad_id
          and amd.date = coalesce(d.date, d.recorded_at)
      )
		group by d.ad_id, d.tenant_id, coalesce(d.date, d.recorded_at)
	),
	spend_daily as (
		select * from canonical_spend_daily
		union all
		select * from compatibility_spend_daily
	),
	merged as (
		select
			coalesce(sd.ad_id, sp.ad_id) as ad_id,
			coalesce(sd.tenant_id, sp.tenant_id) as tenant_id,
			coalesce(sd.date, sp.date) as date,
			coalesce(sp.spend, 0)::numeric(14, 2) as spend,
			coalesce(sd.revenue, 0)::numeric(14, 2) as revenue,
			coalesce(sd.sales, 0)::int as sales,
			coalesce(sp.ctr, 0)::numeric(10, 6) as ctr,
			coalesce(sp.cpm, 0)::numeric(14, 6) as cpm,
			coalesce(sp.frequency, 0)::numeric(14, 6) as frequency
		from sales_daily sd
		full join spend_daily sp
			on sd.ad_id = sp.ad_id
		 and sd.tenant_id = sp.tenant_id
		 and sd.date = sp.date
	)
	select
		m.ad_id,
		m.tenant_id,
		m.date,
		m.spend,
		m.revenue,
		m.sales,
		case when m.spend > 0 then (m.revenue / m.spend)::numeric(14, 6) else 0::numeric end as roas,
		m.ctr,
		m.cpm,
		m.frequency,
		greatest(
			0::numeric,
			least(
				1::numeric,
				(
					(coalesce(m.frequency, 0) / 5::numeric) +
					(coalesce(m.cpm, 0) / 100::numeric) +
					(greatest(0::numeric, 0.03::numeric - coalesce(m.ctr, 0)) / 0.03::numeric)
				) / 3::numeric
			)
		)::numeric(10, 6) as fatigue_score,
		now()
	from merged m
	where m.ad_id is not null
		and m.tenant_id is not null
		and m.date is not null
	on conflict (ad_id, date)
	do update set
		tenant_id = excluded.tenant_id,
		spend = excluded.spend,
		revenue = excluded.revenue,
		sales = excluded.sales,
		roas = excluded.roas,
		ctr = excluded.ctr,
		cpm = excluded.cpm,
		frequency = excluded.frequency,
		fatigue_score = excluded.fatigue_score,
		created_at = now();
end;
$function$;
