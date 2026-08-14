begin;

create extension if not exists pgcrypto;

do $$
begin
  if to_regclass('public.tenants') is null then
    raise exception 'whatsapp_sale_candidates_requires_public_tenants';
  end if;

  if to_regclass('public.sales_sources') is null then
    raise exception 'whatsapp_sale_candidates_requires_public_sales_sources';
  end if;

  if to_regclass('public.whatsapp_phone_number_mappings') is null then
    raise exception 'whatsapp_sale_candidates_requires_public_whatsapp_phone_number_mappings';
  end if;

  if to_regclass('public.whatsapp_inbound_events') is null then
    raise exception 'whatsapp_sale_candidates_requires_public_whatsapp_inbound_events';
  end if;
end
$$;

create table if not exists public.whatsapp_sale_candidates (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  mapping_id uuid not null references public.whatsapp_phone_number_mappings(id) on delete cascade,
  sales_source_id uuid not null references public.sales_sources(id) on delete cascade,
  provider_message_id text not null,
  inbound_event_id uuid null references public.whatsapp_inbound_events(id) on delete set null,
  candidate_status text not null,
  decision_code text not null,
  evidence_level text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint whatsapp_sale_candidates_provider_message_id_not_blank
    check (provider_message_id = btrim(provider_message_id) and length(provider_message_id) > 0),
  constraint whatsapp_sale_candidates_candidate_status_check
    check (
      candidate_status in (
        'candidate_created',
        'candidate_duplicate',
        'candidate_rejected',
        'candidate_blocked',
        'candidate_review_required'
      )
    ),
  constraint whatsapp_sale_candidates_decision_code_not_blank
    check (decision_code = btrim(decision_code) and length(decision_code) > 0),
  constraint whatsapp_sale_candidates_evidence_level_check
    check (evidence_level in ('none', 'weak', 'structured', 'confirmed_manual', 'blocked')),
  constraint whatsapp_sale_candidates_tenant_mapping_provider_unique
    unique (tenant_id, mapping_id, provider_message_id)
);

create or replace function public.whatsapp_sale_candidates_assert_scope_consistency()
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
      and m.status = 'active'
      and s.tenant_id = new.tenant_id
      and s.provider = 'whatsapp_assistant'
      and s.status = 'active'
  ) then
    raise exception 'whatsapp_sale_candidates_mapping_source_inconsistent'
      using errcode = '23514';
  end if;

  if new.inbound_event_id is not null and not exists (
    select 1
    from public.whatsapp_inbound_events inbound
    where inbound.id = new.inbound_event_id
      and inbound.tenant_id = new.tenant_id
      and inbound.mapping_id = new.mapping_id
      and inbound.sales_source_id = new.sales_source_id
      and inbound.provider_message_id = new.provider_message_id
  ) then
    raise exception 'whatsapp_sale_candidates_inbound_event_inconsistent'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_whatsapp_sale_candidates_assert_scope_consistency
  on public.whatsapp_sale_candidates;
create trigger trg_whatsapp_sale_candidates_assert_scope_consistency
before insert or update of tenant_id, mapping_id, sales_source_id, provider_message_id, inbound_event_id
on public.whatsapp_sale_candidates
for each row
execute function public.whatsapp_sale_candidates_assert_scope_consistency();

alter table public.whatsapp_sale_candidates enable row level security;
alter table public.whatsapp_sale_candidates force row level security;

drop policy if exists whatsapp_sale_candidates_service_role_all
  on public.whatsapp_sale_candidates;
create policy whatsapp_sale_candidates_service_role_all
on public.whatsapp_sale_candidates
for all
to service_role
using (true)
with check (true);

revoke all on table public.whatsapp_sale_candidates from public;
revoke all on table public.whatsapp_sale_candidates from anon;
revoke all on table public.whatsapp_sale_candidates from authenticated;

grant select, insert, update, delete on table public.whatsapp_sale_candidates to service_role;

revoke all on function public.whatsapp_sale_candidates_assert_scope_consistency() from public;
revoke all on function public.whatsapp_sale_candidates_assert_scope_consistency() from anon;
revoke all on function public.whatsapp_sale_candidates_assert_scope_consistency() from authenticated;

grant execute on function public.whatsapp_sale_candidates_assert_scope_consistency() to service_role;

commit;
