begin;

create table if not exists public.activation_actions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  ad_id text,
  campaign_id text,
  action_type text not null,
  action_source text not null default 'activation_card',
  goal_snapshot text,
  confidence_snapshot text,
  created_at timestamptz not null default now()
);

create index if not exists idx_activation_actions_tenant
  on public.activation_actions(tenant_id);

create index if not exists idx_activation_actions_type
  on public.activation_actions(action_type);

alter table public.activation_actions enable row level security;
alter table public.activation_actions force row level security;

drop policy if exists activation_actions_select
  on public.activation_actions;
create policy activation_actions_select
  on public.activation_actions
  for select
  to authenticated
  using (public.is_tenant_member(tenant_id));

drop policy if exists activation_actions_insert
  on public.activation_actions;
create policy activation_actions_insert
  on public.activation_actions
  for insert
  to authenticated
  with check (public.is_tenant_member(tenant_id));

create or replace function public.record_activation_action(
  p_ad_id text,
  p_campaign_id text,
  p_action_type text,
  p_goal_snapshot text,
  p_confidence_snapshot text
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

  insert into public.activation_actions (
    tenant_id,
    ad_id,
    campaign_id,
    action_type,
    goal_snapshot,
    confidence_snapshot
  )
  values (
    v_tenant,
    p_ad_id,
    p_campaign_id,
    p_action_type,
    p_goal_snapshot,
    p_confidence_snapshot
  );
end;
$$;

revoke all on function public.record_activation_action(text, text, text, text, text) from public;
grant execute on function public.record_activation_action(text, text, text, text, text) to authenticated, service_role;

grant select on public.activation_actions to authenticated;
grant select, insert, update, delete on public.activation_actions to service_role;

commit;
