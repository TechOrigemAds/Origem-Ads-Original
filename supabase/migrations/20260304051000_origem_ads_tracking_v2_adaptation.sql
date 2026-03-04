begin;

-- Extensões necessárias para UUIDs e criptografia
create extension if not exists "uuid-ossp";
create extension if not exists pgcrypto;

-- 1) Evoluir tracking_sessions existente para sessão "real" (V2)
alter table public.tracking_sessions
  add column if not exists ip_address inet,
  add column if not exists user_agent text,
  add column if not exists referrer text,
  add column if not exists expires_at timestamptz;

-- Garantir unicidade lógica do token de sessão
create unique index if not exists idx_tracking_sessions_tracking_unique
  on public.tracking_sessions (tracking_id);

-- Índice para proteção de flood por IP
create index if not exists idx_tracking_sessions_ip_created_at
  on public.tracking_sessions (ip_address, created_at);

-- 2) Evoluir tenants para suportar integrações e janela de atribuição
alter table public.tenants
  add column if not exists platform text default 'shopify',
  add column if not exists store_domain text,
  add column if not exists webhook_secret text default md5(random()::text || clock_timestamp()::text),
  add column if not exists attribution_window_days int default 7;

-- 3) Evoluir tabela de sales para suportar deduplicação e metadata
alter table public.sales
  add column if not exists unique_external_id text,
  add column if not exists metadata jsonb,
  add column if not exists external_id text,
  add column if not exists provider text default 'unknown',
  add column if not exists raw_payload jsonb;

-- Deduplicação de vendas por tenant + id externo (ex: Shopify order id)
create unique index if not exists idx_sales_tenant_unique_external_id
  on public.sales (tenant_id, unique_external_id)
  where unique_external_id is not null;

create unique index if not exists idx_sales_tenant_external
  on public.sales (tenant_id, external_id)
  where external_id is not null;

-- 4) Função de atribuição de venda (last-click na janela ativa)
create or replace function public.attribute_sale(
  p_tracking_id text,
  p_revenue numeric,
  p_unique_external_id text default null,
  p_metadata jsonb default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session_id uuid;
  v_tenant_id uuid;
  v_ad_id uuid;
begin
  -- Localiza a sessão mais recente para esse tracking_id,
  -- respeitando a janela de expiração quando configurada.
  select id, tenant_id, ad_id
  into v_session_id, v_tenant_id, v_ad_id
  from public.tracking_sessions
  where tracking_id = p_tracking_id
    and (expires_at is null or expires_at > now())
  order by created_at desc
  limit 1;

  if v_session_id is not null then
    begin
      insert into public.sales (
        tenant_id,
        ad_id,
        tracking_id,
        revenue,
        unique_external_id,
        metadata,
        created_at
      )
      values (
        v_tenant_id,
        v_ad_id,
        p_tracking_id,
        p_revenue,
        p_unique_external_id,
        p_metadata,
        now()
      )
      on conflict (tenant_id, unique_external_id)
      do nothing;
    exception
      when unique_violation then
        -- Se outra transação já inseriu essa venda (mesmo tenant + external_id),
        -- simplesmente ignoramos para garantir idempotência.
        null;
    end;
  end if;
end;
$$;

revoke all on function public.attribute_sale(text, numeric, text, jsonb) from public;
grant execute on function public.attribute_sale(text, numeric, text, jsonb) to service_role;

-- 5) Anti-fraude básico em tracking_sessions (bot detection + click flood + janela padrão)
create or replace function public.before_insert_tracking_session()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_recent_clicks int;
begin
  -- Bot detection simples por user-agent
  if new.user_agent ilike '%bot%'
     or new.user_agent ilike '%crawler%'
     or new.user_agent ilike '%spider%' then
    return null;
  end if;

  -- Proteção contra flood de cliques do mesmo IP em 5 segundos
  if new.ip_address is not null then
    select count(*)
    into v_recent_clicks
    from public.tracking_sessions
    where ip_address = new.ip_address
      and created_at > now() - interval '5 seconds';

    if v_recent_clicks > 5 then
      return null;
    end if;
  end if;

  -- Janela padrão de 7 dias se não for definida explicitamente
  if new.expires_at is null then
    new.expires_at := now() + interval '7 days';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_before_insert_tracking_session on public.tracking_sessions;

create trigger trg_before_insert_tracking_session
before insert on public.tracking_sessions
for each row
execute function public.before_insert_tracking_session();

-- 6) Event stream tracking_events (para pixel / análises avançadas)
create table if not exists public.tracking_events (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  ad_id uuid,
  tracking_id text,
  event_type text not null check (event_type in ('click','view','lead','sale','page_view','checkout_view','add_to_cart')),
  revenue numeric(14, 2),
  metadata jsonb,
  created_at timestamptz not null default now()
);

alter table public.tracking_events
  add column if not exists tenant_id uuid,
  add column if not exists ad_id uuid,
  add column if not exists tracking_id text,
  add column if not exists event_type text,
  add column if not exists revenue numeric(14, 2),
  add column if not exists metadata jsonb,
  add column if not exists external_id text,
  add column if not exists provider text,
  add column if not exists raw_payload jsonb,
  add column if not exists created_at timestamptz not null default now();

create index if not exists idx_tracking_events_tracking_id
  on public.tracking_events (tracking_id);

create index if not exists idx_tracking_events_tenant
  on public.tracking_events (tenant_id);

create index if not exists idx_tracking_events_tenant_created_at
  on public.tracking_events (tenant_id, created_at);

create index if not exists idx_tracking_events_type
  on public.tracking_events (event_type);

-- Opcional: vincular eventos ao par (ad_id, tenant_id) se existir
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'tracking_events_ad_tenant_fk'
      and conrelid = 'public.tracking_events'::regclass
  ) then
    alter table public.tracking_events
      add constraint tracking_events_ad_tenant_fk
      foreign key (ad_id, tenant_id)
      references public.ads (id, tenant_id)
      on delete set null;
  end if;
exception
  when undefined_table then
    raise notice 'Tabela ads ainda não existe neste ambiente, FK ignorada.';
end
$$;

-- RLS alinhado com multi-tenant atual
alter table public.tracking_events enable row level security;
alter table public.tracking_events force row level security;

drop policy if exists tracking_events_tenant_isolation on public.tracking_events;

create policy tracking_events_tenant_isolation
on public.tracking_events
for all
using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));

grant select, insert, update, delete on public.tracking_events to authenticated;

-- 7) Decision queue por tenant
create table if not exists public.decision_jobs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  status text default 'pending',
  created_at timestamptz default now()
);

create index if not exists idx_decision_jobs_status
  on public.decision_jobs (status);

commit;

