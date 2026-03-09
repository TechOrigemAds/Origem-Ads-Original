begin;

create extension if not exists pgcrypto;

create table if not exists public.tracking_links (
  id uuid not null default gen_random_uuid(),
  tenant_id uuid not null,
  name text not null,
  slug text not null,
  destination_type text not null default 'whatsapp',
  destination_url text null,
  phone_number text null, -- E.164, required when destination_type = 'whatsapp'
  prefill_message text null, -- supports placeholder {ref}
  utm_source text null,
  utm_medium text null,
  utm_campaign text null,
  utm_content text null,
  utm_term text null,
  ad_account_id text null,
  campaign_id text null,
  adset_id text null,
  ad_id text null,
  active boolean not null default true,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tracking_links_pkey primary key (id),
  constraint tracking_links_destination_type_check
    check (destination_type in ('whatsapp', 'url')),
  constraint tracking_links_tenant_slug_unique
    unique (tenant_id, slug)
);

alter table public.tracking_links
  add column if not exists tenant_id uuid,
  add column if not exists name text,
  add column if not exists slug text,
  add column if not exists destination_type text default 'whatsapp',
  add column if not exists destination_url text,
  add column if not exists phone_number text,
  add column if not exists prefill_message text,
  add column if not exists utm_source text,
  add column if not exists utm_medium text,
  add column if not exists utm_campaign text,
  add column if not exists utm_content text,
  add column if not exists utm_term text,
  add column if not exists ad_account_id text,
  add column if not exists campaign_id text,
  add column if not exists adset_id text,
  add column if not exists ad_id text,
  add column if not exists active boolean default true,
  add column if not exists metadata jsonb default '{}'::jsonb,
  add column if not exists created_at timestamptz default now(),
  add column if not exists updated_at timestamptz default now();

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'tracking_links_destination_type_check'
      and conrelid = 'public.tracking_links'::regclass
  ) then
    alter table public.tracking_links
      add constraint tracking_links_destination_type_check
      check (destination_type in ('whatsapp', 'url'));
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'tracking_links_tenant_slug_unique'
      and conrelid = 'public.tracking_links'::regclass
  ) then
    alter table public.tracking_links
      add constraint tracking_links_tenant_slug_unique
      unique (tenant_id, slug);
  end if;
end
$$;

create table if not exists public.click_events (
  id uuid not null default gen_random_uuid(),
  tracking_link_id uuid not null,
  tenant_id uuid not null,
  click_id text not null, -- CLK_{nanoid}, internal click identifier
  ref_code text not null, -- short code appended to WhatsApp message
  session_id text null,
  ip_hash text null, -- hashed IP only, never raw IP
  user_agent text null,
  referer text null,
  country text null,
  region text null,
  fbclid text null,
  gclid text null,
  ctwa_clid text null, -- Meta click-to-WhatsApp native ID
  utm_source text null,
  utm_medium text null,
  utm_campaign text null,
  utm_content text null,
  utm_term text null,
  query_params jsonb not null default '{}'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  clicked_at timestamptz not null default now(),
  constraint click_events_pkey primary key (id),
  constraint click_events_tracking_link_id_fk
    foreign key (tracking_link_id)
    references public.tracking_links(id),
  constraint click_events_click_id_unique unique (click_id),
  constraint click_events_ref_code_unique unique (ref_code)
);

alter table public.click_events
  add column if not exists tracking_link_id uuid,
  add column if not exists tenant_id uuid,
  add column if not exists click_id text,
  add column if not exists ref_code text,
  add column if not exists session_id text,
  add column if not exists ip_hash text,
  add column if not exists user_agent text,
  add column if not exists referer text,
  add column if not exists country text,
  add column if not exists region text,
  add column if not exists fbclid text,
  add column if not exists gclid text,
  add column if not exists ctwa_clid text,
  add column if not exists utm_source text,
  add column if not exists utm_medium text,
  add column if not exists utm_campaign text,
  add column if not exists utm_content text,
  add column if not exists utm_term text,
  add column if not exists query_params jsonb default '{}'::jsonb,
  add column if not exists metadata jsonb default '{}'::jsonb,
  add column if not exists clicked_at timestamptz default now();

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'click_events_tracking_link_id_fk'
      and conrelid = 'public.click_events'::regclass
  ) then
    alter table public.click_events
      add constraint click_events_tracking_link_id_fk
      foreign key (tracking_link_id)
      references public.tracking_links(id);
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'click_events_click_id_unique'
      and conrelid = 'public.click_events'::regclass
  ) then
    alter table public.click_events
      add constraint click_events_click_id_unique
      unique (click_id);
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'click_events_ref_code_unique'
      and conrelid = 'public.click_events'::regclass
  ) then
    alter table public.click_events
      add constraint click_events_ref_code_unique
      unique (ref_code);
  end if;
end
$$;

create table if not exists public.identity_map (
  id uuid not null default gen_random_uuid(),
  tenant_id uuid not null,
  click_id text not null,
  ref_code text null,
  phone_number text null, -- E.164
  phone_hash text null, -- sha256 hash of phone_number
  crm_id text null,
  matched_at timestamptz not null default now(),
  match_method text not null, -- 'prefill_code' | 'ctwa_clid' | 'probabilistic' | 'pending'
  confidence numeric(5,4) not null default 0,
  metadata jsonb not null default '{}'::jsonb,
  constraint identity_map_pkey primary key (id),
  constraint identity_map_match_method_check
    check (match_method in ('prefill_code', 'ctwa_clid', 'probabilistic', 'pending')),
  constraint identity_map_confidence_range_check
    check (confidence >= 0 and confidence <= 1)
);

