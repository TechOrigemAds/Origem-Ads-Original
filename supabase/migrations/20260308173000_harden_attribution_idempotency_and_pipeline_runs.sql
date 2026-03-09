begin;

create table if not exists public.pipeline_runs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid,
  edges_created int not null default 0,
  orders_attributed int not null default 0,
  runtime_ms int not null default 0,
  created_at timestamptz not null default now()
);

alter table public.pipeline_runs
  add column if not exists tenant_id uuid,
  add column if not exists edges_created int,
  add column if not exists orders_attributed int,
  add column if not exists runtime_ms int,
  add column if not exists created_at timestamptz;

update public.pipeline_runs
set
  edges_created = coalesce(edges_created, 0),
  orders_attributed = coalesce(orders_attributed, 0),
  runtime_ms = coalesce(runtime_ms, 0),
  created_at = coalesce(created_at, now())
where edges_created is null
   or orders_attributed is null
   or runtime_ms is null
   or created_at is null;

alter table public.pipeline_runs
  alter column edges_created set default 0,
  alter column edges_created set not null,
  alter column orders_attributed set default 0,
  alter column orders_attributed set not null,
  alter column runtime_ms set default 0,
  alter column runtime_ms set not null,
  alter column created_at set default now(),
  alter column created_at set not null;

do $$
begin
  if to_regclass('public.tenants') is not null
     and not exists (
       select 1
       from pg_constraint
       where conname = 'pipeline_runs_tenant_fk'
         and conrelid = 'public.pipeline_runs'::regclass
     ) then
    alter table public.pipeline_runs
      add constraint pipeline_runs_tenant_fk
      foreign key (tenant_id)
      references public.tenants(id)
      on delete set null;
  end if;
end
$$;

create index if not exists idx_pipeline_runs_created_at
  on public.pipeline_runs (created_at desc);

create index if not exists idx_pipeline_runs_tenant_created_at
  on public.pipeline_runs (tenant_id, created_at desc);

revoke all on table public.pipeline_runs from public;
revoke all on table public.pipeline_runs from anon;
revoke all on table public.pipeline_runs from authenticated;
grant select, insert on table public.pipeline_runs to service_role;

with ranked as (
  select
    ctid,
    row_number() over (
      partition by tenant_id, order_id, engine_type
      order by created_at asc, id asc
    ) as rn
  from public.attribution_results
  where tenant_id is not null
    and order_id is not null
    and engine_type is not null
)
delete from public.attribution_results ar
using ranked r
where ar.ctid = r.ctid
  and r.rn > 1;

create unique index if not exists idx_attribution_results_tenant_order_engine_unique
  on public.attribution_results (tenant_id, order_id, engine_type);

create or replace function public.deterministic_attribution(
  p_tenant_id uuid default null,
  p_limit integer default 1000
)
returns table (
  inserted integer,
  skipped integer
)
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_candidates integer := 0;
  v_inserted integer := 0;
begin
  with candidate_rows as (
    select r.*
    from public.resolve_identity_edges(p_tenant_id, p_limit) r
    where r.order_id is not null
  ),
  inserted_rows as (
    insert into public.attribution_results (
      tenant_id,
      order_id,
      engine_type,
      external_ad_id,
      credit,
      confidence_score,
      metadata
    )
    select
      c.tenant_id,
      c.order_id,
      'deterministic',
      c.external_ad_id,
      1.0::numeric,
      1.0::numeric,
      jsonb_build_object(
        'pipeline',
        'auto-attribution',
        'click_event_id',
        c.click_event_id,
        'conversation_event_id',
        c.conversation_event_id,
        'confidence',
        1.0
      )
    from candidate_rows c
    on conflict (tenant_id, order_id, engine_type)
    do nothing
    returning 1
  )
  select
    (select count(*) from candidate_rows),
    (select count(*) from inserted_rows)
  into v_candidates, v_inserted;

  inserted := v_inserted;
  skipped := greatest(v_candidates - v_inserted, 0);

  return next;
end;
$$;

revoke all on function public.deterministic_attribution(uuid, integer) from public;
grant execute on function public.deterministic_attribution(uuid, integer) to service_role;

commit;
