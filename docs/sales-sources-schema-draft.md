# Sales Sources Schema Draft (Discovery only, sem aplicar)

## Contexto e limites desta entrega

Esta entrega e somente discovery + draft SQL.

Nao houve aplicacao de migration, alteracao de runtime, webhook, orders, attribution, radar, frontend, scripts, package ou schema real.

Contrato canonico preservado:

```txt
provider externo
-> /api/webhooks/sale
-> tracking_events como event log/raw log
-> orders como venda canonica basica
-> attribution_results
-> radar
```

## Estado da revisao

```txt
DISCOVERY
APROVADO COM RESSALVAS

SQL PARA MIGRATION DIRETA
NAO APLICAR SEM REVISAO FINAL
```

Este documento atualiza o draft inicial para um desenho mais seguro antes de qualquer migration real.

## Mapeamento encontrado

### Tabelas e funcoes relacionadas

- `public.integration_logs`
  - Encontrada em `supabase/migrations/20260304073000_origem_ads_stability_event_driven_hardening.sql`.
  - Papel: logging operacional (`provider`, `level`, `message`, `payload`).
  - Nao serve como cadastro de fonte de venda.

- `public.tenants.webhook_secret`
  - Evolucao em `supabase/migrations/20260304051000_origem_ads_tracking_v2_adaptation.sql` e `20260306124000_stabilize_tenant_events_ad_accounts.sql`.
  - Hoje funciona como segredo global do tenant para fluxos legados/provider tokenizado.
  - Insuficiente para produto de conexao, pois nao suporta multiplas fontes, lifecycle por fonte, status por fonte, rotacao por fonte ou auditoria operacional por fonte.

- `public.tenant_members`
  - Criacao/hardening em migrations de bootstrap/membership.
  - Usada como base para escopo tenant em RLS/policies quando aplicavel.

- `public.users_profile`
  - Usada no fallback de resolucao de tenant do auth server-side.

- `requireTenantContext`
  - `lib/api-auth.ts`: resolve contexto autenticado do tenant no backend.
  - Deve ser usado por futura API autenticada `/api/sales-sources`.

### Arquivos de contrato de webhook/order

- `app/api/webhooks/sale/route.ts`
  - Exige `tracking_id`, `revenue`, `currency` e idempotencia por `external_order_id|unique_external_id|external_id` no fluxo legacy/custom.
  - Resolve tenant por `tracking_sessions` via `tracking_id` no fluxo legacy/custom.
  - Registra eventos em `tracking_events`.
  - Chama `writeCanonicalOrder` para criar `orders`.

- `lib/orders/writeCanonicalOrder.ts`
  - Cria venda canonica basica em `orders`.
  - O contrato atual exige `tracking_id`.

- `docs/webhook-sale-contract.md`
  - Formaliza que `orders` e fonte canonica basica de venda confirmada.
  - Formaliza que `tracking_events` e event log/raw log.
  - Sem `tracking_id`, nao ha contrato aprovado para criar `order/attribution`.

### Tabelas buscadas e nao encontradas

- `public.sales_sources`: nao existe.
- `public.webhook_sources`: nao existe.
- `public.integration_sources`: nao existe.

## Padrao de migrations observado no repo

- `create table if not exists ...`
- `alter table ... add column if not exists ...`
- normalizacao/backfill (`update ... set ... where ... is null`)
- constraints com guardas em `do $$ ... if not exists (...) then alter table ... add constraint ... end if; $$`
- `enable row level security` + `force row level security`
- policy para `authenticated` tenant-scoped quando leitura direta e segura e necessaria
- policy `service_role_all` para operacoes de backend
- `revoke all`/`grant ...` explicitos
- indice por `tenant_id` e indice composto por chaves de consulta
- trigger de `updated_at` com `public.trigger_set_timestamp()` em tabelas operacionais

## Decisao arquitetural atualizada

`public.sales_sources` continua recomendada, mas deve nascer como camada segura de configuracao de fonte de venda, nao como nova fonte de verdade de receita ou atribuicao.

Papeis:

