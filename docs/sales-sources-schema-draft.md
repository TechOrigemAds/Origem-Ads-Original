# Sales Sources Schema Draft (Discovery only, sem aplicar)

## Contexto e limites desta entrega
- Esta entrega e **somente discovery + draft SQL**.
- Nao houve alteracao de runtime, webhook, orders, attribution, radar, frontend, scripts, package, nem schema real aplicado.
- O contrato canonico atual foi preservado: provider externo -> `/api/webhooks/sale` -> `tracking_events` (event log/raw log) -> `orders` (venda canonica basica) -> `attribution_results` -> `radar`.

## Mapeamento encontrado

### Tabelas e funcoes relacionadas
- `public.integration_logs`
  - Encontrada em `supabase/migrations/20260304073000_origem_ads_stability_event_driven_hardening.sql`.
  - Papel: logging operacional (provider/level/message/payload), RLS restrita a `service_role`.
- `public.tenants.webhook_secret`
  - Evolucao em `supabase/migrations/20260304051000_origem_ads_tracking_v2_adaptation.sql` e `20260306124000_stabilize_tenant_events_ad_accounts.sql`.
  - Hoje secret fica na tabela `tenants` e e usado no webhook atual.
- `public.tenant_members`
  - Criacao/hardening em `supabase/migrations/202603050002_*`, `20260305080000_*`, `20260306124000_*`.
  - RLS com `tenant_members_select_self` + `tenant_members_service_role_all`.
- `public.users_profile`
  - Criacao em `supabase/migrations/202603050005_create_users_profile_on_signup.sql`.
  - Usada no fallback de resolucao de tenant do auth server-side.
- `requireTenantContext`
  - `lib/api-auth.ts`: resolve tenant por `users_profile`, depois `tenants.owner_id`, depois `tenant_members`, depois `user_tenants`.

### Arquivos de contrato de webhook/ordem
- `app/api/webhooks/sale/route.ts`
  - Exige `tracking_id`, `revenue`, `currency`, e idempotencia por `external_order_id|unique_external_id|external_id`.
  - Resolve tenant por `tracking_sessions` via `tracking_id` no fluxo legacy/custom.
  - Registra `integration_logs`.
- `lib/orders/writeCanonicalOrder.ts`
  - Cria ordem canonica em `orders` com `tracking_id` obrigatorio no payload de insercao.
- `docs/webhook-sale-contract.md`
  - Formaliza que `orders` e canonico, `tracking_events` e log, e sem `tracking_id` nao cria `order/attribution`.

### Tabelas buscadas e nao encontradas
- `public.sales_sources`: **nao existe**.
- `public.webhook_sources`: **nao existe**.
- `public.integration_sources`: **nao existe**.

## Padrao de migrations observado (repo)
- `create table if not exists ...`
- `alter table ... add column if not exists ...`
- normalizacao/backfill (`update ... set ... where ... is null`)
- constraints com guardas em `do $$ ... if not exists (...) then alter table ... add constraint ... end if; $$`
- `enable row level security` + `force row level security`
- policy para `authenticated` tenant-scoped com `public.is_tenant_member(tenant_id)` (quando leitura por tenant e necessaria)
- policy `service_role_all` para operacoes de backend
- `revoke all`/`grant ...` explicitos
- indice por `tenant_id` e indice composto por chaves de consulta
- trigger de `updated_at` com `public.trigger_set_timestamp()` em tabelas operacionais

## Respostas obrigatorias

### sales_sources e necessaria?
- **Sim, recomendada** para desacoplar credenciais/config de fontes de venda do registro global em `tenants.webhook_secret`, habilitando multiplas fontes por tenant e status por fonte.

### Existe tabela atual que resolva?
- **Nao completamente**.
- `tenants` guarda apenas um `webhook_secret` por tenant e nao oferece modelo de multiplas fontes, lifecycle por fonte, erros por fonte, nem rotacao/versionamento operacional.
- `integration_logs` e apenas log, nao cadastro de fonte.

### Colunas minimas propostas
- Identidade/escopo: `id`, `tenant_id`, `type`, `provider`, `status`, `name`.
- Secret seguro: `secret_hash`, `secret_prefix`, `secret_preview`, `secret_alg`, `secret_rotated_at`.
- Operacao: `last_event_at`, `last_success_at`, `last_error_at`, `last_error_code`.
- Auditoria: `created_at`, `updated_at`.

### Constraints minimas
- `tenant_id` FK -> `public.tenants(id) on delete cascade`.
- `status` check (`active|inactive|revoked|error`).
- `type` check (`legacy_webhook_token|shopify_hmac|custom_webhook`).
- unicidade parcial para fonte ativa por tenant/tipo/provider (evita duplicidade operacional acidental).

### Indice para tenant/type/status
- `idx_sales_sources_tenant_status_type` em `(tenant_id, status, type)`.

### Como guardar secret hash sem secret puro?
- Persistir apenas derivado forte (ex.: `encode(digest(secret || salt, 'sha256'),'hex')` ou HMAC server-side), nunca valor original.
- Manter algoritmo (`secret_alg`) e metadados nao sensiveis (`prefix`/`preview`) para operacao.

### Precisa de secret_prefix?
- **Sim**, util para busca/identificacao operacional segura (sem expor secret inteiro).

### Precisa de secret_preview?
- **Opcional, mas recomendado** para UX de suporte/rotacao (ex.: `sk_live_****9f3a`).

### Como evitar query param como padrao?
- Padronizar futura validacao por header de assinatura (HMAC/header dedicado).
- Em fase de transicao, marcar fontes de query token como `legacy_webhook_token` e planejar desativacao gradual.

