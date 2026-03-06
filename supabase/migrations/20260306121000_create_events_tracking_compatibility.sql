-- 20260306121000_create_events_tracking_compatibility.sql
-- Lightweight compatibility layer: expose public.events from public.tracking_events.

begin;

do $$
declare
  v_events_kind "char";
begin
  if to_regclass('public.tracking_events') is null then
    raise notice 'public.tracking_events not found, skipping public.events compatibility view.';
    return;
  end if;

  select c.relkind
    into v_events_kind
  from pg_class c
  join pg_namespace n
    on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relname = 'events'
  limit 1;

  if v_events_kind is null then
    execute 'create view public.events as select * from public.tracking_events';
    return;
  end if;

  if v_events_kind = 'v' then
    execute 'create or replace view public.events as select * from public.tracking_events';
    return;
  end if;

  raise notice 'public.events exists as physical relation (relkind=%), skipping compatibility view.', v_events_kind;
end
$$;

commit;
