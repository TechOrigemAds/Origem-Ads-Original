begin;

create extension if not exists pgcrypto;

-- Backward-compatible helper used by new tenant policies.
create or replace function public.get_tenant_id()
returns uuid
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select public.get_user_tenant();
$$;

revoke all on function public.get_tenant_id() from public;
grant execute on function public.get_tenant_id() to authenticated, service_role;

-- Project standard timestamp trigger.
create or replace function public.trigger_set_timestamp()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- tracking_links
create table if not exists public.tracking_links (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  ref_code text unique not null,
  channel text not null,
  campaign text,
  created_at timestamptz default now(),
  updated_at timestamptz not null default now()
);

alter table public.tracking_links
  add column if not exists ref_code text,
  add column if not exists channel text,
  add column if not exists campaign text,
  add column if not exists created_at timestamptz default now(),
  add column if not exists updated_at timestamptz default now();

update public.tracking_links
set ref_code = null
where ref_code is not null and btrim(ref_code) = '';

with dedup as (
  select id,
         row_number() over (partition by ref_code order by created_at nulls last, id) as rn
  from public.tracking_links
  where ref_code is not null
)
update public.tracking_links t
set ref_code = substring(replace(t.id::text, '-', '') from 1 for 12)
from dedup d
where t.id = d.id
  and d.rn > 1;

update public.tracking_links
set
  ref_code = coalesce(ref_code, substring(replace(id::text, '-', '') from 1 for 12)),
  channel = coalesce(nullif(channel, ''), 'meta'),
  created_at = coalesce(created_at, now()),
  updated_at = coalesce(updated_at, now())
where ref_code is null
   or channel is null
   or channel = ''
   or created_at is null
   or updated_at is null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'tracking_links_ref_code_unique'
      and conrelid = 'public.tracking_links'::regclass
  ) then
    alter table public.tracking_links
      add constraint tracking_links_ref_code_unique unique (ref_code);
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'tracking_links_tenant_id_fk'
      and conrelid = 'public.tracking_links'::regclass
  ) then
    alter table public.tracking_links
      add constraint tracking_links_tenant_id_fk
      foreign key (tenant_id)
      references public.tenants(id)
      on delete cascade
      not valid;
  end if;
end
$$;

alter table public.tracking_links
  alter column ref_code set not null,
  alter column channel set not null,
  alter column updated_at set default now(),
  alter column updated_at set not null;

-- click_events
create table if not exists public.click_events (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id),
  ref_code text not null references public.tracking_links(ref_code),
  phone_hash text,
  ad_id text,
  "timestamp" timestamptz default now(),
  updated_at timestamptz not null default now()
);

alter table public.click_events
  add column if not exists tenant_id uuid,
  add column if not exists ref_code text,
  add column if not exists phone_hash text,
  add column if not exists ad_id text,
  add column if not exists "timestamp" timestamptz default now(),
  add column if not exists updated_at timestamptz default now();

update public.click_events
set
  "timestamp" = coalesce("timestamp", clicked_at, now()),
  updated_at = coalesce(updated_at, now())
where "timestamp" is null
   or updated_at is null;

alter table public.click_events
  drop constraint if exists click_events_ref_code_unique;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'click_events_tenant_id_fk'
      and conrelid = 'public.click_events'::regclass
  ) then
    alter table public.click_events
      add constraint click_events_tenant_id_fk
      foreign key (tenant_id)
      references public.tenants(id)
      not valid;
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'click_events_ref_code_fk'
      and conrelid = 'public.click_events'::regclass
  ) then
    alter table public.click_events
      add constraint click_events_ref_code_fk
      foreign key (ref_code)
      references public.tracking_links(ref_code)
      not valid;
  end if;
end
$$;

alter table public.click_events
  alter column updated_at set default now(),
  alter column updated_at set not null;

-- conversation_events
create table if not exists public.conversation_events (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id),
  phone_hash text,
  message_text text,
  role text check (role in ('user', 'assistant')),
  revenue numeric(10,2) default 0 check (revenue >= 0),
  "timestamp" timestamptz default now(),
  updated_at timestamptz not null default now()
);

alter table public.conversation_events
  add column if not exists tenant_id uuid,
  add column if not exists phone_hash text,
  add column if not exists message_text text,
  add column if not exists role text,
  add column if not exists revenue numeric(10,2) default 0,
  add column if not exists "timestamp" timestamptz default now(),
  add column if not exists updated_at timestamptz default now();

update public.conversation_events
set
  role = coalesce(role, 'assistant'),
  revenue = greatest(coalesce(revenue, event_value, 0), 0),
  "timestamp" = coalesce("timestamp", occurred_at, now()),
  updated_at = coalesce(updated_at, now())
