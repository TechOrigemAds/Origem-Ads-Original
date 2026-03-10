-- 20260310_phase_alerts_v6.sql
-- Phase transition alerts based on system-level growth metrics.

begin;

create extension if not exists pgcrypto;

create table if not exists public.system_phase_alerts (
  id uuid primary key default gen_random_uuid(),
  metric_name text not null,
  threshold_value numeric not null,
  current_value numeric,
  phase_target text not null,
  alert_triggered boolean not null default false,
  triggered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint system_phase_alerts_metric_name_non_empty
    check (btrim(metric_name) <> ''),
  constraint system_phase_alerts_phase_target_non_empty
    check (btrim(phase_target) <> ''),
  constraint system_phase_alerts_threshold_positive
    check (threshold_value > 0)
);

create unique index if not exists uq_system_phase_alerts_metric_threshold_phase
  on public.system_phase_alerts (metric_name, threshold_value, phase_target);

create index if not exists idx_phase_alerts_metric
  on public.system_phase_alerts (metric_name, phase_target);

alter table public.system_phase_alerts enable row level security;
alter table public.system_phase_alerts force row level security;

drop policy if exists system_phase_alerts_service_role_all on public.system_phase_alerts;
create policy system_phase_alerts_service_role_all
  on public.system_phase_alerts
  for all
  to service_role
  using (true)
  with check (true);

revoke all on table public.system_phase_alerts from public;
revoke all on table public.system_phase_alerts from anon;
revoke all on table public.system_phase_alerts from authenticated;
grant select, insert, update, delete on table public.system_phase_alerts to service_role;

insert into public.system_phase_alerts (
  metric_name,
  threshold_value,
  phase_target
)
values
  ('tenants_count', 50, 'V6_Revenue_Intelligence'),
  ('tenants_count', 200, 'V7_Autonomous_Growth'),
  ('tenants_count', 1000, 'V8_Market_Intelligence')
on conflict (metric_name, threshold_value, phase_target)
do nothing;

do $$
begin
  if to_regclass('public.system_growth_metrics') is not null then
    with latest as (
      select sgm.tenants_count::numeric as tenants_count
      from public.system_growth_metrics sgm
      order by sgm.metric_date desc
      limit 1
    )
    update public.system_phase_alerts spa
    set
      current_value = latest.tenants_count,
      alert_triggered = latest.tenants_count >= spa.threshold_value,
      triggered_at = case
        when latest.tenants_count >= spa.threshold_value then coalesce(spa.triggered_at, now())
        else null
      end,
      updated_at = now()
    from latest
    where spa.metric_name = 'tenants_count';
  end if;
end
$$;

commit;

-- Validacao manual:
-- select * from public.system_phase_alerts order by threshold_value;
