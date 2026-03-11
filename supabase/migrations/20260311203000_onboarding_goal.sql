begin;

create table if not exists public.business_goals (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  primary_goal text not null,
  baseline_roas numeric,
  target_roas numeric,
  avg_order_value numeric,
  monthly_ad_spend numeric,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id)
);

alter table public.business_goals
  add column if not exists tenant_id uuid,
  add column if not exists primary_goal text,
  add column if not exists baseline_roas numeric,
  add column if not exists target_roas numeric,
  add column if not exists avg_order_value numeric,
  add column if not exists monthly_ad_spend numeric,
  add column if not exists created_at timestamptz default now(),
  add column if not exists updated_at timestamptz default now();

update public.business_goals
set
  primary_goal = coalesce(nullif(primary_goal, ''), 'scale_profit'),
  created_at = coalesce(created_at, now()),
  updated_at = coalesce(updated_at, now())
where primary_goal is null
   or primary_goal = ''
   or created_at is null
   or updated_at is null;

alter table public.business_goals
  alter column tenant_id set not null,
  alter column primary_goal set not null,
  alter column created_at set not null,
  alter column created_at set default now(),
  alter column updated_at set not null,
  alter column updated_at set default now();

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'business_goals_primary_goal_check'
      and conrelid = 'public.business_goals'::regclass
  ) then
    alter table public.business_goals
      add constraint business_goals_primary_goal_check
      check (primary_goal in ('scale_profit', 'increase_sales', 'reduce_waste'));
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'business_goals_baseline_roas_non_negative_check'
      and conrelid = 'public.business_goals'::regclass
  ) then
    alter table public.business_goals
      add constraint business_goals_baseline_roas_non_negative_check
      check (baseline_roas is null or baseline_roas >= 0);
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'business_goals_target_roas_non_negative_check'
      and conrelid = 'public.business_goals'::regclass
  ) then
    alter table public.business_goals
      add constraint business_goals_target_roas_non_negative_check
      check (target_roas is null or target_roas >= 0);
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'business_goals_avg_order_value_non_negative_check'
      and conrelid = 'public.business_goals'::regclass
  ) then
    alter table public.business_goals
      add constraint business_goals_avg_order_value_non_negative_check
      check (avg_order_value is null or avg_order_value >= 0);
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'business_goals_monthly_ad_spend_non_negative_check'
      and conrelid = 'public.business_goals'::regclass
  ) then
    alter table public.business_goals
      add constraint business_goals_monthly_ad_spend_non_negative_check
      check (monthly_ad_spend is null or monthly_ad_spend >= 0);
  end if;
end
$$;

create index if not exists idx_business_goals_tenant
  on public.business_goals(tenant_id);

create or replace function public.tg_business_goals_set_updated_at_v1()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_business_goals_set_updated_at_v1 on public.business_goals;
create trigger trg_business_goals_set_updated_at_v1
before update on public.business_goals
for each row
execute function public.tg_business_goals_set_updated_at_v1();

alter table public.business_goals enable row level security;
alter table public.business_goals force row level security;

drop policy if exists business_goals_tenant_select on public.business_goals;
create policy business_goals_tenant_select
on public.business_goals
for select
to authenticated
using (public.is_tenant_member(tenant_id));

drop policy if exists business_goals_tenant_insert on public.business_goals;
create policy business_goals_tenant_insert
on public.business_goals
for insert
to authenticated
with check (public.is_tenant_member(tenant_id));

drop policy if exists business_goals_tenant_update on public.business_goals;
create policy business_goals_tenant_update
on public.business_goals
for update
to authenticated
using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));

drop policy if exists business_goals_service_role_all on public.business_goals;
create policy business_goals_service_role_all
on public.business_goals
for all
to service_role
using (true)
with check (true);

create or replace function public.save_business_goal(
  p_primary_goal text,
  p_baseline_roas numeric default null,
  p_target_roas numeric default null,
  p_avg_order_value numeric default null,
  p_monthly_ad_spend numeric default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_tenant uuid;
  v_goal text;
begin
  v_tenant := public.get_user_tenant();

  if v_tenant is null then
    raise exception 'tenant_not_found';
  end if;

  v_goal := lower(coalesce(nullif(btrim(p_primary_goal), ''), 'scale_profit'));

  if v_goal not in ('scale_profit', 'increase_sales', 'reduce_waste') then
    raise exception 'invalid_primary_goal';
  end if;

  if p_baseline_roas is not null and p_baseline_roas < 0 then
    raise exception 'baseline_roas_must_be_non_negative';
  end if;

  if p_target_roas is not null and p_target_roas < 0 then
    raise exception 'target_roas_must_be_non_negative';
  end if;

  if p_avg_order_value is not null and p_avg_order_value < 0 then
    raise exception 'avg_order_value_must_be_non_negative';
  end if;

  if p_monthly_ad_spend is not null and p_monthly_ad_spend < 0 then
    raise exception 'monthly_ad_spend_must_be_non_negative';
  end if;

  insert into public.business_goals (
    tenant_id,
    primary_goal,
    baseline_roas,
    target_roas,
    avg_order_value,
    monthly_ad_spend,
    updated_at
  )
  values (
    v_tenant,
    v_goal,
    p_baseline_roas,
    p_target_roas,
    p_avg_order_value,
    p_monthly_ad_spend,
    now()
  )
  on conflict (tenant_id)
  do update
    set primary_goal = excluded.primary_goal,
        baseline_roas = excluded.baseline_roas,
        target_roas = excluded.target_roas,
        avg_order_value = excluded.avg_order_value,
        monthly_ad_spend = excluded.monthly_ad_spend,
        updated_at = now();
end;
$$;

revoke all on function public.save_business_goal(text, numeric, numeric, numeric, numeric) from public;
grant execute on function public.save_business_goal(text, numeric, numeric, numeric, numeric) to authenticated, service_role;

grant select on public.business_goals to authenticated;
grant select, insert, update, delete on public.business_goals to service_role;

grant execute on function public.tg_business_goals_set_updated_at_v1() to service_role;

commit;
