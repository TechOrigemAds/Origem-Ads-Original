begin;

create table if not exists public.decision_memory (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  ad_id text,
  campaign_id text,
  recommendation text,
  action_type text,
  goal_snapshot text,
  confidence_snapshot text,
  context_snapshot jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_decision_memory_tenant
  on public.decision_memory(tenant_id);

create index if not exists idx_decision_memory_action
  on public.decision_memory(action_type);

alter table public.decision_memory enable row level security;
alter table public.decision_memory force row level security;

drop policy if exists decision_memory_select
  on public.decision_memory;
create policy decision_memory_select
  on public.decision_memory
  for select
  to authenticated
  using (public.is_tenant_member(tenant_id));

drop policy if exists decision_memory_insert
  on public.decision_memory;
create policy decision_memory_insert
  on public.decision_memory
  for insert
  to authenticated
  with check (public.is_tenant_member(tenant_id));

create or replace function public.record_decision_memory(
  p_ad_id text,
  p_campaign_id text,
  p_recommendation text,
  p_action_type text,
  p_goal_snapshot text,
  p_confidence_snapshot text,
  p_context_snapshot jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_tenant uuid;
begin
  v_tenant := public.get_user_tenant();

  if v_tenant is null then
    raise exception 'tenant_not_found';
  end if;

  insert into public.decision_memory (
    tenant_id,
    ad_id,
    campaign_id,
    recommendation,
    action_type,
    goal_snapshot,
    confidence_snapshot,
    context_snapshot
  )
  values (
    v_tenant,
    p_ad_id,
    p_campaign_id,
    p_recommendation,
    p_action_type,
    p_goal_snapshot,
    p_confidence_snapshot,
    coalesce(p_context_snapshot, '{}'::jsonb)
  );
end;
$$;

revoke all on function public.record_decision_memory(text, text, text, text, text, text, jsonb) from public;
grant execute on function public.record_decision_memory(text, text, text, text, text, text, jsonb) to authenticated, service_role;

grant select on public.decision_memory to authenticated;
grant select, insert, update, delete on public.decision_memory to service_role;

commit;