```txt
sales_sources = cadastro seguro da fonte de venda configurada
/api/sales-sources = superficie autenticada e sanitizada para frontend
/api/webhooks/sale = entrada canonica de vendas externas
tracking_events = log/evidencia bruta
orders = venda canonica basica
attribution_results = atribuicao
radar = leitura de decisao
```

## Principais mudancas em relacao ao draft anterior

### 1. Nao expor `secret_hash` por RLS direta

A tabela `sales_sources` contem material sensivel (`secret_hash`, `token_lookup_key`, metadados de secret). Por isso, o frontend nao deve ler a tabela diretamente.

Decisao:

```txt
sales_sources = service_role only
frontend = /api/sales-sources com retorno sanitizado
```

Nao conceder `grant select` para `authenticated` na tabela base.

### 2. Separar `source_type` de `auth_type`

O draft anterior misturava tipo de negocio com mecanismo tecnico.

Modelo revisado:

```txt
source_type = crm | gateway | management_system | custom
auth_type = bearer_token | hmac_header | legacy_query_token
```

### 3. Shopify fica fora do escopo inicial

Shopify ja tem caminho proprio validado por smoke. Migrar Shopify para `sales_sources` agora amplia escopo sem necessidade.

Escopo inicial de `sales_sources`:

```txt
crm
gateway
management_system
custom
```

### 4. Token com lookup seguro

Guardar apenas `secret_hash` nao basta se o runtime futuro nao tiver como localizar a linha de forma segura.

Modelo recomendado de token futuro:

```txt
oa_src_<token_lookup_key>_<secret>
```

Banco guarda:

```txt
token_lookup_key
secret_hash
secret_preview
secret_alg
```

Fluxo futuro:

```txt
1. extrair token_lookup_key do token recebido
2. buscar sales_sources por token_lookup_key
3. calcular hash/HMAC server-side do segredo recebido
4. comparar com timingSafeEqual
5. validar status/source/tenant
```

### 5. Remover unique parcial por tenant/type/provider

O draft anterior impedia multiplas fontes ativas semelhantes no mesmo tenant. Isso bloquearia cenarios reais como dois CRMs, dois gateways ou gateway Pix + gateway cartao.

Decisao revisada:

```txt
nao criar unique parcial tenant_id/source_type/provider como obrigatorio
criar unique(token_lookup_key)
```

### 6. Separar status operacional de saude

Erro operacional nao deve ser status principal da fonte.

Modelo revisado:

```txt
status = active | inactive | revoked
health_status = pending | healthy | error
```

## Respostas obrigatorias atualizadas

### sales_sources e necessaria?

Sim. E necessaria para transformar CRM/gateway/sistema de gestao em conexao de produto com lifecycle proprio, status proprio e segredo por fonte.

### Existe tabela atual que resolva?

Nao completamente.

- `integration_logs` e log, nao cadastro.
- `tenants.webhook_secret` e segredo global por tenant, nao por fonte.
- Nenhuma tabela atual representa fonte de venda configuravel com status, token proprio e health operacional.

### Colunas minimas revisadas

Identidade/produto:

```txt
id
tenant_id
source_type
provider
name
status
health_status
```

Autenticacao:

```txt
auth_type
token_lookup_key
secret_hash
secret_alg
secret_preview
secret_rotated_at
```

Operacao:

```txt
last_event_at
last_success_at
last_error_at
last_error_code
```

Auditoria:

```txt
created_at
updated_at
```

### Constraints minimas revisadas

```txt
tenant_id FK -> public.tenants(id) on delete cascade
source_type check: crm | gateway | management_system | custom
status check: active | inactive | revoked
health_status check: pending | healthy | error
auth_type check: bearer_token | hmac_header | legacy_query_token
secret_hash min length
token_lookup_key min length
unique(token_lookup_key)
```

### Indices revisados

```txt
unique(token_lookup_key)
(tenant_id, status, source_type)
(tenant_id, provider)
(tenant_id, last_event_at desc)
```

### Como guardar secret hash sem secret puro?

Persistir apenas hash/HMAC server-side. O segredo original deve ser exibido apenas uma vez no momento de criacao pela futura API.

Recomendacao para runtime futuro:

