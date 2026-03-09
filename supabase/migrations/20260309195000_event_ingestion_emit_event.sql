-- [CABECALHO FIXO] PROMPT 12 - Event Ingestion (emit_event func)
-- Auditoria: confirma event_stream existente antes de criar a funcao.

begin;

do $$
begin
  if to_regclass('public.event_stream') is null then
    raise exception '[event_ingestion_emit_event] tabela obrigatoria ausente: public.event_stream';
  end if;

  raise notice '[event_ingestion_emit_event] event_stream: ok';
end
$$;

create or replace function public.emit_event(
  p_tenant_id uuid,
  p_identity_key text default null,
  p_event_type text default null,
  p_source_table text default null,
  p_source_id text default null,
  p_payload jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_event_id uuid;
  v_is_service_role boolean;
begin
  if p_tenant_id is null then
    raise exception 'p_tenant_id is required';
  end if;

  if nullif(trim(coalesce(p_event_type, '')), '') is null then
    raise exception 'p_event_type is required';
  end if;

  v_is_service_role := coalesce(
    nullif(auth.jwt() ->> 'role', ''),
    nullif(current_setting('request.jwt.claim.role', true), '')
  ) = 'service_role';

  if not v_is_service_role and not public.is_tenant_member(p_tenant_id) then
    raise exception 'forbidden: tenant membership required';
  end if;

  insert into public.event_stream (
    tenant_id,
    identity_key,
    event_type,
    source_table,
    source_id,
    payload
  )
  values (
    p_tenant_id,
    p_identity_key,
    p_event_type,
    p_source_table,
    p_source_id,
    coalesce(p_payload, '{}'::jsonb)
  )
  returning id into v_event_id;

  return v_event_id;
end;
$$;

revoke all on function public.emit_event(uuid, text, text, text, text, jsonb) from public;
grant execute on function public.emit_event(uuid, text, text, text, text, jsonb)
  to authenticated, service_role;

commit;
