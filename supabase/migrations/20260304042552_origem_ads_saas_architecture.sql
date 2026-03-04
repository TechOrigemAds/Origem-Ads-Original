-- Origem Ads SaaS database architecture
-- Focus: multi-tenant security, fast dashboard queries, scalable aggregations

begin;

create extension if not exists pgcrypto;

do $$
begin
	create extension if not exists pg_cron;
exception
	when insufficient_privilege then
		raise notice 'pg_cron extension could not be enabled by current role.';
end
$$;

create table if not exists public.user_tenants (
	user_id uuid not null references auth.users (id) on delete cascade,
	tenant_id uuid not null,
	created_at timestamptz not null default now(),
	primary key (user_id, tenant_id)
);

create table if not exists public.ads (
	id uuid primary key default gen_random_uuid(),
	tenant_id uuid not null,
	platform text,
	name text,
	created_at timestamptz not null default now()
);

alter table public.ads add column if not exists tenant_id uuid;
alter table public.ads add column if not exists platform text;
alter table public.ads add column if not exists name text;
alter table public.ads add column if not exists created_at timestamptz not null default now();

do $$
begin
	if not exists (
		select 1
		from pg_constraint
		where conname = 'ads_id_tenant_unique'
			and conrelid = 'public.ads'::regclass
	) then
		alter table public.ads
			add constraint ads_id_tenant_unique unique (id, tenant_id);
	end if;
end
$$;

create table if not exists public.clicks (
	id uuid primary key default gen_random_uuid(),
	ad_id uuid not null,
	tenant_id uuid not null,
	tracking_id text,
	channel text,
	created_at timestamptz not null default now()
);

create table if not exists public.sales (
	id uuid primary key default gen_random_uuid(),
	tenant_id uuid not null,
	ad_id uuid not null,
	revenue numeric(14, 2) not null default 0,
	margin numeric(14, 2),
	created_at timestamptz not null default now(),
	constraint sales_revenue_non_negative check (revenue >= 0)
);

create table if not exists public.ad_spend_daily (
	id uuid primary key default gen_random_uuid(),
	tenant_id uuid not null,
	ad_id uuid not null,
	spend numeric(14, 2) not null default 0,
	impressions int,
	clicks int,
	ctr numeric(10, 6),
	cpm numeric(14, 6),
	frequency numeric(14, 6),
	recorded_at date not null,
	constraint ad_spend_daily_spend_non_negative check (spend >= 0)
);

create table if not exists public.ad_features_daily (
	ad_id uuid not null,
	tenant_id uuid not null,
	date date not null,
	spend numeric(14, 2) not null default 0,
	revenue numeric(14, 2) not null default 0,
	sales int not null default 0,
	roas numeric(14, 6) not null default 0,
	ctr numeric(10, 6),
	cpm numeric(14, 6),
	frequency numeric(14, 6),
	fatigue_score numeric(10, 6),
	created_at timestamptz not null default now(),
	primary key (ad_id, date)
);

create table if not exists public.ad_decisions (
	ad_id uuid not null,
	tenant_id uuid not null,
	roas numeric(14, 6) not null default 0,
	total_sales int not null default 0,
	fatigue_score numeric(10, 6) not null default 0,
	marginal_profit numeric(14, 2) not null default 0,
	decision text not null,
	confidence text not null,
	calculated_at timestamptz not null default now(),
	primary key (ad_id, tenant_id)
);

create table if not exists public.decision_outcomes (
	id uuid primary key default gen_random_uuid(),
	ad_id uuid not null,
	tenant_id uuid not null,
	decision text not null,
	roas_at_decision numeric(14, 6),
	sales_at_decision int,
	result_after_7d numeric(14, 6),
	created_at timestamptz not null default now()
);

do $$
begin
	if not exists (
		select 1 from pg_constraint
		where conname = 'clicks_ad_tenant_fk'
			and conrelid = 'public.clicks'::regclass
	) then
		alter table public.clicks
			add constraint clicks_ad_tenant_fk
			foreign key (ad_id, tenant_id)
			references public.ads (id, tenant_id)
			on delete cascade;
	end if;

	if not exists (
		select 1 from pg_constraint
		where conname = 'sales_ad_tenant_fk'
			and conrelid = 'public.sales'::regclass
	) then
		alter table public.sales
			add constraint sales_ad_tenant_fk
			foreign key (ad_id, tenant_id)
			references public.ads (id, tenant_id)
			on delete cascade;
	end if;

	if not exists (
		select 1 from pg_constraint
		where conname = 'ad_spend_daily_ad_tenant_fk'
			and conrelid = 'public.ad_spend_daily'::regclass
	) then
		alter table public.ad_spend_daily
			add constraint ad_spend_daily_ad_tenant_fk
			foreign key (ad_id, tenant_id)
			references public.ads (id, tenant_id)
			on delete cascade;
	end if;

	if not exists (
		select 1 from pg_constraint
		where conname = 'ad_features_daily_ad_tenant_fk'
			and conrelid = 'public.ad_features_daily'::regclass
	) then
		alter table public.ad_features_daily
			add constraint ad_features_daily_ad_tenant_fk
			foreign key (ad_id, tenant_id)
			references public.ads (id, tenant_id)
			on delete cascade;
	end if;

	if not exists (
		select 1 from pg_constraint
		where conname = 'ad_decisions_ad_tenant_fk'
			and conrelid = 'public.ad_decisions'::regclass
	) then
		alter table public.ad_decisions
			add constraint ad_decisions_ad_tenant_fk
			foreign key (ad_id, tenant_id)
			references public.ads (id, tenant_id)
			on delete cascade;
	end if;

	if not exists (
		select 1 from pg_constraint
		where conname = 'decision_outcomes_ad_tenant_fk'
			and conrelid = 'public.decision_outcomes'::regclass
	) then
		alter table public.decision_outcomes
			add constraint decision_outcomes_ad_tenant_fk
			foreign key (ad_id, tenant_id)
			references public.ads (id, tenant_id)
			on delete cascade;
	end if;