where role is null
   or revenue is null
   or "timestamp" is null
   or updated_at is null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'conversation_events_tenant_id_fk'
      and conrelid = 'public.conversation_events'::regclass
  ) then
    alter table public.conversation_events
      add constraint conversation_events_tenant_id_fk
      foreign key (tenant_id)
      references public.tenants(id)
      not valid;
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'conversation_events_role_check'
      and conrelid = 'public.conversation_events'::regclass
  ) then
    alter table public.conversation_events
      add constraint conversation_events_role_check
      check (role in ('user', 'assistant'));
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'conversation_events_revenue_check'
      and conrelid = 'public.conversation_events'::regclass
  ) then
    alter table public.conversation_events
      add constraint conversation_events_revenue_check
      check (revenue >= 0);
  end if;
end
$$;

alter table public.conversation_events
  alter column revenue set default 0,
  alter column updated_at set default now(),
  alter column updated_at set not null;

-- orders
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id),
  phone_hash text,
  revenue numeric(10,2) not null check (revenue > 0),
  order_id text unique,
  "timestamp" timestamptz default now(),
  updated_at timestamptz not null default now()
);

alter table public.orders
  add column if not exists tenant_id uuid,
  add column if not exists phone_hash text,
  add column if not exists revenue numeric(10,2),
  add column if not exists order_id text,
  add column if not exists "timestamp" timestamptz default now(),
  add column if not exists updated_at timestamptz default now();

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'orders_tenant_id_fk'
      and conrelid = 'public.orders'::regclass
  ) then
    alter table public.orders
      add constraint orders_tenant_id_fk
      foreign key (tenant_id)
      references public.tenants(id)
      not valid;
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'orders_order_id_key'
      and conrelid = 'public.orders'::regclass
  ) then
    alter table public.orders
      add constraint orders_order_id_key unique (order_id);
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'orders_revenue_check'
      and conrelid = 'public.orders'::regclass
  ) then
    alter table public.orders
      add constraint orders_revenue_check
      check (revenue > 0);
  end if;
end
$$;

update public.orders
set
  "timestamp" = coalesce("timestamp", now()),
  updated_at = coalesce(updated_at, now())
where "timestamp" is null
   or updated_at is null;

alter table public.orders
  alter column updated_at set default now(),
  alter column updated_at set not null;

-- RLS
alter table public.tracking_links enable row level security;
alter table public.click_events enable row level security;
alter table public.conversation_events enable row level security;
alter table public.orders enable row level security;

drop policy if exists "Tenant tracking_links" on public.tracking_links;
create policy "Tenant tracking_links"
on public.tracking_links
for all
using (tenant_id = public.get_tenant_id())
with check (tenant_id = public.get_tenant_id());

drop policy if exists "Tenant click_events" on public.click_events;
create policy "Tenant click_events"
on public.click_events
for all
using (tenant_id = public.get_tenant_id())
with check (tenant_id = public.get_tenant_id());

drop policy if exists "Tenant conversation_events" on public.conversation_events;
create policy "Tenant conversation_events"
on public.conversation_events
for all
using (tenant_id = public.get_tenant_id())
with check (tenant_id = public.get_tenant_id());

drop policy if exists "Tenant orders" on public.orders;
create policy "Tenant orders"
on public.orders
for all
using (tenant_id = public.get_tenant_id())
with check (tenant_id = public.get_tenant_id());

-- Indexes
create index if not exists idx_tracking_tenant_time
  on public.tracking_links (tenant_id, created_at desc);

create index if not exists idx_click_phone
  on public.click_events (phone_hash);

create index if not exists idx_convo_phone_time
  on public.conversation_events (phone_hash, "timestamp" desc);

create index if not exists idx_orders_phone
  on public.orders (phone_hash);

-- updated_at triggers

drop trigger if exists trg_tracking_links_set_updated_at on public.tracking_links;
create trigger trg_tracking_links_set_updated_at
before update on public.tracking_links
for each row
execute function public.trigger_set_timestamp();

drop trigger if exists trg_click_events_set_updated_at on public.click_events;
create trigger trg_click_events_set_updated_at
before update on public.click_events
for each row
execute function public.trigger_set_timestamp();

drop trigger if exists trg_conversation_events_set_updated_at on public.conversation_events;
create trigger trg_conversation_events_set_updated_at
before update on public.conversation_events
for each row
execute function public.trigger_set_timestamp();

drop trigger if exists trg_orders_set_updated_at on public.orders;
create trigger trg_orders_set_updated_at
before update on public.orders
for each row
execute function public.trigger_set_timestamp();

grant select, insert, update, delete on public.tracking_links to authenticated, service_role;
grant select, insert, update, delete on public.click_events to authenticated, service_role;
grant select, insert, update, delete on public.conversation_events to authenticated, service_role;
grant select, insert, update, delete on public.orders to authenticated, service_role;

commit;
