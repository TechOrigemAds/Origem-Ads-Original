begin;

-- =========================================================
-- BLOCO 1 — Remove elevated view execution risk
-- Rebuild target views as SECURITY INVOKER and without security_barrier.
-- =========================================================

create or replace function public.get_target_view_security_state()
returns table (
  viewname text,
  view_exists boolean,
  security_invoker boolean,
  security_barrier boolean,
  definition text
)
language sql
security definer
set search_path = pg_catalog, public
as $$
with target(viewname) as (
  values
    ('tenant_summary'::text),
    ('ad_decision'),
    ('ad_decision_full'),
    ('ad_performance'),
    ('sales_attributed'),
    ('ad_roas')
)
select
  t.viewname,
  (c.oid is not null) as view_exists,
  coalesce('security_invoker=true' = any(c.reloptions), false) as security_invoker,
  coalesce('security_barrier=true' = any(c.reloptions), false) as security_barrier,
  case when c.oid is not null then pg_get_viewdef(c.oid, true) else null end as definition
from target t
left join pg_class c
  on c.relname = t.viewname
 and c.relkind = 'v'
 and c.relnamespace = to_regnamespace('public')
order by t.viewname;
$$;

revoke all on function public.get_target_view_security_state() from public;
grant execute on function public.get_target_view_security_state() to service_role;

do $$
declare
  v record;
  v_definition text;
begin
  for v in
    select
      c.oid,
      c.relname as viewname
    from pg_class c
    where c.relkind = 'v'
      and c.relnamespace = to_regnamespace('public')
      and c.relname = any(array[
        'tenant_summary',
        'ad_decision',
        'ad_decision_full',
        'ad_performance',
        'sales_attributed',
        'ad_roas'
      ])
  loop
    v_definition := pg_get_viewdef(v.oid, true);

    execute format(
      'create or replace view public.%I with (security_invoker=true) as %s',
      v.viewname,
      v_definition
    );

    begin
      execute format('alter view public.%I reset (security_barrier)', v.viewname);
    exception
      when undefined_object then
        null;
      when invalid_parameter_value then
        null;
    end;
  end loop;
end
$$;

commit;
