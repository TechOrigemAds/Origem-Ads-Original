begin;

create extension if not exists pgcrypto;

create table if not exists public.user_tenants (
	user_id uuid not null references auth.users (id) on delete cascade,
	tenant_id uuid not null,
	created_at timestamptz not null default now(),
	primary key (user_id, tenant_id)
);

create table if not exists public.tenants (
	id uuid primary key default gen_random_uuid(),
	name text,
	created_at timestamptz not null default now()
);

alter table public.tenants add column if not exists name text;
alter table public.tenants add column if not exists created_at timestamptz not null default now();

create table if not exists public.ads (
	id uuid primary key default gen_random_uuid(),
	tenant_id uuid not null,
	name text,
	destination_url text,
	ad_spend numeric(14, 2) not null default 0,
	platform text,
	created_at timestamptz not null default now()
);

alter table public.ads add column if not exists tenant_id uuid;
alter table public.ads add column if not exists name text;
alter table public.ads add column if not exists destination_url text;
alter table public.ads add column if not exists ad_spend numeric(14, 2) not null default 0;
alter table public.ads add column if not exists platform text;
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

	if not exists (
		select 1
		from pg_constraint
		where conname = 'ads_tenant_fk'
			and conrelid = 'public.ads'::regclass
	) then
		alter table public.ads
			add constraint ads_tenant_fk
			foreign key (tenant_id)
			references public.tenants (id)
			on delete cascade;
	end if;
exception
	when undefined_table then
		raise notice 'Reference table for ads foreign key not available.';
end
$$;

create table if not exists public.tracking_sessions (
	id uuid primary key default gen_random_uuid(),
	tenant_id uuid not null,
	ad_id uuid not null,
	tracking_id text not null,
	utm_source text,
	utm_campaign text,
	gclid text,
	fbclid text,
	created_at timestamptz not null default now()
);

alter table public.tracking_sessions add column if not exists tenant_id uuid;
alter table public.tracking_sessions add column if not exists ad_id uuid;
alter table public.tracking_sessions add column if not exists tracking_id text;
alter table public.tracking_sessions add column if not exists utm_source text;
alter table public.tracking_sessions add column if not exists utm_campaign text;
alter table public.tracking_sessions add column if not exists gclid text;
alter table public.tracking_sessions add column if not exists fbclid text;
alter table public.tracking_sessions add column if not exists created_at timestamptz not null default now();

do $$
begin
	if not exists (
		select 1
		from pg_constraint
		where conname = 'tracking_sessions_ad_tenant_fk'
			and conrelid = 'public.tracking_sessions'::regclass
	) then
		alter table public.tracking_sessions
			add constraint tracking_sessions_ad_tenant_fk
			foreign key (ad_id, tenant_id)
			references public.ads (id, tenant_id)
			on delete cascade;
	end if;
end
$$;

create table if not exists public.sales (
	id uuid primary key default gen_random_uuid(),
	tenant_id uuid not null,
	ad_id uuid not null,
	tracking_id text,
	revenue numeric(14, 2) not null default 0,
	created_at timestamptz not null default now(),
	constraint sales_revenue_non_negative check (revenue >= 0)
);

alter table public.sales add column if not exists tenant_id uuid;
alter table public.sales add column if not exists ad_id uuid;
alter table public.sales add column if not exists tracking_id text;
alter table public.sales add column if not exists revenue numeric(14, 2) not null default 0;
alter table public.sales add column if not exists created_at timestamptz not null default now();

do $$
begin
	if not exists (
		select 1
		from pg_constraint
		where conname = 'sales_ad_tenant_fk'
			and conrelid = 'public.sales'::regclass
	) then
		alter table public.sales
			add constraint sales_ad_tenant_fk
			foreign key (ad_id, tenant_id)
			references public.ads (id, tenant_id)
			on delete cascade;
	end if;
end
$$;

create table if not exists public.ad_metrics_daily (
	tenant_id uuid not null,
	ad_id uuid not null,
	date date not null,
	revenue numeric(14, 2) not null default 0,
	sales_count int not null default 0,
	spend numeric(14, 2) not null default 0,
	created_at timestamptz not null default now(),
	primary key (tenant_id, ad_id, date)
);