end
$$;

create index if not exists idx_sales_tenant_id on public.sales (tenant_id);
create index if not exists idx_sales_ad_id on public.sales (ad_id);
create index if not exists idx_sales_ad_tenant_created_at on public.sales (ad_id, tenant_id, created_at);

create index if not exists idx_clicks_ad_id on public.clicks (ad_id);

create index if not exists idx_ad_spend_daily_ad_recorded_at on public.ad_spend_daily (ad_id, recorded_at);

create index if not exists idx_ad_features_daily_tenant_date on public.ad_features_daily (tenant_id, date);

create index if not exists idx_decision_outcomes_tenant_created_at on public.decision_outcomes (tenant_id, created_at);

create or replace function public.is_tenant_member(p_tenant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
	select exists (
		select 1
		from public.user_tenants ut
		where ut.user_id = auth.uid()
			and ut.tenant_id = p_tenant_id
	);
$$;

revoke all on function public.is_tenant_member(uuid) from public;
grant execute on function public.is_tenant_member(uuid) to authenticated, service_role;

alter table public.user_tenants enable row level security;
alter table public.ads enable row level security;
alter table public.clicks enable row level security;
alter table public.sales enable row level security;
alter table public.ad_spend_daily enable row level security;
alter table public.ad_features_daily enable row level security;
alter table public.ad_decisions enable row level security;
alter table public.decision_outcomes enable row level security;

alter table public.user_tenants force row level security;
alter table public.ads force row level security;
alter table public.clicks force row level security;
alter table public.sales force row level security;
alter table public.ad_spend_daily force row level security;
alter table public.ad_features_daily force row level security;
alter table public.ad_decisions force row level security;
alter table public.decision_outcomes force row level security;

drop policy if exists user_tenants_self_select on public.user_tenants;
create policy user_tenants_self_select
on public.user_tenants
for select
using (user_id = auth.uid());

drop policy if exists ads_tenant_isolation on public.ads;
create policy ads_tenant_isolation
on public.ads
for all
using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));

drop policy if exists clicks_tenant_isolation on public.clicks;
create policy clicks_tenant_isolation
on public.clicks
for all
using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));

drop policy if exists sales_tenant_isolation on public.sales;
create policy sales_tenant_isolation
on public.sales
for all
using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));

drop policy if exists ad_spend_daily_tenant_isolation on public.ad_spend_daily;
create policy ad_spend_daily_tenant_isolation
on public.ad_spend_daily
for all
using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));

drop policy if exists ad_features_daily_tenant_isolation on public.ad_features_daily;
create policy ad_features_daily_tenant_isolation
on public.ad_features_daily
for all
using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));

drop policy if exists ad_decisions_tenant_isolation on public.ad_decisions;
create policy ad_decisions_tenant_isolation
on public.ad_decisions
for all
using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));

drop policy if exists decision_outcomes_tenant_isolation on public.decision_outcomes;
create policy decision_outcomes_tenant_isolation
on public.decision_outcomes
for all
using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));

grant select, insert, update, delete on public.ads to authenticated;
grant select, insert, update, delete on public.clicks to authenticated;
grant select, insert, update, delete on public.sales to authenticated;
grant select, insert, update, delete on public.ad_spend_daily to authenticated;
grant select, insert, update, delete on public.ad_features_daily to authenticated;
grant select, insert, update, delete on public.ad_decisions to authenticated;
grant select, insert, update, delete on public.decision_outcomes to authenticated;
grant select on public.user_tenants to authenticated;

drop materialized view if exists public.ad_roas_30d;

create materialized view public.ad_roas_30d as
select
	afd.ad_id,
	afd.tenant_id,
	sum(coalesce(afd.revenue, 0))::numeric(14, 2) as revenue_30d,
	sum(coalesce(afd.spend, 0))::numeric(14, 2) as spend_30d,
	case
		when sum(coalesce(afd.spend, 0)) > 0
			then (sum(coalesce(afd.revenue, 0)) / sum(coalesce(afd.spend, 0)))::numeric(14, 6)
		else 0::numeric
	end as roas_30d,
	max(afd.date) as last_calculated_date