alter table public.identity_map
  add column if not exists tenant_id uuid,
  add column if not exists click_id text,
  add column if not exists ref_code text,
  add column if not exists phone_number text,
  add column if not exists phone_hash text,
  add column if not exists crm_id text,
  add column if not exists matched_at timestamptz default now(),
  add column if not exists match_method text,
  add column if not exists confidence numeric(5,4) default 0,
  add column if not exists metadata jsonb default '{}'::jsonb;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'identity_map_match_method_check'
      and conrelid = 'public.identity_map'::regclass
  ) then
    alter table public.identity_map
      add constraint identity_map_match_method_check
      check (match_method in ('prefill_code', 'ctwa_clid', 'probabilistic', 'pending'));
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'identity_map_confidence_range_check'
      and conrelid = 'public.identity_map'::regclass
  ) then
    alter table public.identity_map
      add constraint identity_map_confidence_range_check
      check (confidence >= 0 and confidence <= 1);
  end if;
end
$$;

create table if not exists public.conversation_events (
  id uuid not null default gen_random_uuid(),
  tenant_id uuid not null,
  identity_id uuid null,
  click_id text null,
  phone_number text null,
  event_type text not null, -- 'contact' | 'quote_request' | 'quote_approved' | 'purchase'
  event_value numeric null,
  metadata jsonb not null default '{}'::jsonb,
  occurred_at timestamptz not null default now(),
  constraint conversation_events_pkey primary key (id),
  constraint conversation_events_identity_id_fk
    foreign key (identity_id)
    references public.identity_map(id),
  constraint conversation_events_event_type_check
    check (event_type in ('contact', 'quote_request', 'quote_approved', 'purchase'))
);

alter table public.conversation_events
  add column if not exists tenant_id uuid,
  add column if not exists identity_id uuid,
  add column if not exists click_id text,
  add column if not exists phone_number text,
  add column if not exists event_type text,
  add column if not exists event_value numeric,
  add column if not exists metadata jsonb default '{}'::jsonb,
  add column if not exists occurred_at timestamptz default now();

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'conversation_events_identity_id_fk'
      and conrelid = 'public.conversation_events'::regclass
  ) then
    alter table public.conversation_events
      add constraint conversation_events_identity_id_fk
      foreign key (identity_id)
      references public.identity_map(id);
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'conversation_events_event_type_check'
      and conrelid = 'public.conversation_events'::regclass
  ) then
    alter table public.conversation_events
      add constraint conversation_events_event_type_check
      check (event_type in ('contact', 'quote_request', 'quote_approved', 'purchase'));
  end if;
end
$$;

create index if not exists idx_tracking_links_tenant_slug
  on public.tracking_links (tenant_id, slug);

create index if not exists idx_tracking_links_tenant_active
  on public.tracking_links (tenant_id, active);

create index if not exists idx_click_events_tenant_clicked_at
  on public.click_events (tenant_id, clicked_at desc);

create index if not exists idx_click_events_ref_code
  on public.click_events (ref_code);

create index if not exists idx_click_events_fbclid
  on public.click_events (fbclid)
  where fbclid is not null;

create index if not exists idx_click_events_gclid
  on public.click_events (gclid)
  where gclid is not null;

create index if not exists idx_click_events_ctwa_clid
  on public.click_events (ctwa_clid)
  where ctwa_clid is not null;

create index if not exists idx_identity_map_tenant_ref_code
  on public.identity_map (tenant_id, ref_code);

create index if not exists idx_identity_map_tenant_phone_hash
  on public.identity_map (tenant_id, phone_hash);

create index if not exists idx_conversation_events_tenant_occurred
  on public.conversation_events (tenant_id, occurred_at desc);

alter table public.tracking_links enable row level security;
alter table public.click_events enable row level security;
alter table public.identity_map enable row level security;
alter table public.conversation_events enable row level security;

alter table public.tracking_links force row level security;
alter table public.click_events force row level security;
alter table public.identity_map force row level security;
alter table public.conversation_events force row level security;

drop policy if exists tracking_links_tenant_isolation on public.tracking_links;
create policy tracking_links_tenant_isolation
on public.tracking_links
for all
using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));

drop policy if exists click_events_tenant_isolation on public.click_events;
create policy click_events_tenant_isolation
on public.click_events
for all
using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));

drop policy if exists identity_map_tenant_isolation on public.identity_map;
create policy identity_map_tenant_isolation
on public.identity_map
for all
using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));

drop policy if exists conversation_events_tenant_isolation on public.conversation_events;
create policy conversation_events_tenant_isolation
on public.conversation_events
for all
using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));

grant select, insert, update, delete on public.tracking_links to authenticated;
grant select, insert, update, delete on public.click_events to authenticated;
grant select, insert, update, delete on public.identity_map to authenticated;
grant select, insert, update, delete on public.conversation_events to authenticated;

commit;
