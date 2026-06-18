-- 20260618010000_smoke_cleanup_decision_jobs_rpc.sql
-- RPC restrita para cleanup de internal.decision_jobs em smoke tests.
-- SECURITY DEFINER com search_path seguro.
-- Aceita apenas source_event_id com prefixo smoke.

create or replace function public.smoke_cleanup_decision_jobs(
  p_tenant_id uuid,
  p_source_event_id text
)
returns jsonb
language plpgsql
security definer
set search_path = 'internal', 'public', 'pg_catalog'
as $$
declare
  v_deleted bigint;
  v_remaining bigint;
begin
  if p_tenant_id is null then
    raise exception 'p_tenant_id is required';
  end if;

  if p_source_event_id is null or p_source_event_id = '' then
    raise exception 'p_source_event_id is required';
  end if;

  if not starts_with(p_source_event_id, 'origem_smoke_whatsapp_receipt_') then
    raise exception 'p_source_event_id must start with origem_smoke_whatsapp_receipt_';
  end if;

  if to_regclass('internal.decision_jobs') is null then
    return jsonb_build_object('deleted', 0, 'remaining', 0, 'table_exists', false);
  end if;

  delete from internal.decision_jobs
  where tenant_id = p_tenant_id
    and source_event_id = p_source_event_id;

  get diagnostics v_deleted = row_count;

  select count(*) into v_remaining
  from internal.decision_jobs
  where tenant_id = p_tenant_id
    and source_event_id = p_source_event_id;

  return jsonb_build_object('deleted', v_deleted, 'remaining', v_remaining, 'table_exists', true);
end;
$$;

revoke execute on function public.smoke_cleanup_decision_jobs(uuid, text) from public;
revoke execute on function public.smoke_cleanup_decision_jobs(uuid, text) from anon;
revoke execute on function public.smoke_cleanup_decision_jobs(uuid, text) from authenticated;
grant execute on function public.smoke_cleanup_decision_jobs(uuid, text) to service_role;
