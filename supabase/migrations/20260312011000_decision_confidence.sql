begin;

create table if not exists public.decision_confidence_scores (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  action_type text,
  evaluation_window text,
  success_rate numeric,
  sample_size integer,
  confidence_score numeric,
  created_at timestamptz not null default now(),
  unique (tenant_id, action_type, evaluation_window)
);

create index if not exists idx_decision_confidence_scores_tenant_created_at
  on public.decision_confidence_scores (tenant_id, created_at desc);

create or replace function public.compute_decision_confidence()
returns integer
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_processed integer := 0;
  v_source_exists boolean := to_regclass('public.decision_reinforcement_stats') is not null;
begin
  if not v_source_exists then
    return 0;
  end if;

  execute $query$
    with source_rows as (
      select
        drs.tenant_id,
        drs.action_type,
        drs.evaluation_window,
        coalesce(drs.success_rate, 0)::numeric as success_rate,
        greatest(coalesce(drs.total_decisions, 0), 0)::integer as sample_size
      from public.decision_reinforcement_stats drs
    ), upserted as (
      insert into public.decision_confidence_scores (
        tenant_id,
        action_type,
        evaluation_window,
        success_rate,
        sample_size,
        confidence_score,
        created_at
      )
      select
        sr.tenant_id,
        sr.action_type,
        sr.evaluation_window,
        sr.success_rate,
        sr.sample_size,
        sr.success_rate * ln(sr.sample_size + 1),
        now()
      from source_rows sr
      on conflict (tenant_id, action_type, evaluation_window)
      do update
      set
        success_rate = excluded.success_rate,
        sample_size = excluded.sample_size,
        confidence_score = excluded.confidence_score,
        created_at = now()
      returning 1
    )
    select count(*)::integer from upserted
  $query$
  into v_processed;

  return coalesce(v_processed, 0);
end;
$$;

create or replace function public.run_decision_confidence()
returns integer
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  return public.compute_decision_confidence();
end;
$$;

revoke all on function public.compute_decision_confidence() from public;
revoke all on function public.run_decision_confidence() from public;
grant execute on function public.compute_decision_confidence() to service_role;
grant execute on function public.run_decision_confidence() to service_role;

commit;
