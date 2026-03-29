begin;

create extension if not exists pgcrypto;

create table if not exists public.preview_state (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  preview_business_key text not null,
  preview_started_at timestamptz null,
  preview_consumed_at timestamptz null,
  preview_block_reason text null,
  source_fingerprint text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.preview_state
  add column if not exists tenant_id uuid,
  add column if not exists preview_business_key text,
  add column if not exists preview_started_at timestamptz,
  add column if not exists preview_consumed_at timestamptz,
  add column if not exists preview_block_reason text,
  add column if not exists source_fingerprint text,
  add column if not exists created_at timestamptz default now(),
  add column if not exists updated_at timestamptz default now();

update public.preview_state
set
  created_at = coalesce(created_at, now()),
  updated_at = coalesce(updated_at, now())
where created_at is null
   or updated_at is null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'preview_state_tenant_id_fk'
      and conrelid = 'public.preview_state'::regclass
  ) then
    alter table public.preview_state
      add constraint preview_state_tenant_id_fk
      foreign key (tenant_id)
      references public.tenants(id)
      on delete cascade
      not valid;
  end if;
end
$$;

alter table public.preview_state
  alter column tenant_id set not null,
  alter column preview_business_key set not null,
  alter column created_at set default now(),
  alter column created_at set not null,
  alter column updated_at set default now(),
  alter column updated_at set not null;

create index if not exists idx_preview_state_tenant_id
  on public.preview_state (tenant_id);

create index if not exists idx_preview_state_business_key
  on public.preview_state (preview_business_key);

create unique index if not exists uq_preview_state_tenant_business_key
  on public.preview_state (tenant_id, preview_business_key);

drop trigger if exists trg_preview_state_set_timestamp on public.preview_state;
create trigger trg_preview_state_set_timestamp
before update on public.preview_state
for each row execute function public.trigger_set_timestamp();

alter table public.preview_state enable row level security;

drop policy if exists "Tenant preview state" on public.preview_state;
create policy "Tenant preview state"
on public.preview_state
for all
to authenticated
using (tenant_id = public.get_tenant_id())
with check (tenant_id = public.get_tenant_id());

grant select, insert, update on public.preview_state to authenticated;
grant all on public.preview_state to service_role;

commit;