from public.ad_features_daily afd
where afd.date >= (current_date - interval '30 day')::date
group by afd.ad_id, afd.tenant_id;

create unique index if not exists idx_ad_roas_30d_ad_tenant
	on public.ad_roas_30d (ad_id, tenant_id);

revoke all on public.ad_roas_30d from public;
revoke all on public.ad_roas_30d from anon;
revoke all on public.ad_roas_30d from authenticated;
grant select on public.ad_roas_30d to service_role;

create or replace function public.refresh_ad_features_daily(
	p_from date default (current_date - interval '30 day')::date,
	p_to date default current_date
)
returns void
language plpgsql
security definer
set search_path = public
as $$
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
	spend_daily as (
		select
			d.ad_id,
			d.tenant_id,
			d.recorded_at as date,
			sum(coalesce(d.spend, 0))::numeric(14, 2) as spend,
			avg(coalesce(d.ctr, 0))::numeric(10, 6) as ctr,
			avg(coalesce(d.cpm, 0))::numeric(14, 6) as cpm,
			avg(coalesce(d.frequency, 0))::numeric(14, 6) as frequency
		from public.ad_spend_daily d
		where d.recorded_at between p_from and p_to
		group by d.ad_id, d.tenant_id, d.recorded_at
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
$$;

create or replace function public.process_ad_decisions()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
	insert into public.ad_decisions (
		ad_id,
		tenant_id,
		roas,
		total_sales,
		fatigue_score,
		marginal_profit,
		decision,
		confidence,
		calculated_at
	)
	with metrics as (
		select
			afd.ad_id,
			afd.tenant_id,
			sum(coalesce(afd.revenue, 0))::numeric(14, 2) as revenue_30d,
			sum(coalesce(afd.spend, 0))::numeric(14, 2) as spend_30d,
			sum(coalesce(afd.sales, 0))::int as total_sales,
			avg(coalesce(afd.ctr, 0))::numeric(10, 6) as avg_ctr,
			avg(coalesce(afd.cpm, 0))::numeric(14, 6) as avg_cpm,
			avg(coalesce(afd.frequency, 0))::numeric(14, 6) as avg_frequency,
			avg(coalesce(afd.fatigue_score, 0))::numeric(10, 6) as avg_fatigue
		from public.ad_features_daily afd
		where afd.date >= (current_date - interval '30 day')::date
		group by afd.ad_id, afd.tenant_id
	),
	scored as (
		select
			m.ad_id,
			m.tenant_id,
			case
				when m.spend_30d > 0 then (m.revenue_30d / m.spend_30d)::numeric(14, 6)
				else 0::numeric
			end as roas,
			m.total_sales,
			greatest(
				coalesce(m.avg_fatigue, 0),
				least(
					1::numeric,
					(
						(coalesce(m.avg_frequency, 0) / 5::numeric) +
						(coalesce(m.avg_cpm, 0) / 100::numeric) +
						(greatest(0::numeric, 0.03::numeric - coalesce(m.avg_ctr, 0)) / 0.03::numeric)
					) / 3::numeric
				)
			)::numeric(10, 6) as fatigue_score,
			(m.revenue_30d - m.spend_30d)::numeric(14, 2) as marginal_profit
		from metrics m
	)
	select
		s.ad_id,
		s.tenant_id,
		s.roas,
		s.total_sales,
		s.fatigue_score,
		s.marginal_profit,
		case
			when s.roas >= 3 and s.fatigue_score < 0.40 then 'Scale'
			when s.roas >= 1.5 then 'Maintain'
			else 'Reduce'
		end as decision,
		case
			when s.total_sales >= 20 then 'high'
			when s.total_sales >= 5 then 'medium'
			else 'low'
		end as confidence,
		now() as calculated_at
	from scored s
	on conflict (ad_id, tenant_id)
	do update set
		roas = excluded.roas,
		total_sales = excluded.total_sales,
		fatigue_score = excluded.fatigue_score,
		marginal_profit = excluded.marginal_profit,
		decision = excluded.decision,
		confidence = excluded.confidence,
		calculated_at = excluded.calculated_at;

	refresh materialized view public.ad_roas_30d;
end;
$$;

revoke all on function public.refresh_ad_features_daily(date, date) from public;
revoke all on function public.process_ad_decisions() from public;
grant execute on function public.refresh_ad_features_daily(date, date) to service_role;
grant execute on function public.process_ad_decisions() to service_role;

do $cron$
begin
	if exists (select 1 from pg_namespace where nspname = 'cron') then
		if not exists (select 1 from cron.job where jobname = 'origem-ads-process-ad-decisions-5m') then
			perform cron.schedule(
				'origem-ads-process-ad-decisions-5m',
				'*/5 * * * *',
				$job$select public.process_ad_decisions();$job$
			);
		end if;
	end if;
exception
	when undefined_table then
		raise notice 'cron.job metadata not available in this environment.';
end
$cron$;

commit;
