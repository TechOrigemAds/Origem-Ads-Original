begin;

create extension if not exists pgcrypto;

create table if not exists public.attribution_calibration (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  period_start date not null,
  period_end date not null,
  channel text not null,
  holdout_pct numeric(4,2) not null default 0.10,
  test_spend numeric,
  control_spend numeric,
  test_conversions numeric,
  control_conversions numeric,
  estimated_lift numeric(5,4),
  statistical_significance boolean,
  p_value numeric(10,8),
  created_at timestamptz not null default now()
);

alter table public.attribution_calibration
  add column if not exists tenant_id uuid,
  add column if not exists period_start date,
  add column if not exists period_end date,
  add column if not exists channel text,
  add column if not exists holdout_pct numeric(4,2) default 0.10,
  add column if not exists test_spend numeric,
  add column if not exists control_spend numeric,
  add column if not exists test_conversions numeric,
  add column if not exists control_conversions numeric,
  add column if not exists estimated_lift numeric(5,4),
  add column if not exists statistical_significance boolean,
  add column if not exists p_value numeric(10,8),
  add column if not exists created_at timestamptz default now();

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'attribution_calibration_period_order_check'
      and conrelid = 'public.attribution_calibration'::regclass
  ) then
    alter table public.attribution_calibration
      add constraint attribution_calibration_period_order_check
      check (period_start <= period_end);
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'attribution_calibration_channel_check'
      and conrelid = 'public.attribution_calibration'::regclass
  ) then
    alter table public.attribution_calibration
      add constraint attribution_calibration_channel_check
      check (channel in ('meta_ads', 'google_ads'));
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'attribution_calibration_holdout_pct_range_check'
      and conrelid = 'public.attribution_calibration'::regclass
  ) then
    alter table public.attribution_calibration
      add constraint attribution_calibration_holdout_pct_range_check
      check (holdout_pct > 0 and holdout_pct < 0.5);
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'attribution_calibration_p_value_range_check'
      and conrelid = 'public.attribution_calibration'::regclass
  ) then
    alter table public.attribution_calibration
      add constraint attribution_calibration_p_value_range_check
      check (p_value is null or (p_value >= 0 and p_value <= 1));
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'attribution_calibration_tenant_fk'
      and conrelid = 'public.attribution_calibration'::regclass
  ) then
    alter table public.attribution_calibration
      add constraint attribution_calibration_tenant_fk
      foreign key (tenant_id)
      references public.tenants(id)
      on delete cascade;
  end if;
end
$$;

create unique index if not exists idx_attribution_calibration_period_unique
  on public.attribution_calibration (tenant_id, period_start, period_end, channel);

create index if not exists idx_attribution_calibration_tenant_created
  on public.attribution_calibration (tenant_id, created_at desc);

alter table public.attribution_calibration enable row level security;
alter table public.attribution_calibration force row level security;

drop policy if exists attribution_calibration_tenant_isolation on public.attribution_calibration;
create policy attribution_calibration_tenant_isolation
on public.attribution_calibration
for all
to authenticated
using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));

drop policy if exists attribution_calibration_service_role_all on public.attribution_calibration;
create policy attribution_calibration_service_role_all
on public.attribution_calibration
for all
to service_role
using (true)
with check (true);

create or replace view public.calibration_summary
with (security_invoker = true)
as
with ranked as (
  select
    ac.*,
    row_number() over (
      partition by ac.tenant_id, ac.channel
      order by ac.period_end desc, ac.created_at desc
    ) as rn
  from public.attribution_calibration ac
),
aggregated as (
  select
    tenant_id,
    channel,
    count(*)::int as calibration_runs,
    avg(estimated_lift)::numeric(12, 8) as avg_lift,
    avg(case when statistical_significance then 1 else 0 end)::numeric(12, 8) as significance_rate,
    min(period_start) as first_period_start,
    max(period_end) as last_period_end
  from public.attribution_calibration
  group by tenant_id, channel
)
select
  a.tenant_id,
  a.channel,
  a.calibration_runs,
  a.first_period_start,
  a.last_period_end,
  coalesce(a.avg_lift, 0)::numeric(5,4) as avg_lift,
  (coalesce(a.avg_lift, 0) * 100)::numeric(7,2) as avg_lift_pct,
  coalesce(a.significance_rate, 0)::numeric(5,4) as significance_rate,
  r.period_start as latest_period_start,
  r.period_end as latest_period_end,
  r.holdout_pct as latest_holdout_pct,
  r.test_spend as latest_test_spend,
  r.control_spend as latest_control_spend,
  r.test_conversions as latest_test_conversions,
  r.control_conversions as latest_control_conversions,
  r.estimated_lift as latest_estimated_lift,
  (coalesce(r.estimated_lift, 0) * 100)::numeric(7,2) as latest_lift_pct,
  r.statistical_significance as latest_statistical_significance,
  r.p_value as latest_p_value,
  r.created_at as latest_created_at
from aggregated a
join ranked r
  on r.tenant_id = a.tenant_id
 and r.channel = a.channel
 and r.rn = 1;

revoke all on table public.attribution_calibration from public;
revoke all on table public.attribution_calibration from anon;
revoke all on table public.attribution_calibration from authenticated;
grant select, insert on table public.attribution_calibration to authenticated;
grant select, insert, update, delete on table public.attribution_calibration to service_role;

revoke all on table public.calibration_summary from public;
revoke all on table public.calibration_summary from anon;
revoke all on table public.calibration_summary from authenticated;
grant select on table public.calibration_summary to authenticated;
grant select on table public.calibration_summary to service_role;

commit;