### Como impedir token em log?
- Sanitizacao obrigatoria antes de persistir `integration_logs` (mascarar `token`, `authorization`, `x-api-key`, etc.).
- Nunca logar query string completa quando houver segredos.

### Como impedir timing leak?
- Comparacao em tempo constante entre hash recebido e hash persistido (ex.: `timingSafeEqual` no runtime).
- Mesmo caminho de erro para token invalido/nao encontrado (sem diferenciar externamente).

### Como impedir tenant mismatch no futuro?
- Resolver tenant canonico por `tracking_id` (ja obrigatorio no contrato) e tratar `source.tenant_id` apenas como sinal de validacao adicional.
- Bloquear processamento quando `source.tenant_id != tracking_session.tenant_id`.

### O que fazer se source tenant A e tracking_id tenant B divergirem?
- **Bloquear** venda canonica (`orders`/`attribution`) e registrar incidente de seguranca.
- Marcar evento/erro operacional (`last_error_code='tenant_mismatch'`) e responder erro controlado.

### Campos que NAO devem existir agora
- Access/refresh token OAuth.
- Endpoint callback dinamico por fonte.
- Credenciais de CRM/gateway.
- Campos de billing/paywall/preview.
- `tenant_id` vindo do cliente como autoridade.
- Qualquer coluna que permita order sem `tracking_id`.

### RLS policies necessarias
- `enable` + `force` RLS.
- `select` para `authenticated` com `public.is_tenant_member(tenant_id)`.
- `all` para `service_role`.
- grants restritos (sem acesso anon/public).

### Riscos que ficam para implementacao
- Estrategia de migracao de `tenants.webhook_secret` para `sales_sources` sem downtime.
- Politica de rotacao e invalidacao de segredos legacy.
- Hardening de logging/redaction no runtime atual.
- Rollout gradual para nao quebrar clientes que usam token em query.

## Draft SQL proposto (NAO aplicar)

```sql
-- DRAFT ONLY - NAO EXECUTAR DIRETO EM PRODUCAO
begin;

create extension if not exists pgcrypto;

create table if not exists public.sales_sources (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  type text not null,
  provider text not null default 'custom',
  status text not null default 'active',
  name text null,

  -- Nunca guardar secret puro.
  secret_hash text not null,
  secret_alg text not null default 'sha256',
  secret_prefix text null,
  secret_preview text null,
  secret_rotated_at timestamptz null,

  last_event_at timestamptz null,
  last_success_at timestamptz null,
  last_error_at timestamptz null,
  last_error_code text null,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint sales_sources_status_check
    check (status in ('active', 'inactive', 'revoked', 'error')),
  constraint sales_sources_type_check
    check (type in ('legacy_webhook_token', 'shopify_hmac', 'custom_webhook')),
  constraint sales_sources_secret_hash_minlen
    check (char_length(secret_hash) >= 32)
);

do $$
begin
  if to_regclass('public.tenants') is not null
     and not exists (
       select 1
       from pg_constraint
       where conname = 'sales_sources_tenant_fk'
         and conrelid = 'public.sales_sources'::regclass
     ) then
    alter table public.sales_sources
      add constraint sales_sources_tenant_fk
      foreign key (tenant_id)
      references public.tenants(id)
      on delete cascade;
  end if;
end
$$;

create index if not exists idx_sales_sources_tenant_status_type
  on public.sales_sources (tenant_id, status, type);

create index if not exists idx_sales_sources_tenant_provider
  on public.sales_sources (tenant_id, provider);

create index if not exists idx_sales_sources_last_event_at
  on public.sales_sources (last_event_at desc);

create unique index if not exists idx_sales_sources_active_unique
  on public.sales_sources (tenant_id, type, provider)
  where status = 'active';

-- Reuso do padrao de updated_at do repo.
drop trigger if exists trg_sales_sources_set_updated_at on public.sales_sources;
create trigger trg_sales_sources_set_updated_at
before update on public.sales_sources
for each row execute function public.trigger_set_timestamp();

alter table public.sales_sources enable row level security;
alter table public.sales_sources force row level security;

drop policy if exists sales_sources_select_tenant_members on public.sales_sources;
create policy sales_sources_select_tenant_members
on public.sales_sources
for select
to authenticated
using (public.is_tenant_member(tenant_id));

drop policy if exists sales_sources_service_role_all on public.sales_sources;
create policy sales_sources_service_role_all
on public.sales_sources
for all
to service_role
using (true)
with check (true);

revoke all on table public.sales_sources from public;
revoke all on table public.sales_sources from anon;
revoke all on table public.sales_sources from authenticated;
grant select on table public.sales_sources to authenticated;
grant select, insert, update, delete on table public.sales_sources to service_role;

commit;
```

## Decisoes de seguranca (draft)
- Nao aceitar `tenant_id` do cliente como autoridade.
- Nao criar order sem `tracking_id`.
- Nao usar `tracking_events` como fonte canonica de receita.
- Nao criar fonte paralela de receita/attribution/radar.
- Segredo apenas hash + metadados operacionais minimos.
- Mismatch tenant da fonte vs tenant do `tracking_id` deve bloquear processamento canonico.

## O que foi adiado para fase de implementacao
- Migration real (`supabase/migrations/...`).
- Backfill de `tenants.webhook_secret` para `sales_sources`.
- Alteracao do runtime do webhook para lookup por `sales_sources`.
- Redaction/telemetria de segredos em logs runtime.
