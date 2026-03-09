create table if not exists public.identity_edges (
  id uuid not null default gen_random_uuid(),
  tenant_id uuid not null,
  identity_id uuid not null,
  edge_type text not null,
  edge_value text not null,
  source text not null,
  created_at timestamptz not null default now(),
  constraint identity_edges_pkey primary key (id),
  constraint identity_edges_edge_type_check
    check (edge_type in ('phone_hash', 'click_id', 'ctwa_clid', 'crm_id')),
  constraint identity_edges_unique
    unique (tenant_id, identity_id, edge_type, edge_value)
);

alter table public.identity_edges
  add column if not exists tenant_id uuid,
  add column if not exists identity_id uuid,
  add column if not exists edge_type text,
  add column if not exists edge_value text,
  add column if not exists source text,
  add column if not exists created_at timestamptz default now();

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'identity_edges_tenant_fk'
      and conrelid = 'public.identity_edges'::regclass
  ) then
    alter table public.identity_edges
      add constraint identity_edges_tenant_fk
      foreign key (tenant_id)
      references public.tenants(id)
      on delete cascade;
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'identity_edges_identity_fk'
      and conrelid = 'public.identity_edges'::regclass
  ) then
    alter table public.identity_edges
      add constraint identity_edges_identity_fk
      foreign key (identity_id)
      references public.identity_map(id)
      on delete cascade;
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'identity_edges_edge_type_check'
      and conrelid = 'public.identity_edges'::regclass
  ) then
    alter table public.identity_edges
      add constraint identity_edges_edge_type_check
      check (edge_type in ('phone_hash', 'click_id', 'ctwa_clid', 'crm_id'));
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'identity_edges_unique'
      and conrelid = 'public.identity_edges'::regclass
  ) then
    alter table public.identity_edges
      add constraint identity_edges_unique
      unique (tenant_id, identity_id, edge_type, edge_value);
  end if;
end
$$;

create index if not exists idx_identity_edges_tenant_identity
  on public.identity_edges (tenant_id, identity_id);

create index if not exists idx_identity_edges_edge
  on public.identity_edges (tenant_id, edge_type, edge_value);

alter table public.identity_map
  add column if not exists composite_confidence numeric(5,4) default 0;

update public.identity_map
set composite_confidence = 0
where composite_confidence is null;

alter table public.identity_map
  alter column composite_confidence set default 0;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'identity_map_composite_confidence_range_check'
      and conrelid = 'public.identity_map'::regclass
  ) then
    alter table public.identity_map
      add constraint identity_map_composite_confidence_range_check
      check (composite_confidence is null or (composite_confidence >= 0 and composite_confidence <= 1));
  end if;
end
$$;

alter table public.identity_edges enable row level security;
alter table public.identity_edges force row level security;

drop policy if exists identity_edges_tenant_isolation on public.identity_edges;
create policy identity_edges_tenant_isolation
on public.identity_edges
for all
using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));

grant select, insert, update, delete on public.identity_edges to authenticated;
grant select, insert, update, delete on public.identity_edges to service_role;
