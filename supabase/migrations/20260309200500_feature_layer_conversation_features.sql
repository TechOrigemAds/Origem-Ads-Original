-- [CABECALHO FIXO] PROMPT 14 - Feature Layer (conversation_features)
-- Auditoria: conversation_events/event_stream OK.

begin;

create extension if not exists pgcrypto;

do $$
begin
  if to_regclass('public.event_stream') is null then
    raise exception '[conversation_features] tabela obrigatoria ausente: public.event_stream';
  end if;

  if to_regclass('public.conversation_events') is null then
    raise exception '[conversation_features] tabela obrigatoria ausente: public.conversation_events';
  end if;

  raise notice '[conversation_features] auditoria: ok';
end
$$;

create table if not exists public.conversation_features (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  phone_hash text,
  conversation_id text,
  messages_count int not null default 0,
  conversation_duration_seconds int not null default 0,
  budget_requested boolean not null default false,
  budget_sent boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.conversation_features
  add column if not exists tenant_id uuid,
  add column if not exists phone_hash text,
  add column if not exists conversation_id text,
  add column if not exists messages_count int,
  add column if not exists conversation_duration_seconds int,
  add column if not exists budget_requested boolean,
  add column if not exists budget_sent boolean,
  add column if not exists created_at timestamptz;

do $$
declare
  v_check record;
  v_tenant_id_type text;
  v_phone_hash_type text;
  v_conversation_id_type text;
  v_messages_count_type text;
  v_duration_type text;
  v_budget_requested_type text;
  v_budget_sent_type text;
  v_created_at_type text;
begin
  select udt_name into v_tenant_id_type
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'conversation_features'
    and column_name = 'tenant_id';

  select udt_name into v_phone_hash_type
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'conversation_features'
    and column_name = 'phone_hash';

  select udt_name into v_conversation_id_type
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'conversation_features'
    and column_name = 'conversation_id';

  select udt_name into v_messages_count_type
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'conversation_features'
    and column_name = 'messages_count';

  select udt_name into v_duration_type
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'conversation_features'
    and column_name = 'conversation_duration_seconds';

  select udt_name into v_budget_requested_type
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'conversation_features'
    and column_name = 'budget_requested';

  select udt_name into v_budget_sent_type
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'conversation_features'
    and column_name = 'budget_sent';

  select udt_name into v_created_at_type
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'conversation_features'
    and column_name = 'created_at';

  -- Remove legacy checks/defaults that can block type coercion.
  for v_check in
    select c.conname
    from pg_constraint c
    where c.conrelid = 'public.conversation_features'::regclass
      and c.contype = 'c'
  loop
    execute format(
      'alter table public.conversation_features drop constraint if exists %I',
      v_check.conname
    );
  end loop;

  execute 'alter table public.conversation_features alter column messages_count drop default';
  execute 'alter table public.conversation_features alter column conversation_duration_seconds drop default';
  execute 'alter table public.conversation_features alter column budget_requested drop default';
  execute 'alter table public.conversation_features alter column budget_sent drop default';
  execute 'alter table public.conversation_features alter column created_at drop default';

  if v_tenant_id_type is not null and v_tenant_id_type <> 'uuid' then
    execute '
      alter table public.conversation_features
      alter column tenant_id type uuid
      using nullif(tenant_id::text, '''')::uuid
    ';
  end if;

  if v_phone_hash_type is not null and v_phone_hash_type <> 'text' then
    execute '
      alter table public.conversation_features
      alter column phone_hash type text
      using phone_hash::text
    ';
  end if;

  if v_conversation_id_type is not null and v_conversation_id_type <> 'text' then
    execute '
      alter table public.conversation_features
      alter column conversation_id type text
      using conversation_id::text
    ';
  end if;

  if v_messages_count_type is not null and v_messages_count_type <> 'int4' then
    execute '
      alter table public.conversation_features
      alter column messages_count type int
      using coalesce(
        nullif(regexp_replace(messages_count::text, ''[^0-9-]'', '''', ''g''), ''''),
        ''0''
      )::int
    ';
  end if;

  if v_duration_type is not null and v_duration_type <> 'int4' then
    execute '
      alter table public.conversation_features
      alter column conversation_duration_seconds type int
      using coalesce(
        nullif(regexp_replace(conversation_duration_seconds::text, ''[^0-9-]'', '''', ''g''), ''''),
        ''0''
      )::int
    ';
  end if;

  if v_budget_requested_type is not null and v_budget_requested_type <> 'bool' then
    execute '
      alter table public.conversation_features
      alter column budget_requested type boolean
      using case
        when budget_requested is null then false
        when lower(btrim(budget_requested::text)) in (''true'', ''t'', ''1'', ''yes'', ''y'', ''sim'', ''s'') then true
        else false
      end
    ';
  end if;

  if v_budget_sent_type is not null and v_budget_sent_type <> 'bool' then
    execute '
      alter table public.conversation_features
      alter column budget_sent type boolean
      using case
        when budget_sent is null then false
        when lower(btrim(budget_sent::text)) in (''true'', ''t'', ''1'', ''yes'', ''y'', ''sim'', ''s'') then true
        else false
      end
    ';
  end if;

  if v_created_at_type is not null and v_created_at_type <> 'timestamptz' then
    execute '
      alter table public.conversation_features
      alter column created_at type timestamptz
      using coalesce(
        nullif(created_at::text, '''')::timestamptz,
        now()
      )
    ';
  end if;
end
$$;

update public.conversation_features
set
  messages_count = coalesce(messages_count, 0),
  conversation_duration_seconds = coalesce(conversation_duration_seconds, 0),
  budget_requested = coalesce(budget_requested, false),
  budget_sent = coalesce(budget_sent, false),
  created_at = coalesce(created_at, now())
where messages_count is null
   or conversation_duration_seconds is null
   or budget_requested is null
   or budget_sent is null
   or created_at is null;

alter table public.conversation_features
  alter column messages_count set default 0,
  alter column messages_count set not null,
  alter column conversation_duration_seconds set default 0,
  alter column conversation_duration_seconds set not null,
  alter column budget_requested set default false,
  alter column budget_requested set not null,
  alter column budget_sent set default false,
  alter column budget_sent set not null,
  alter column created_at set default now(),
  alter column created_at set not null;

do $$
begin
  if to_regclass('public.tenants') is not null then
    delete from public.conversation_features cf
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
       where conname = 'conversation_features_tenant_fk'
         and conrelid = 'public.conversation_features'::regclass
     ) then
    alter table public.conversation_features
      add constraint conversation_features_tenant_fk
      foreign key (tenant_id)
      references public.tenants (id)
      on delete cascade;
  end if;
