begin;

create table if not exists public.policy_feedback_events (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id),
  action_type text,
  event_type text,
  policy_weight numeric,
  is_recommendation_enabled boolean,
  reason text,
  source text default 'policy_feedback',
  created_at timestamptz default now()
);

alter table public.policy_feedback_events
  add column if not exists id uuid default gen_random_uuid(),
  add column if not exists tenant_id uuid references public.tenants(id),
  add column if not exists action_type text,
  add column if not exists event_type text,
  add column if not exists policy_weight numeric,
  add column if not exists is_recommendation_enabled boolean,
  add column if not exists reason text,
  add column if not exists source text default 'policy_feedback',
  add column if not exists created_at timestamptz default now();

alter table public.policy_feedback_events
  alter column tenant_id set not null;

create index if not exists idx_policy_feedback_tenant
  on public.policy_feedback_events (tenant_id);

create index if not exists idx_policy_feedback_action
  on public.policy_feedback_events (action_type);

alter table public.policy_feedback_events enable row level security;
alter table public.policy_feedback_events force row level security;

drop policy if exists policy_feedback_events_select on public.policy_feedback_events;
create policy policy_feedback_events_select
on public.policy_feedback_events
for select
to authenticated
using (public.is_tenant_member(tenant_id));

drop policy if exists policy_feedback_events_insert on public.policy_feedback_events;
create policy policy_feedback_events_insert
on public.policy_feedback_events
for insert
to authenticated
with check (public.is_tenant_member(tenant_id));

create or replace function public.record_policy_feedback_event(
  p_action_type text,
  p_event_type text,
  p_policy_weight numeric,
  p_is_recommendation_enabled boolean,
  p_reason text,
  p_source text default 'policy_feedback'
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_tenant_id uuid;
  v_id uuid;
begin
  v_tenant_id := public.get_user_tenant();

  if v_tenant_id is null then
    raise exception 'Tenant context not found for current user';
  end if;

  insert into public.policy_feedback_events (
    tenant_id,
    action_type,
    event_type,
    policy_weight,
    is_recommendation_enabled,
    reason,
    source,
    created_at
  )
  values (
    v_tenant_id,
    p_action_type,
    p_event_type,
    p_policy_weight,
    p_is_recommendation_enabled,
    p_reason,
    coalesce(nullif(p_source, ''), 'policy_feedback'),
    now()
  )
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.record_policy_feedback_event(text, text, numeric, boolean, text, text) from public;
grant execute on function public.record_policy_feedback_event(text, text, numeric, boolean, text, text) to authenticated, service_role;

commit;
