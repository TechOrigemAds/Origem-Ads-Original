begin;

-- =========================================================
-- ML enterprise foundation
-- - decision snapshots
-- - feature vectors
-- - pipeline lock
-- =========================================================

create table if not exists public.decision_snapshots (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  ad_id uuid not null,
  decision text not null,
  confidence text not null,
  roas_7d numeric(14, 6) not null default 0,
  roas_30d numeric(14, 6) not null default 0,
  approval_rate numeric(10, 6) not null default 0,
  net_revenue numeric(14, 2) not null default 0,
  fatigue_score numeric(10, 6) not null default 0,
  snapshot_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'decision_snapshots_ad_tenant_fk'
      and conrelid = 'public.decision_snapshots'::regclass
  ) then
    alter table public.decision_snapshots
      add constraint decision_snapshots_ad_tenant_fk
      foreign key (ad_id, tenant_id)
      references public.ads (id, tenant_id)
      on delete cascade;
  end if;
end
$$;

create index if not exists idx_decision_snapshots_tenant_snapshot_at
  on public.decision_snapshots (tenant_id, snapshot_at desc);

create index if not exists idx_decision_snapshots_tenant_ad_snapshot_at
  on public.decision_snapshots (tenant_id, ad_id, snapshot_at desc);

alter table public.decision_snapshots enable row level security;
alter table public.decision_snapshots force row level security;

drop policy if exists decision_snapshots_tenant_isolation on public.decision_snapshots;
create policy decision_snapshots_tenant_isolation
on public.decision_snapshots
for all
using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));

revoke all on table public.decision_snapshots from public;
revoke all on table public.decision_snapshots from anon;
revoke all on table public.decision_snapshots from authenticated;
grant select, insert, update, delete on table public.decision_snapshots to service_role;

create table if not exists public.feature_vectors (
  id uuid primary key default gen_random_uuid(),
  snapshot_id uuid references public.decision_snapshots(id) on delete cascade,
  tenant_id uuid not null,
  ad_id uuid not null,
  vector_version text not null default 'v1',
  features jsonb not null default '{}'::jsonb,
  target jsonb,
  created_at timestamptz not null default now()
);

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'feature_vectors_ad_tenant_fk'
      and conrelid = 'public.feature_vectors'::regclass
  ) then
    alter table public.feature_vectors
      add constraint feature_vectors_ad_tenant_fk
      foreign key (ad_id, tenant_id)
      references public.ads (id, tenant_id)
      on delete cascade;
  end if;
end
$$;

create index if not exists idx_feature_vectors_tenant_ad_created_at
  on public.feature_vectors (tenant_id, ad_id, created_at desc);

create index if not exists idx_feature_vectors_snapshot_id
  on public.feature_vectors (snapshot_id);

alter table public.feature_vectors enable row level security;
alter table public.feature_vectors force row level security;

drop policy if exists feature_vectors_tenant_isolation on public.feature_vectors;
create policy feature_vectors_tenant_isolation
on public.feature_vectors
for all
using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));

revoke all on table public.feature_vectors from public;
revoke all on table public.feature_vectors from anon;
revoke all on table public.feature_vectors from authenticated;
grant select, insert, update, delete on table public.feature_vectors to service_role;

create table if not exists public.ml_pipeline_lock (
  id boolean primary key default true,
  is_locked boolean not null default false,
  locked_by text,
  lock_reason text,
  locked_at timestamptz,
  heartbeat_at timestamptz,
  updated_at timestamptz not null default now()
);

insert into public.ml_pipeline_lock (id, is_locked, updated_at)
values (true, false, now())
on conflict (id)
do update set
  updated_at = excluded.updated_at;

alter table public.ml_pipeline_lock enable row level security;
alter table public.ml_pipeline_lock force row level security;

drop policy if exists ml_pipeline_lock_service_role on public.ml_pipeline_lock;
create policy ml_pipeline_lock_service_role
on public.ml_pipeline_lock
for all
to service_role
using (true)
with check (true);

revoke all on table public.ml_pipeline_lock from public;
revoke all on table public.ml_pipeline_lock from anon;
revoke all on table public.ml_pipeline_lock from authenticated;
grant select, insert, update, delete on table public.ml_pipeline_lock to service_role;

commit;
