-- [CABECALHO FIXO] PROMPT 15 - Campaign Features (V6 Foundation)
-- Auditoria: adprofitradar/conversation_features OK.

begin;

create extension if not exists pgcrypto;

do $$
begin
  if to_regclass('public.adprofitradar') is null then
    raise exception '[campaign_features] relacao obrigatoria ausente: public.adprofitradar';
  end if;

  if to_regclass('public.conversation_features') is null then
    raise exception '[campaign_features] tabela obrigatoria ausente: public.conversation_features';
  end if;

  raise notice '[campaign_features] auditoria: ok';
end
$$;

create table if not exists public.campaign_features (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  campaign_id text not null,
  clicks int not null default 0,
  conversations int not null default 0,
  orders int not null default 0,
  revenue numeric(12, 2) not null default 0,
  expected_revenue numeric(12, 2) not null default 0,
  conversion_rate numeric(6, 4) not null default 0,
  computed_at timestamptz not null default now()
);

alter table public.campaign_features
  add column if not exists tenant_id uuid,
  add column if not exists campaign_id text,
  add column if not exists clicks int,
  add column if not exists conversations int,
  add column if not exists orders int,
  add column if not exists revenue numeric(12, 2),
  add column if not exists expected_revenue numeric(12, 2),
  add column if not exists conversion_rate numeric(6, 4),
  add column if not exists computed_at timestamptz;

do $$
declare
  v_check record;
  v_tenant_id_type text;
  v_campaign_id_type text;
  v_clicks_type text;
  v_conversations_type text;
  v_orders_type text;
  v_revenue_type text;
  v_expected_revenue_type text;
  v_conversion_rate_type text;
  v_computed_at_type text;
begin
  select udt_name into v_tenant_id_type
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'campaign_features'
    and column_name = 'tenant_id';

  select udt_name into v_campaign_id_type
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'campaign_features'
    and column_name = 'campaign_id';

  select udt_name into v_clicks_type
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'campaign_features'
    and column_name = 'clicks';

  select udt_name into v_conversations_type
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'campaign_features'
    and column_name = 'conversations';

  select udt_name into v_orders_type
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'campaign_features'
    and column_name = 'orders';

  select udt_name into v_revenue_type
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'campaign_features'
    and column_name = 'revenue';

  select udt_name into v_expected_revenue_type
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'campaign_features'
    and column_name = 'expected_revenue';

  select udt_name into v_conversion_rate_type
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'campaign_features'
    and column_name = 'conversion_rate';

  select udt_name into v_computed_at_type
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'campaign_features'
    and column_name = 'computed_at';

  for v_check in
    select c.conname
    from pg_constraint c
    where c.conrelid = 'public.campaign_features'::regclass
      and c.contype = 'c'
  loop
    execute format(
      'alter table public.campaign_features drop constraint if exists %I',
      v_check.conname
    );
  end loop;

  execute 'alter table public.campaign_features alter column clicks drop default';
  execute 'alter table public.campaign_features alter column conversations drop default';
  execute 'alter table public.campaign_features alter column orders drop default';
  execute 'alter table public.campaign_features alter column revenue drop default';
  execute 'alter table public.campaign_features alter column expected_revenue drop default';
  execute 'alter table public.campaign_features alter column conversion_rate drop default';
  execute 'alter table public.campaign_features alter column computed_at drop default';

  if v_tenant_id_type is not null and v_tenant_id_type <> 'uuid' then
    execute '
      alter table public.campaign_features
      alter column tenant_id type uuid
      using nullif(tenant_id::text, '''')::uuid
    ';
  end if;

  if v_campaign_id_type is not null and v_campaign_id_type <> 'text' then
    execute '
      alter table public.campaign_features
      alter column campaign_id type text
      using campaign_id::text
    ';
  end if;

  if v_clicks_type is not null and v_clicks_type <> 'int4' then
    execute '
      alter table public.campaign_features
      alter column clicks type int
      using coalesce(
        nullif(regexp_replace(clicks::text, ''[^0-9-]'', '''', ''g''), ''''),
        ''0''
      )::int
    ';
  end if;

  if v_conversations_type is not null and v_conversations_type <> 'int4' then
    execute '
      alter table public.campaign_features
      alter column conversations type int
      using coalesce(
        nullif(regexp_replace(conversations::text, ''[^0-9-]'', '''', ''g''), ''''),
        ''0''
      )::int
    ';
  end if;

  if v_orders_type is not null and v_orders_type <> 'int4' then
    execute '
      alter table public.campaign_features
      alter column orders type int
      using coalesce(
        nullif(regexp_replace(orders::text, ''[^0-9-]'', '''', ''g''), ''''),
        ''0''
      )::int
    ';
  end if;

  if v_revenue_type is not null and v_revenue_type not in ('numeric', 'float8', 'float4') then
    execute '
      alter table public.campaign_features
      alter column revenue type numeric(12, 2)
      using coalesce(
        nullif(regexp_replace(revenue::text, ''[^0-9.-]'', '''', ''g''), ''''),
        ''0''
      )::numeric(12, 2)
    ';
  end if;

  if v_expected_revenue_type is not null and v_expected_revenue_type not in ('numeric', 'float8', 'float4') then
    execute '
      alter table public.campaign_features
      alter column expected_revenue type numeric(12, 2)
      using coalesce(
        nullif(regexp_replace(expected_revenue::text, ''[^0-9.-]'', '''', ''g''), ''''),
        ''0''
      )::numeric(12, 2)
    ';
  end if;

  if v_conversion_rate_type is not null and v_conversion_rate_type not in ('numeric', 'float8', 'float4') then
    execute '
      alter table public.campaign_features
      alter column conversion_rate type numeric(6, 4)
      using coalesce(
        nullif(regexp_replace(conversion_rate::text, ''[^0-9.-]'', '''', ''g''), ''''),
        ''0''
      )::numeric(6, 4)
    ';
  end if;

  if v_computed_at_type is not null and v_computed_at_type <> 'timestamptz' then
    execute '
      alter table public.campaign_features
      alter column computed_at type timestamptz
      using coalesce(
        nullif(computed_at::text, '''')::timestamptz,
        now()
      )
    ';
  end if;
