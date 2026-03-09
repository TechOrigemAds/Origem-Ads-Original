-- [CABECALHO FIXO] PROMPT 1 - Event Fabric (V6 Foundation)
-- Auditoria: confirma tenants/click_events/conversation_events existem antes da criacao.

create extension if not exists pgcrypto;

do $$
declare
  has_tenants boolean := to_regclass('public.tenants') is not null;
  has_click_events boolean := to_regclass('public.click_events') is not null;
  has_conversation_events boolean := to_regclass('public.conversation_events') is not null;
begin
  raise notice '[event_fabric_v6] tenants: %', has_tenants;
  raise notice '[event_fabric_v6] click_events: %', has_click_events;
  raise notice '[event_fabric_v6] conversation_events: %', has_conversation_events;

  if not has_tenants then
    raise exception '[event_fabric_v6] tabela obrigatoria ausente: public.tenants';
  end if;

  if not has_click_events then
    raise exception '[event_fabric_v6] tabela obrigatoria ausente: public.click_events';
  end if;

  if not has_conversation_events then
    raise exception '[event_fabric_v6] tabela obrigatoria ausente: public.conversation_events';
  end if;
end
$$;

create table if not exists public.event_stream (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  identity_key text,
  event_type text not null,
  source_table text,
  source_id text,
  payload jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_event_stream_tenant_time
  on public.event_stream (tenant_id, created_at desc);

create index if not exists idx_event_stream_identity
  on public.event_stream (tenant_id, identity_key);

create index if not exists idx_event_stream_type
  on public.event_stream (tenant_id, event_type);

alter table public.event_stream enable row level security;
alter table public.event_stream force row level security;

drop policy if exists event_stream_tenant_isolation on public.event_stream;
create policy event_stream_tenant_isolation
  on public.event_stream
  for all
  to authenticated
  using (public.is_tenant_member(tenant_id))
  with check (public.is_tenant_member(tenant_id));

drop policy if exists event_stream_service_role_all on public.event_stream;
create policy event_stream_service_role_all
  on public.event_stream
  for all
  to service_role
  using (true)
  with check (true);

revoke all on table public.event_stream from public;
revoke all on table public.event_stream from anon;
revoke all on table public.event_stream from authenticated;
grant select, insert, update, delete on table public.event_stream to authenticated;
grant select, insert, update, delete on table public.event_stream to service_role;

-- Validacao (exemplo):
-- select count(*) from public.event_stream where tenant_id = '11111111-1111-1111-1111-111111111111';