alter table public.ad_metrics_daily add column if not exists tenant_id uuid;
alter table public.ad_metrics_daily add column if not exists ad_id uuid;
alter table public.ad_metrics_daily add column if not exists date date;
alter table public.ad_metrics_daily add column if not exists revenue numeric(14, 2) not null default 0;
alter table public.ad_metrics_daily add column if not exists sales_count int not null default 0;
alter table public.ad_metrics_daily add column if not exists spend numeric(14, 2) not null default 0;
alter table public.ad_metrics_daily add column if not exists created_at timestamptz not null default now();

create unique index if not exists idx_ad_metrics_daily_tenant_ad_date
	on public.ad_metrics_daily (tenant_id, ad_id, date);

do $$
begin
	if not exists (
		select 1
		from pg_constraint
		where conname = 'ad_metrics_daily_ad_tenant_fk'
			and conrelid = 'public.ad_metrics_daily'::regclass
	) then
		alter table public.ad_metrics_daily
			add constraint ad_metrics_daily_ad_tenant_fk
			foreign key (ad_id, tenant_id)
			references public.ads (id, tenant_id)
			on delete cascade;
	end if;
end
$$;

create table if not exists public.ad_decisions_cache (
	ad_id uuid not null,
	tenant_id uuid not null,
	roas numeric(14, 6) not null default 0,
	total_sales int not null default 0,
	decision text not null,
	confidence text not null,
	calculated_at timestamptz not null default now(),
	primary key (ad_id, tenant_id)
);

alter table public.ad_decisions_cache add column if not exists ad_id uuid;
alter table public.ad_decisions_cache add column if not exists tenant_id uuid;
alter table public.ad_decisions_cache add column if not exists roas numeric(14, 6) not null default 0;
alter table public.ad_decisions_cache add column if not exists total_sales int not null default 0;
alter table public.ad_decisions_cache add column if not exists decision text;
alter table public.ad_decisions_cache add column if not exists confidence text;
alter table public.ad_decisions_cache add column if not exists calculated_at timestamptz not null default now();

do $$
begin
	if not exists (
		select 1
		from pg_constraint
		where conname = 'ad_decisions_cache_ad_tenant_fk'
			and conrelid = 'public.ad_decisions_cache'::regclass
	) then
		alter table public.ad_decisions_cache
			add constraint ad_decisions_cache_ad_tenant_fk
			foreign key (ad_id, tenant_id)
			references public.ads (id, tenant_id)
			on delete cascade;
	end if;
end
$$;

create index if not exists idx_ads_tenant_id on public.ads (tenant_id);
create index if not exists idx_sales_tenant_ad_created_at on public.sales (tenant_id, ad_id, created_at);
create index if not exists idx_tracking_sessions_tracking_id on public.tracking_sessions (tracking_id);
create index if not exists idx_tracking_sessions_tenant_created_at on public.tracking_sessions (tenant_id, created_at);
create index if not exists idx_ad_decisions_cache_tenant_calc on public.ad_decisions_cache (tenant_id, calculated_at desc);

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

alter table public.tenants enable row level security;
alter table public.user_tenants enable row level security;
alter table public.ads enable row level security;
alter table public.tracking_sessions enable row level security;
alter table public.sales enable row level security;
alter table public.ad_metrics_daily enable row level security;
alter table public.ad_decisions_cache enable row level security;

alter table public.tenants force row level security;
alter table public.user_tenants force row level security;
alter table public.ads force row level security;
alter table public.tracking_sessions force row level security;
alter table public.sales force row level security;
alter table public.ad_metrics_daily force row level security;
alter table public.ad_decisions_cache force row level security;

drop policy if exists tenants_tenant_isolation on public.tenants;
create policy tenants_tenant_isolation
on public.tenants
for all
using (public.is_tenant_member(id))
with check (public.is_tenant_member(id));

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