end
$$;

update public.campaign_features
set
  clicks = coalesce(clicks, 0),
  conversations = coalesce(conversations, 0),
  orders = coalesce(orders, 0),
  revenue = coalesce(revenue, 0),
  expected_revenue = coalesce(expected_revenue, 0),
  conversion_rate = coalesce(conversion_rate, 0),
  campaign_id = coalesce(nullif(campaign_id, ''), 'unknown_campaign'),
  computed_at = coalesce(computed_at, now())
where clicks is null
   or conversations is null
   or orders is null
   or revenue is null
   or expected_revenue is null
   or conversion_rate is null
   or campaign_id is null
   or campaign_id = ''
   or computed_at is null;

do $$
begin
  if to_regclass('public.tenants') is not null then
    delete from public.campaign_features cf
    where cf.tenant_id is null
       or not exists (
         select 1
         from public.tenants t
         where t.id = cf.tenant_id
       );
  end if;

  if to_regclass('public.tenants') is not null
     and not exists (
       select 1
       from pg_constraint
       where conname = 'campaign_features_tenant_fk'
         and conrelid = 'public.campaign_features'::regclass
     ) then
    alter table public.campaign_features
      add constraint campaign_features_tenant_fk
      foreign key (tenant_id)
      references public.tenants (id)
      on delete cascade;
  end if;
end
$$;

alter table public.campaign_features
  alter column campaign_id set not null,
  alter column clicks set default 0,
  alter column clicks set not null,
  alter column conversations set default 0,
  alter column conversations set not null,
  alter column orders set default 0,
  alter column orders set not null,
  alter column revenue set default 0,
  alter column revenue set not null,
  alter column expected_revenue set default 0,
  alter column expected_revenue set not null,
  alter column conversion_rate set default 0,
  alter column conversion_rate set not null,
  alter column computed_at set default now(),
  alter column computed_at set not null;

