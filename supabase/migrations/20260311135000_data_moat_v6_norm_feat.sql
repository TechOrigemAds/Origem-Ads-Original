begin;

create table if not exists norm.identity_edges (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  source_type text not null,
  source_id text not null,
  target_type text not null,
  target_id text not null,
  confidence numeric(6,4) not null default 1,
  created_at timestamptz not null default now(),
  unique (tenant_id, source_type, source_id, target_type, target_id)
);

create table if not exists norm.identity_profiles (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  customer_id text not null,
  first_click timestamptz,
  first_conversation timestamptz,
  first_order timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, customer_id)
);

create table if not exists norm.journey_paths (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  customer_id text not null,
  path jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_norm_identity_edges_tenant_created_at on norm.identity_edges (tenant_id, created_at desc);
create index if not exists idx_norm_identity_edges_brin_created_at on norm.identity_edges using brin (created_at);
create index if not exists idx_norm_identity_profiles_tenant_updated_at on norm.identity_profiles (tenant_id, updated_at desc);
create index if not exists idx_norm_journey_paths_tenant_created_at on norm.journey_paths (tenant_id, created_at desc);

create or replace function serve.tg_set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger trg_norm_identity_profiles_updated_at
before update on norm.identity_profiles
for each row execute function serve.tg_set_updated_at();

create table if not exists feat.feature_versions (
  id uuid primary key default gen_random_uuid(),
  feature_set text not null,
  version int not null check (version > 0),
  schema_hash text not null,
  definition jsonb not null default '{}'::jsonb,
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  unique (feature_set, version)
);

create unique index if not exists uq_feat_feature_versions_active
  on feat.feature_versions (feature_set)
  where is_active;

create table if not exists feat.feature_vectors (
  feature_vector_id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  entity_type text not null,
  entity_id text not null,
  feature_set text not null,
  version int not null,
  vector jsonb not null default '{}'::jsonb,
  source_event_id text,
  computed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint fk_feat_feature_vectors_version
    foreign key (feature_set, version)
    references feat.feature_versions (feature_set, version)
    on delete restrict
);

create index if not exists idx_feat_feature_vectors_tenant_entity
  on feat.feature_vectors (tenant_id, entity_type, entity_id, computed_at desc);
create index if not exists idx_feat_feature_vectors_brin_computed_at
  on feat.feature_vectors using brin (computed_at);

create table if not exists feat.learning_dataset (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  campaign_id text,
  decision text,
  features jsonb not null default '{}'::jsonb,
  outcome jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists feat.global_campaign_dataset (
  id uuid primary key default gen_random_uuid(),
  industry text,
  channel text,
  campaign_type text,
  spend numeric,
  revenue numeric,
  roas numeric,
  conversions int,
  sample_size int,
  created_at timestamptz not null default now()
);

create table if not exists feat.global_growth_signals (
  id uuid primary key default gen_random_uuid(),
  signal_type text not null,
  industry text,
  impact_score numeric,
  sample_size int,
  created_at timestamptz not null default now()
);

create table if not exists feat.global_opt_in (
  tenant_id uuid primary key references public.tenants(id) on delete cascade,
  enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_feat_global_opt_in_updated_at
before update on feat.global_opt_in
for each row execute function serve.tg_set_updated_at();

commit;
