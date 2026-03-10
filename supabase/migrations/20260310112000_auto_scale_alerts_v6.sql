-- 20260310_auto_scale_alerts_v6.sql
-- ULTIMO V6 FOUNDATION: Auto Scale Alerts
-- Auditado: system_growth_metrics/system_phase_alerts

begin;

create extension if not exists pgcrypto;

do $$
begin
  if to_regclass('public.system_growth_metrics') is null then
    raise exception '[auto_scale_alerts_v6] tabela obrigatoria ausente: public.system_growth_metrics';
  end if;

  if to_regclass('public.system_phase_alerts') is null then
    raise exception '[auto_scale_alerts_v6] tabela obrigatoria ausente: public.system_phase_alerts';
  end if;
end
$$;

create or replace function public.check_product_phase()
returns table(phase_target text, alert_triggered boolean, tenants_needed int)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tenants int := 0;
begin
  select coalesce(sgm.tenants_count, 0)::int
  into v_tenants
  from public.system_growth_metrics sgm
  order by sgm.metric_date desc
  limit 1;

  v_tenants := coalesce(v_tenants, 0);

  return query
  select
    pa.phase_target,
    (v_tenants >= pa.threshold_value) as alert_triggered,
    greatest(pa.threshold_value::int - v_tenants, 0) as tenants_needed
  from public.system_phase_alerts pa
  where pa.metric_name = 'tenants_count'
  order by pa.threshold_value;
end;
$$;

revoke all on function public.check_product_phase() from public;
grant execute on function public.check_product_phase() to service_role;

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
declare
  v_tenants int := 0;
begin
  select coalesce(sgm.tenants_count, 0)::int
  into v_tenants
  from public.system_growth_metrics sgm
  order by sgm.metric_date desc
  limit 1;

  v_tenants := coalesce(v_tenants, 0);

  update public.system_phase_alerts pa
  set
    current_value = v_tenants,
    alert_triggered = (v_tenants >= pa.threshold_value),
    triggered_at = case
      when v_tenants >= pa.threshold_value then coalesce(pa.triggered_at, now())
      else null
    end,
    updated_at = now()
  where pa.metric_name = 'tenants_count';
end
$$;

commit;

-- Validacao manual:
-- select * from public.check_product_phase();
-- select * from public.system_phase_alerts where alert_triggered order by threshold_value;