end
$$;

create index if not exists idx_conv_features_tenant
  on public.conversation_features (tenant_id);

create index if not exists idx_conv_features_phone
  on public.conversation_features (tenant_id, phone_hash);

create unique index if not exists idx_conv_features_tenant_phone_conv
  on public.conversation_features (tenant_id, phone_hash, conversation_id);

alter table public.conversation_features enable row level security;
alter table public.conversation_features force row level security;

drop policy if exists conversation_features_tenant_conversations on public.conversation_features;
create policy conversation_features_tenant_conversations
  on public.conversation_features
  for all
  to authenticated
  using (public.is_tenant_member(tenant_id))
  with check (public.is_tenant_member(tenant_id));

drop policy if exists conversation_features_service_role_all on public.conversation_features;
create policy conversation_features_service_role_all
  on public.conversation_features
  for all
  to service_role
  using (true)
  with check (true);

revoke all on table public.conversation_features from public;
revoke all on table public.conversation_features from anon;
revoke all on table public.conversation_features from authenticated;
grant select, insert, update, delete on table public.conversation_features to authenticated;
grant select, insert, update, delete on table public.conversation_features to service_role;

-- Populate inicial do tenant demo.
with demo_agg as (
  select
    (
      coalesce(
        nullif(to_jsonb(cv) ->> 'tenant_id', ''),
        nullif(to_jsonb(cv) ->> 'tenantid', '')
      )
    )::uuid as tenant_id,
    coalesce(
      nullif(to_jsonb(cv) ->> 'phone_hash', ''),
      nullif(to_jsonb(cv) ->> 'phone_number', ''),
      nullif(to_jsonb(cv) ->> 'phonenumber', '')
    ) as phone_hash,
    coalesce(
      nullif(to_jsonb(cv) ->> 'conversation_id', ''),
      nullif(to_jsonb(cv) ->> 'conversationid', ''),
      nullif(to_jsonb(cv) ->> 'click_id', ''),
      cv.id::text
    ) as conversation_id,
    count(*)::int as messages_count,
    greatest(
      0,
      coalesce(
        extract(
          epoch from (
            max(
              coalesce(
                nullif(to_jsonb(cv) ->> 'occurred_at', '')::timestamptz,
                nullif(to_jsonb(cv) ->> 'timestamp', '')::timestamptz,
                now()
              )
            ) - min(
              coalesce(
                nullif(to_jsonb(cv) ->> 'occurred_at', '')::timestamptz,
                nullif(to_jsonb(cv) ->> 'timestamp', '')::timestamptz,
                now()
              )
            )
          )
        )::int,
        0
      )
    ) as conversation_duration_seconds,
    bool_or(
      coalesce(
        nullif(to_jsonb(cv) ->> 'event_type', ''),
        ''
      ) in ('quote_request', 'budget_requested')
    ) as budget_requested,
    bool_or(
      coalesce(
        nullif(to_jsonb(cv) ->> 'event_type', ''),
        ''
      ) in ('quote_approved', 'budget_sent')
    ) as budget_sent
  from public.conversation_events cv
  where (
    coalesce(
      nullif(to_jsonb(cv) ->> 'tenant_id', ''),
      nullif(to_jsonb(cv) ->> 'tenantid', '')
    )
  )::uuid = '11111111-1111-1111-1111-111111111111'::uuid
  group by 1, 2, 3
)
insert into public.conversation_features (
  tenant_id,
  phone_hash,
  conversation_id,
  messages_count,
  conversation_duration_seconds,
  budget_requested,
  budget_sent
)
select
  d.tenant_id,
  d.phone_hash,
  d.conversation_id,
  d.messages_count,
  d.conversation_duration_seconds,
  d.budget_requested,
  d.budget_sent
from demo_agg d
where not exists (
  select 1
  from public.conversation_features cf
  where cf.tenant_id = d.tenant_id
    and coalesce(cf.phone_hash, '') = coalesce(d.phone_hash, '')
    and coalesce(cf.conversation_id, '') = coalesce(d.conversation_id, '')
);

commit;
