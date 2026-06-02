# Contrato — WhatsApp Storage Mapping — Origem Assistant Delivery E2C-B1

## 1. Estado

Este documento e um contrato documental para storage futuro de mapping real WhatsApp no Origem Assistant Delivery.

Nao implementa migration, schema, rota, inbound real, order, receipt, Core v0 ou `conversation_events`.

## 2. Decisao de storage

A decisao recomendada para uma frente futura e usar tabela dedicada:

- `public.whatsapp_phone_number_mappings`
- nao usar `sales_sources.metadata`
- nao usar `name`, `provider`, campos de auth/secret ou env global como storage de mapping
- manter `sales_sources` como fonte/canal/token
- usar a tabela dedicada como mapping tecnico WhatsApp phone/account -> tenant/source

## 3. Motivo da decisao

`sales_sources` ja tem contrato proprio de source token, status e auth. Acoplar campos especificos de WhatsApp nessa tabela aumenta o risco de transformar uma fonte generica em deposito de configuracoes tecnicas.

`metadata` JSONB e flexivel demais para este ponto: dificulta tipagem, validacao, redaction e constraints fortes. Uma tabela dedicada permite `unique` parcial por `phone_number_id` ativo, auditoria mais clara, RLS propria e rollback sem tocar `sales_sources`.

## 4. Tabela futura proposta

Tabela futura, sem implementar neste documento:

`public.whatsapp_phone_number_mappings`

Colunas minimas:

- `id uuid primary key default gen_random_uuid()`
- `tenant_id uuid not null`
- `sales_source_id uuid not null`
- `phone_number_id text not null`
- `business_account_id text null`
- `status text not null default 'active'`
- `created_at timestamptz not null default now()`
- `updated_at timestamptz not null default now()`

Status permitido:

- `active`
- `inactive`
- `revoked`

## 5. Relacoes e constraints futuras

A migration futura deve definir:

- FK `tenant_id` -> `public.tenants(id)`
- FK `sales_source_id` -> `public.sales_sources(id)`
- check de `status` em `active`, `inactive`, `revoked`
- `phone_number_id not null`
- `sales_source_id not null`
- `tenant_id not null`
- `unique` parcial para impedir multiplos mappings `active` para o mesmo `phone_number_id`
- indice por `tenant_id`
- indice por `sales_source_id`
- indice por `business_account_id`, se `business_account_id` for usado no lookup/guard

A implementacao futura deve garantir que `sales_source_id` pertence ao mesmo `tenant_id` do mapping, por constraint, trigger ou validacao server-side segura. Se nao houver forma simples via constraint composta, isso deve ser tratado na implementacao e provado por smoke SQL.

## 6. RLS, grants e acesso

Opcao conservadora:

- `enable row level security`
- `force row level security`
- `service_role` com acesso total
- `public` e `anon` sem acesso
- `authenticated` sem acesso por padrao

Se `authenticated select/insert/update` for necessario em uma frente futura de UI/admin, exigir prompt proprio e policies usando `public.is_tenant_member(tenant_id)`.

## 7. Lookup futuro no inbound

Depois da migration propria, o inbound real futuro deve:

1. Validar HMAC Meta.
2. Validar payload minimo.
3. Extrair `phone_number_id`.
4. Extrair `business_account_id`, se presente.
5. Buscar mapping `active` por `phone_number_id`.
6. Rejeitar zero matches.
7. Rejeitar multiplos matches.
8. Validar status da `sales_source`.
9. Resolver `tenant_id` exclusivamente server-side.
10. Nunca aceitar `tenant_id` do payload publico.

## 8. Cross-tenant guard

O tenant do mapping deve bater com o tenant da `sales_source`.

Quando houver `short_ref`, `tracking_id` ou link/session de tracking, o tenant resolvido pelo mapping WhatsApp tambem deve bater com o tenant do tracking. Mismatch rejeita com erro sanitizado e nunca chama `/api/receipt`, nunca cria order e nunca persiste `conversation_events`.

## 9. Redaction e logging

Logs e respostas nao podem conter:

- app secret
- verify token
- source token completo
- access token
- raw body completo
- numero completo do cliente
- conteudo integral da conversa
- `tenant_id` completo
- `phone_number_id` completo em resposta publica

Permitido:

- IDs mascarados
- status
- provider
- error code sanitizado
- contadores estruturais

## 10. Queries de prova para E2C-B2

A migration futura deve ter provas SQL para:

- checar existencia da tabela
- checar colunas
- checar constraints
- checar indices
- checar policies
- checar grants
- provar que dois mappings `active` para o mesmo `phone_number_id` nao passam
- provar que `inactive`/`revoked` nao bloqueiam novo `active`, se essa for a regra escolhida
- provar que `public`/`anon` nao tem acesso
- provar que `service_role` consegue operar
- provar que `sales_source_id` e `tenant_id` permanecem consistentes

## 11. Rollback futuro

Rollback da migration futura deve dropar apenas `public.whatsapp_phone_number_mappings`.

O rollback perde mappings WhatsApp configurados, mas nao toca:

- `sales_sources`
- `tracking_links`
- `orders`
- `attribution_results`
- radar
- billing/paywall/dashboard

## 12. Fora de escopo

Fica explicitamente fora de escopo:

- inbound real
- chamada Meta
- mensagem real
- `/api/receipt`
- order
- `conversation_events`
- Core v0
- UI de administracao
- API CRUD de mapping
- alteracao em `sales_sources`
- alteracao em `verifySalesSourceToken`
- alteracao em `app/api/webhooks/whatsapp/route.ts`

## 13. Criterios para E2C-B2

E2C-B2 so pode avancar se:

- este contrato estiver commitado
- worktree estiver limpo
- houver decisao explicita pela tabela dedicada
- migration for unica e idempotente
- SQL for validado
- queries de prova forem definidas
- rollback estiver descrito
- nenhum runtime for alterado junto com DDL

## 14. Criterios de bloqueio

Bloquear prompt futuro que:

- implemente migration sem contrato commitado
- misture migration com inbound real
- aceite `tenant_id` publico
- use `messages[].from` como tenant identity
- use `display_phone_number` como chave unica
- use `metadata` inexistente
- use `name`, `provider` ou env global como storage
- de acesso a `public`/`anon`
- crie order
- chame `/api/receipt`
- persista `conversation_events`
- toque tracking/radar/billing/paywall/dashboard sem necessidade
