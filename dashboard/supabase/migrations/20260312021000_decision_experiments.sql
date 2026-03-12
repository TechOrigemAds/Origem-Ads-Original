begin;

create table if not exists public.decision_experiments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  ad_id text,
  campaign_id text,
  action_type text,
  experiment_group text,
  control_group text,
  assignment_source text not null default 'experiment_engine',
  created_at timestamptz not null default now()
);

alter table public.decision_experiments
  add column if not exists id uuid default gen_random_uuid(),
  add column if not exists tenant_id uuid,
  add column if not exists ad_id text,
  add column if not exists campaign_id text,
  add column if not exists action_type text,
  add column if not exists experiment_group text,
  add column if not exists control_group text,
  add column if not exists assignment_source text default 'experiment_engine',
  add column if not exists created_at timestamptz default now();

alter table public.decision_experiments
  alter column tenant_id set not null,
  alter column assignment_source set not null,
  alter column created_at set not null;

create index if not exists idx_decision_experiments_tenant
  on public.decision_experiments (tenant_id);

create index if not exists idx_decision_experiments_action
  on public.decision_experiments (action_type);

create index if not exists idx_decision_experiments_ad
  on public.decision_experiments (ad_id);

create unique index if not exists idx_decision_experiments_unique
  on public.decision_experiments (tenant_id, ad_id, campaign_id, action_type);

alter table public.decision_experiments enable row level security;
alter table public.decision_experiments force row level security;

drop policy if exists decision_experiments_select on public.decision_experiments;
create policy decision_experiments_select
on public.decision_experiments
for select
to authenticated
using (public.is_tenant_member(tenant_id));

drop policy if exists decision_experiments_insert on public.decision_experiments;
create policy decision_experiments_insert
on public.decision_experiments
for insert
to authenticated
with check (public.is_tenant_member(tenant_id));

create or replace function public.assign_decision_experiments()
returns integer
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_processed integer := 0;
  v_predictions_exists boolean := to_regclass('public.decision_predictions') is not null;
begin
  if not v_predictions_exists then
    return 0;
  end if;

  with source_rows as (
    select
      p.tenant_id,
      p.ad_id,
      p.campaign_id,
      p.action_type,
      case
        when p.action_type in ('scale_campaign', 'review_campaign') then 'treatment'
        else 'treatment'
      end as experiment_group,
      'holdout'::text as control_group,
      'experiment_engine'::text as assignment_source
    from public.decision_predictions p
  ), upserted as (
    insert into public.decision_experiments (
      tenant_id,
      ad_id,
      campaign_id,
      action_type,
      experiment_group,
      control_group,
      assignment_source,
      created_at
    )
    select
      sr.tenant_id,
      sr.ad_id,
      sr.campaign_id,
      sr.action_type,
      sr.experiment_group,
      sr.control_group,
      sr.assignment_source,
      now()
    from source_rows sr
    on conflict (tenant_id, ad_id, campaign_id, action_type)
    do update
      set experiment_group = excluded.experiment_group,
          control_group = excluded.control_group,
          assignment_source = excluded.assignment_source,
          created_at = now()
    returning 1
  )
  select count(*)::integer into v_processed from upserted;

  return coalesce(v_processed, 0);
end;
$$;

create or replace function public.run_decision_experiment_assignment()
returns integer
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  return public.assign_decision_experiments();
end;
$$;

revoke all on function public.assign_decision_experiments() from public;
revoke all on function public.run_decision_experiment_assignment() from public;
grant execute on function public.assign_decision_experiments() to authenticated, service_role;
grant execute on function public.run_decision_experiment_assignment() to authenticated, service_role;

commit;