```txt
secret_hash = HMAC_SHA256(secret, SALES_SOURCE_SECRET_PEPPER)
comparacao = timingSafeEqual
```

Nao salvar secret puro. Nao retornar secret puro em GET. Nao logar secret.

### Precisa de token_lookup_key?

Sim. Ele permite localizar a fonte sem scan por hash.

Regra:

```txt
token_lookup_key deve ser unico e nao deve permitir autenticar sozinho
```

### Precisa de secret_preview?

Sim, para UX de suporte/rotacao, desde que nao permita reconstrucao do secret.

Exemplo:

```txt
oa_src_abcd...****9f3a
```

### Como evitar query param como padrao?

Novo padrao deve usar header:

```txt
Authorization: Bearer <token>
```

ou:

```txt
x-origem-sales-source-token: <token>
```

`legacy_query_token` fica apenas como tipo de transicao/compatibilidade, nao como padrao novo.

### Como impedir token em log?

Futuro runtime deve sanitizar:

```txt
authorization
x-origem-sales-source-token
x-api-key
token
query string completa quando houver segredo
raw body preview com dados sensiveis
```

`last_error_code` deve ser codigo controlado, nao mensagem livre com payload/PII.

### Como impedir timing leak?

Futuro runtime deve usar comparacao em tempo constante para hashes de mesmo tamanho e resposta externa generica para token invalido/nao encontrado.

### Como impedir tenant mismatch no futuro?

Regra absoluta:

```txt
source token resolve tenant A
tracking_id resolve tenant B
A != B -> rejeitar
```

A rejeicao deve ocorrer antes de criar `tracking_events`, `orders` ou `attribution_results`.

### O que fazer se source tenant A e tracking_id tenant B divergirem?

```txt
rejeitar request
nao criar tracking_event
nao criar order
nao criar attribution
atualizar sales_sources.last_error_code = tenant_mismatch
atualizar sales_sources.health_status = error
registrar log sanitizado sem PII/secret
```

### Campos que NAO devem existir agora

```txt
oauth_access_token
oauth_refresh_token
raw_credentials
crm_specific_credentials
gateway_private_key
endpoint callback dinamico por fonte
billing fields
preview/paywall fields
order_unattributed flags
source_id em orders
status financeiro em orders
metadata/raw_payload em orders
```

### RLS/policies necessarias

Decisao revisada:

```txt
nao conceder select para authenticated na tabela base
service_role all para backend
frontend deve acessar via API sanitizada
```

RLS base:

```txt
enable row level security
force row level security
service_role_all
revoke all from public/anon/authenticated
grant select, insert, update, delete to service_role
```

## Draft SQL revisado (NAO aplicar)

```sql
-- DRAFT ONLY - NAO EXECUTAR DIRETO EM PRODUCAO
begin;

create extension if not exists pgcrypto;

create table if not exists public.sales_sources (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,

  source_type text not null,
  provider text not null default 'custom',
  name text not null,

  status text not null default 'active',
  health_status text not null default 'pending',

  auth_type text not null default 'bearer_token',
  token_lookup_key text not null,
  secret_hash text not null,
  secret_alg text not null default 'hmac_sha256',
  secret_preview text null,
  secret_rotated_at timestamptz null,

  last_event_at timestamptz null,
  last_success_at timestamptz null,
  last_error_at timestamptz null,
  last_error_code text null,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint sales_sources_source_type_check
    check (source_type in ('crm', 'gateway', 'management_system', 'custom')),

  constraint sales_sources_status_check
    check (status in ('active', 'inactive', 'revoked')),

  constraint sales_sources_health_status_check
    check (health_status in ('pending', 'healthy', 'error')),

  constraint sales_sources_auth_type_check
    check (auth_type in ('bearer_token', 'hmac_header', 'legacy_query_token')),

  constraint sales_sources_secret_hash_minlen
    check (char_length(secret_hash) >= 32),

  constraint sales_sources_token_lookup_key_minlen
    check (char_length(token_lookup_key) >= 16)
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

create unique index if not exists idx_sales_sources_token_lookup_key
  on public.sales_sources (token_lookup_key);

create index if not exists idx_sales_sources_tenant_status_type
  on public.sales_sources (tenant_id, status, source_type);

create index if not exists idx_sales_sources_tenant_provider
  on public.sales_sources (tenant_id, provider);

create index if not exists idx_sales_sources_tenant_last_event_at
  on public.sales_sources (tenant_id, last_event_at desc);

-- Reuso do padrao de updated_at do repo.
drop trigger if exists trg_sales_sources_set_updated_at on public.sales_sources;
create trigger trg_sales_sources_set_updated_at
before update on public.sales_sources
for each row execute function public.trigger_set_timestamp();

alter table public.sales_sources enable row level security;
alter table public.sales_sources force row level security;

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

grant select, insert, update, delete on table public.sales_sources to service_role;

commit;
```

