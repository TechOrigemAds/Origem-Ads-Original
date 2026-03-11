begin;

create table if not exists public.decision_outcomes (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  ad_id text,
  campaign_id text,
  action_type text,
  recommendation text,
  goal_snapshot text,
  confidence_snapshot text,
  revenue_snapshot numeric,
  spend_snapshot numeric,
  roas_snapshot numeric,
  profit_snapshot numeric,
  source text not null default 'activation_card',
  created_at timestamptz not null default now()
);

alter table public.decision_outcomes
  add column if not exists tenant_id uuid references public.tenants(id) on delete cascade,
  add column if not exists ad_id text,
  add column if not exists campaign_id text,
  add column if not exists action_type text,
  add column if not exists recommendation text,
  add column if not exists goal_snapshot text,
  add column if not exists confidence_snapshot text,
  add column if not exists revenue_snapshot numeric,
  add column if not exists spend_snapshot numeric,
  add column if not exists roas_snapshot numeric,
  add column if not exists profit_snapshot numeric,
  add column if not exists source text default 'activation_card',
  add column if not exists created_at timestamptz default now();

create index if not exists idx_decision_outcomes_tenant
  on public.decision_outcomes(tenant_id);

create index if not exists idx_decision_outcomes_action
  on public.decision_outcomes(action_type);

alter table public.decision_outcomes enable row level security;
alter table public.decision_outcomes force row level security;

drop policy if exists decision_outcomes_select
  on public.decision_outcomes;
create policy decision_outcomes_select
  on public.decision_outcomes
  for select
  to authenticated
  using (public.is_tenant_member(tenant_id));

drop policy if exists decision_outcomes_insert
  on public.decision_outcomes;
create policy decision_outcomes_insert
  on public.decision_outcomes
  for insert
  to authenticated
  with check (public.is_tenant_member(tenant_id));

create or replace function public.record_decision_outcome(
  p_ad_id text,
  p_campaign_id text,
  p_action_type text,
  p_recommendation text,
  p_goal_snapshot text,
  p_confidence_snapshot text,
  p_revenue_snapshot numeric,
  p_spend_snapshot numeric,
  p_roas_snapshot numeric,
  p_profit_snapshot numeric,
  p_source text default 'activation_card'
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

  insert into public.decision_outcomes (
    tenant_id,
    ad_id,
    campaign_id,
    action_type,
    recommendation,
    goal_snapshot,
    confidence_snapshot,
    revenue_snapshot,
    spend_snapshot,
    roas_snapshot,
    profit_snapshot,
    source
  )
  values (
    v_tenant,
    p_ad_id,
    p_campaign_id,
    p_action_type,
    p_recommendation,
    p_goal_snapshot,
    p_confidence_snapshot,
    p_revenue_snapshot,
    p_spend_snapshot,
    p_roas_snapshot,
    p_profit_snapshot,
    coalesce(nullif(btrim(p_source), ''), 'activation_card')
  );
end;
$$;

revoke all on function public.record_decision_outcome(text, text, text, text, text, text, numeric, numeric, numeric, numeric, text) from public;
grant execute on function public.record_decision_outcome(text, text, text, text, text, text, numeric, numeric, numeric, numeric, text) to authenticated, service_role;

grant select on public.decision_outcomes to authenticated;
grant select, insert, update, delete on public.decision_outcomes to service_role;

commit;
