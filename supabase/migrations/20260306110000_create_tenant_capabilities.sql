-- 20260306110000_create_tenant_capabilities.sql
-- Add tenant-scoped capabilities table with idempotent guards.

begin;

create table if not exists public.tenant_capabilities (
  tenant_id uuid not null,
  capability text not null,
  is_enabled boolean not null default false,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (tenant_id, capability)
);

alter table public.tenant_capabilities
  add column if not exists tenant_id uuid,
  add column if not exists capability text,
  add column if not exists is_enabled boolean,
  add column if not exists metadata jsonb,
  add column if not exists created_at timestamptz,
  add column if not exists updated_at timestamptz;

update public.tenant_capabilities
set
  capability = lower(trim(capability)),
  is_enabled = coalesce(is_enabled, false),
  metadata = coalesce(metadata, '{}'::jsonb),
  created_at = coalesce(created_at, now()),
  updated_at = coalesce(updated_at, coalesce(created_at, now()))
where capability is not null
  and (
    capability <> lower(trim(capability))
    or is_enabled is null
    or metadata is null
    or created_at is null
    or updated_at is null
  );

alter table public.tenant_capabilities
  alter column is_enabled set default false,
  alter column metadata set default '{}'::jsonb,
  alter column created_at set default now(),
  alter column updated_at set default now();

do $$
begin
  if to_regclass('public.tenants') is not null
     and not exists (
       select 1
       from pg_constraint
       where conname = 'tenant_capabilities_tenant_fk'
         and conrelid = 'public.tenant_capabilities'::regclass
     ) then
    alter table public.tenant_capabilities
      add constraint tenant_capabilities_tenant_fk
      foreign key (tenant_id)
      references public.tenants (id)
      on delete cascade;
  end if;
end
$$;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'tenant_capabilities_capability_check'
      and conrelid = 'public.tenant_capabilities'::regclass
  ) then
    alter table public.tenant_capabilities
      add constraint tenant_capabilities_capability_check
      check (capability is null or trim(capability) <> '');
  end if;
end
$$;

create index if not exists idx_tenant_capabilities_capability
  on public.tenant_capabilities (capability);

create index if not exists idx_tenant_capabilities_enabled
  on public.tenant_capabilities (tenant_id, is_enabled);

commit;