create unique index if not exists idx_campaign_features_tenant_campaign
  on public.campaign_features (tenant_id, campaign_id);

create index if not exists idx_campaign_features_time
  on public.campaign_features (tenant_id, computed_at desc);

alter table public.campaign_features enable row level security;
alter table public.campaign_features force row level security;

drop policy if exists campaign_features_tenant_access on public.campaign_features;
create policy campaign_features_tenant_access
  on public.campaign_features
  for all
  to authenticated
  using (public.is_tenant_member(tenant_id))
  with check (public.is_tenant_member(tenant_id));

drop policy if exists campaign_features_service_role_all on public.campaign_features;
create policy campaign_features_service_role_all
  on public.campaign_features
  for all
  to service_role
  using (true)
  with check (true);

revoke all on table public.campaign_features from public;
revoke all on table public.campaign_features from anon;
revoke all on table public.campaign_features from authenticated;
grant select, insert, update, delete on table public.campaign_features to authenticated;
grant select, insert, update, delete on table public.campaign_features to service_role;

-- Populate inicial tenant demo (de adprofitradar) com fallback de colunas legadas.
insert into public.campaign_features (
  tenant_id,
  campaign_id,
  clicks,
  conversations,
  orders,
  revenue,
  conversion_rate,
  expected_revenue
)
select
  (
    coalesce(
      nullif(to_jsonb(apr) ->> 'tenantid', ''),
      nullif(to_jsonb(apr) ->> 'tenant_id', '')
    )
  )::uuid as tenant_id,
  coalesce(
    nullif(to_jsonb(apr) ->> 'campaignid', ''),
    nullif(to_jsonb(apr) ->> 'campaign_id', ''),
    nullif(to_jsonb(apr) ->> 'externaladid', ''),
    'unknown_campaign'
  ) as campaign_id,
  coalesce(
    nullif(to_jsonb(apr) ->> 'clicks_7d', '')::int,
    nullif(to_jsonb(apr) ->> 'clicks', '')::int,
    0
  ) as clicks,
  coalesce(
    nullif(to_jsonb(apr) ->> 'conversions_7d', '')::int,
    0
  ) as conversations,
  greatest(
    coalesce(
      nullif(to_jsonb(apr) ->> 'conversions_7d', '')::int,
      0
    ),
    1
  ) as orders,
  coalesce(
    nullif(to_jsonb(apr) ->> 'revenue_7d', '')::numeric,
    nullif(to_jsonb(apr) ->> 'revenue', '')::numeric,
    0::numeric
  )::numeric(12, 2) as revenue,
  case
    when coalesce(nullif(to_jsonb(apr) ->> 'conversions_7d', '')::numeric, 0::numeric) > 0::numeric then
      (
        coalesce(nullif(to_jsonb(apr) ->> 'conversions_7d', '')::numeric, 0::numeric)
        /
        greatest(coalesce(nullif(to_jsonb(apr) ->> 'clicks_7d', '')::numeric, 0::numeric), 1::numeric)
      )::numeric(6, 4)
    else 0::numeric(6, 4)
  end as conversion_rate,
  coalesce(
    nullif(to_jsonb(apr) ->> 'expected_revenue', '')::numeric,
    nullif(to_jsonb(apr) ->> 'revenue_7d', '')::numeric,
    0::numeric
  )::numeric(12, 2) as expected_revenue
from public.adprofitradar apr
where (
  coalesce(
    nullif(to_jsonb(apr) ->> 'tenantid', ''),
    nullif(to_jsonb(apr) ->> 'tenant_id', '')
  )
)::uuid = '11111111-1111-1111-1111-111111111111'::uuid
on conflict (tenant_id, campaign_id)
do update
set
  clicks = excluded.clicks,
  conversations = excluded.conversations,
  orders = excluded.orders,
  revenue = excluded.revenue,
  conversion_rate = excluded.conversion_rate,
  expected_revenue = excluded.expected_revenue,
  computed_at = now();

commit;