drop policy if exists tracking_sessions_tenant_isolation on public.tracking_sessions;
create policy tracking_sessions_tenant_isolation
on public.tracking_sessions
for all
using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));

drop policy if exists sales_tenant_isolation on public.sales;
create policy sales_tenant_isolation
on public.sales
for all
using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));

drop policy if exists ad_metrics_daily_tenant_isolation on public.ad_metrics_daily;
create policy ad_metrics_daily_tenant_isolation
on public.ad_metrics_daily
for all
using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));

drop policy if exists ad_decisions_cache_tenant_isolation on public.ad_decisions_cache;
create policy ad_decisions_cache_tenant_isolation
on public.ad_decisions_cache
for all
using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));

grant select, insert, update, delete on public.tenants to authenticated;
grant select on public.user_tenants to authenticated;
grant select, insert, update, delete on public.ads to authenticated;
grant select, insert, update, delete on public.tracking_sessions to authenticated;
grant select, insert, update, delete on public.sales to authenticated;
grant select, insert, update, delete on public.ad_metrics_daily to authenticated;
grant select, insert, update, delete on public.ad_decisions_cache to authenticated;

drop materialized view if exists public.ad_performance_cache;

create materialized view public.ad_performance_cache as
select
	amd.ad_id,
	amd.tenant_id,
	sum(coalesce(amd.revenue, 0))::numeric(14, 2) as revenue_30d,
	sum(coalesce(amd.spend, 0))::numeric(14, 2) as spend_30d,
	sum(coalesce(amd.sales_count, 0))::int as total_sales,
	case
		when sum(coalesce(amd.spend, 0)) > 0
			then (sum(coalesce(amd.revenue, 0)) / sum(coalesce(amd.spend, 0)))::numeric(14, 6)
		else 0::numeric
	end as roas,
	max(amd.date) as last_date
from public.ad_metrics_daily amd
where amd.date >= (current_date - interval '30 day')::date
group by amd.ad_id, amd.tenant_id;

create unique index if not exists idx_ad_performance_cache_ad_tenant
	on public.ad_performance_cache (ad_id, tenant_id);

revoke all on public.ad_performance_cache from public;
revoke all on public.ad_performance_cache from anon;
revoke all on public.ad_performance_cache from authenticated;
grant select on public.ad_performance_cache to service_role;

create or replace function public.update_ad_metrics_daily(
	p_from date default (current_date - interval '30 day')::date,
	p_to date default current_date
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
	insert into public.ad_metrics_daily (
		tenant_id,
		ad_id,
		date,
		revenue,
		sales_count,
		spend,
		created_at
	)
	with days as (
		select generate_series(p_from, p_to, interval '1 day')::date as date
	),
	ad_days as (
		select
			a.tenant_id,
			a.id as ad_id,
			d.date,
			coalesce(a.ad_spend, 0)::numeric(14, 2) as spend
		from public.ads a
		cross join days d
	),
	sales_daily as (
		select
			s.tenant_id,
			s.ad_id,
			s.created_at::date as date,
			sum(coalesce(s.revenue, 0))::numeric(14, 2) as revenue,
			count(*)::int as sales_count
		from public.sales s
		where s.created_at::date between p_from and p_to
		group by s.tenant_id, s.ad_id, s.created_at::date
	)
	select
		ad.tenant_id,
		ad.ad_id,
		ad.date,
		coalesce(sd.revenue, 0)::numeric(14, 2) as revenue,
		coalesce(sd.sales_count, 0)::int as sales_count,
		ad.spend,
		now()
	from ad_days ad
	left join sales_daily sd
		on sd.tenant_id = ad.tenant_id
	 and sd.ad_id = ad.ad_id
	 and sd.date = ad.date
	on conflict (tenant_id, ad_id, date)
	do update set
		revenue = excluded.revenue,
		sales_count = excluded.sales_count,
		spend = excluded.spend,
		created_at = now();

	refresh materialized view public.ad_performance_cache;
end;
$$;

revoke all on function public.update_ad_metrics_daily(date, date) from public;
grant execute on function public.update_ad_metrics_daily(date, date) to service_role;

commit;
