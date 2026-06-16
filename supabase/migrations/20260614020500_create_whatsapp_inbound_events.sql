begin;

create extension if not exists pgcrypto;

do $$
begin
  if to_regclass('public.tenants') is null then
    raise exception 'whatsapp_inbound_events_requires_public_tenants';
  end if;

  if to_regclass('public.sales_sources') is null then
    raise exception 'whatsapp_inbound_events_requires_public_sales_sources';
  end if;

  if to_regclass('public.whatsapp_phone_number_mappings') is null then
    raise exception 'whatsapp_inbound_events_requires_public_whatsapp_phone_number_mappings';
  end if;
end
$$;

create table if not exists public.whatsapp_inbound_events (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  sales_source_id uuid not null references public.sales_sources(id) on delete cascade,
  mapping_id uuid not null references public.whatsapp_phone_number_mappings(id) on delete cascade,
  phone_number_id text not null,
  business_account_id text null,
  provider_message_id text not null,
  from_phone_hash text null,
  message_type text not null,
  message_text text null,
  payload_digest text null,
  received_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint whatsapp_inbound_events_phone_number_id_not_blank
    check (phone_number_id = btrim(phone_number_id) and length(phone_number_id) > 0),
  constraint whatsapp_inbound_events_provider_message_id_not_blank
    check (provider_message_id = btrim(provider_message_id) and length(provider_message_id) > 0),
  constraint whatsapp_inbound_events_message_type_not_blank
    check (message_type = btrim(message_type) and length(message_type) > 0),
  constraint whatsapp_inbound_events_business_account_id_not_blank
    check (
      business_account_id is null
      or (business_account_id = btrim(business_account_id) and length(business_account_id) > 0)
    ),
  constraint whatsapp_inbound_events_from_phone_hash_not_blank
    check (
      from_phone_hash is null
      or (from_phone_hash = btrim(from_phone_hash) and length(from_phone_hash) > 0)
    ),
  constraint whatsapp_inbound_events_payload_digest_not_blank
    check (
      payload_digest is null
      or (payload_digest = btrim(payload_digest) and length(payload_digest) > 0)
    )
);

create unique index if not exists idx_whatsapp_inbound_events_phone_provider_message
  on public.whatsapp_inbound_events (phone_number_id, provider_message_id);

create index if not exists idx_whatsapp_inbound_events_provider_message_id
  on public.whatsapp_inbound_events (provider_message_id);

create index if not exists idx_whatsapp_inbound_events_tenant_id
  on public.whatsapp_inbound_events (tenant_id);

create index if not exists idx_whatsapp_inbound_events_sales_source_id
  on public.whatsapp_inbound_events (sales_source_id);

create index if not exists idx_whatsapp_inbound_events_mapping_id
  on public.whatsapp_inbound_events (mapping_id);

create index if not exists idx_whatsapp_inbound_events_phone_number_id
  on public.whatsapp_inbound_events (phone_number_id);

create index if not exists idx_whatsapp_inbound_events_received_at_desc
  on public.whatsapp_inbound_events (received_at desc);

create or replace function public.whatsapp_inbound_events_assert_mapping_source_consistency()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if not exists (
    select 1
    from public.whatsapp_phone_number_mappings m
    join public.sales_sources s on s.id = new.sales_source_id
    where m.id = new.mapping_id
      and m.tenant_id = new.tenant_id
      and m.sales_source_id = new.sales_source_id
      and m.phone_number_id = new.phone_number_id
      and m.status = 'active'
      and (m.business_account_id is null or m.business_account_id = new.business_account_id)
      and s.tenant_id = new.tenant_id
      and s.provider = 'whatsapp_assistant'
      and s.status = 'active'
  ) then
    raise exception 'whatsapp_inbound_events_mapping_source_inconsistent'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_whatsapp_inbound_events_assert_mapping_source_consistency
  on public.whatsapp_inbound_events;
create trigger trg_whatsapp_inbound_events_assert_mapping_source_consistency
before insert or update of tenant_id, sales_source_id, mapping_id, phone_number_id, business_account_id
on public.whatsapp_inbound_events
for each row
execute function public.whatsapp_inbound_events_assert_mapping_source_consistency();

alter table public.whatsapp_inbound_events enable row level security;
alter table public.whatsapp_inbound_events force row level security;

drop policy if exists whatsapp_inbound_events_service_role_all
  on public.whatsapp_inbound_events;
create policy whatsapp_inbound_events_service_role_all
on public.whatsapp_inbound_events
for all
to service_role
using (true)
with check (true);

revoke all on table public.whatsapp_inbound_events from public;
revoke all on table public.whatsapp_inbound_events from anon;
revoke all on table public.whatsapp_inbound_events from authenticated;

grant select, insert, update, delete on table public.whatsapp_inbound_events to service_role;

revoke all on function public.whatsapp_inbound_events_assert_mapping_source_consistency() from public;
revoke all on function public.whatsapp_inbound_events_assert_mapping_source_consistency() from anon;
revoke all on function public.whatsapp_inbound_events_assert_mapping_source_consistency() from authenticated;

grant execute on function public.whatsapp_inbound_events_assert_mapping_source_consistency() to service_role;

commit;