## API futura obrigatoria antes de frontend

O frontend nao deve ler `sales_sources` diretamente.

Futura API autenticada:

```txt
GET /api/sales-sources
POST /api/sales-sources
PATCH /api/sales-sources/[id]
```

Regras:

```txt
usar requireTenantContext
retornar apenas campos sanitizados
retornar secret puro somente uma vez no POST de criacao
nunca retornar secret_hash
nunca retornar token_lookup_key completo se considerado sensivel
nao aceitar tenant_id do body como autoridade
validar source_type/provider/name/status server-side
limitar quantidade de fontes por tenant quando houver politica de produto
```

Exemplo de resposta sanitizada futura:

```json
{
  "id": "uuid",
  "source_type": "crm",
  "provider": "custom",
  "name": "CRM principal",
  "status": "active",
  "health_status": "pending",
  "secret_preview": "oa_src_abcd...****9f3a",
  "last_event_at": null,
  "last_success_at": null,
  "last_error_at": null,
  "last_error_code": null
}
```

## Contrato futuro de webhook com source token

A adaptacao futura de `/api/webhooks/sale` so deve ser feita depois de migration + API + smoke de API.

Regras obrigatorias:

```txt
source token deve vir por header como padrao
source precisa estar active
source auth precisa validar com timingSafeEqual
tracking_id continua obrigatorio
tracking_id resolve tracking_session
source.tenant_id precisa ser igual a tracking_session.tenant_id
mismatch bloqueia antes de qualquer write canonico
```

Nao alterar estes contratos:

```txt
Shopify continua funcionando no caminho atual
legacy/custom atual continua funcionando
orders continua canonico
tracking_events continua event log/raw log
sem tracking_id nao cria order/attribution
```

## Smoke futuro obrigatorio

Quando houver implementation real, criar smoke cobrindo:

```txt
criar sales source autenticada
listar source sem secret_hash
POST webhook com source token valido
source desativada/revogada rejeita webhook
token invalido rejeita webhook
token ausente rejeita webhook
payload sem tracking_id rejeita
source tenant A + tracking_id tenant B rejeita sem writes
duplicidade nao duplica order
last_success_at/health_status atualizam em sucesso
last_error_at/last_error_code/health_status atualizam em erro
Shopify nao regressivo
legacy/custom nao regressivo
smoke:webhook-sale continua PASS
tracking spine gate continua PASS
```

## Decisoes de seguranca

- Nao aceitar `tenant_id` do cliente como autoridade.
- Nao criar order sem `tracking_id`.
- Nao usar `tracking_events` como fonte canonica de receita.
- Nao criar fonte paralela de receita/attribution/radar.
- Segredo apenas hash + metadados operacionais minimos.
- Mismatch tenant da fonte vs tenant do `tracking_id` bloqueia processamento canonico.
- Frontend acessa apenas API sanitizada.
- Query param nao e padrao novo.
- `last_error_code` deve ser codigo controlado, nao mensagem livre com PII.

## O que foi adiado para fase de implementacao

- Migration real (`supabase/migrations/...`).
- API `/api/sales-sources`.
- Backfill de `tenants.webhook_secret` para `sales_sources`.
- Alteracao do runtime do webhook para lookup por `sales_sources`.
- Redaction/telemetria de segredos em logs runtime.
- Rotacao de secret.
- UI em `/connect-ads` com status real.

## Proxima acao segura

```txt
avaliar este draft revisado antes de criar migration real
```