# Contrato — Fixtures Canônicos do Tenant Smoke WhatsApp → Receipt — WA-FULL-5B

## 1. Estado atual

* Não existe tenant smoke isolado real para o fluxo WhatsApp → receipt.
* Os valores em `scripts/test-whatsapp-receipt-controlled-smoke-plan.ts` (`tenantId: "tenant-smoke-123456"`, `phoneNumberId: "phone-test-smoke-123456"` etc.) são strings sintéticas usadas exclusivamente pelo planner de teste — nunca foram inseridas em banco.
* O modo `execute-controlled` permanece bloqueado incondicionalmente no código de `scripts/run-whatsapp-receipt-controlled-smoke.ts`.
* O gate `ORIGEM_ASSISTANT_WHATSAPP_RECEIPT_WRITES_ENABLED` não está ativado.
* A função `writeWhatsappReceipt` ainda não existe.
* O cleanup planner (WA-FULL-4D) existe como estrutura mockada — o executor real com DB ainda não foi implementado.
* O blocker `E4_BLOCKED_TEST_TENANT_NOT_FINAL` permanece aberto.
* Nenhum seed SQL foi criado ou aprovado para esta etapa.

Este documento é docs-only. Não autoriza criação de tenant, fixtures, migrations, seeds, nem escrita ou deleção de qualquer dado.

## 2. Objetivo do tenant smoke

* Isolar o futuro write controlado do fluxo WhatsApp → receipt em um tenant exclusivo de smoke.
* Permitir cleanup seguro por chaves específicas sem risco de tocar dados reais.
* Garantir que dados de smoke jamais se misturem com tenants reais ou dados de produção.
* Não substituir testes de integração de produção — é um smoke pré-gate para provar o path antes de habilitar em produção.

## 3. Nome canônico do tenant smoke

| Campo | Valor canônico |
|---|---|
| `name` | `Origem Smoke WhatsApp Receipt` |
| slug lógico | `origem-smoke-whatsapp-receipt-tenant` |
| `email` smoke | `smoke+whatsapp-receipt@origemads.local` |
| `owner_id` | UUID gerado pelo setup script (não fixo) |
| `id` (tenant) | UUID gerado pelo setup script (não fixo) |

Observação: o email é fixture de isolamento — não é usuário real, não recebe mensagens, não tem acesso à plataforma fora do contexto de smoke.

## 4. Política de IDs

* IDs devem ser gerados pelo setup script futuro via `randomUUID()` — não hardcoded em migration.
* O setup script deve imprimir os IDs gerados em output estruturado (JSON ou log) para referência.
* Nenhum UUID shape pode aparecer dentro de `externalOrderId` — o planner rejeita com `whatsapp_controlled_smoke_deterministic_identifier_invalid`.
* Se IDs fixos forem necessários em alguma etapa (ex: fixture de preview), uma etapa futura própria deve justificar explicitamente e ter aprovação separada.
* `randomUUID()` é proibido para `messageKey` e `trackingKey` dentro da formação do `externalOrderId`.

## 5. Prefixos obrigatórios

| Identificador | Prefixo obrigatório |
|---|---|
| `externalOrderId` / `orderId` | `origem_smoke_whatsapp_receipt_` |
| slug de tracking_link | `oa-smoke-whatsapp-receipt-` |
| `phone_number_id` | `phone-test-smoke-` |
| `business_account_id` (se usado) | `business-test-smoke-` |
| `messageId` / `providerEventId` | `message-smoke-` |
| `shortRef` | `OA-[A-Z2-9]{5}` (formato Crockford base32) |
| `tenant name` | contém `smoke` |
| `email` smoke | `smoke+` no prefixo |
| slug de tenant lógico | `origem-smoke-` |

Todo identificador textual criado pelo setup deve conter `smoke`, `test` ou `fixture` para satisfazer o guard `/(?:test|fake|smoke|sandbox|fixture)/i`.

## 6. Ordem canônica de setup futuro

A ordem abaixo é obrigatória por dependências de FK:

1. **Auth user smoke** — `auth.users` via `admin.auth.admin.createUser`
2. **Tenant smoke** — `public.tenants` com `id` gerado, `name`, `email`, `owner_id`
3. **users_profile** — upsert com `user_id`, `email`, `tenant_id`
4. **tenant_members** — upsert com `tenant_id`, `user_id`, `role = "owner"`, `is_default = true`
5. **sales_source** — `public.sales_sources` com `provider = 'whatsapp_assistant'`, `status = 'active'`, `tenant_id`
6. **whatsapp_phone_number_mapping** — `public.whatsapp_phone_number_mappings` com `tenant_id`, `sales_source_id`, `phone_number_id` (prefixo smoke), `status = 'active'`
7. **Ad smoke** — `public.ads` com `tenant_id`, `name`, `platform`
8. **tracking_link smoke** — `public.tracking_links` com `tenant_id`, `ad_id`, `slug` (prefixo `oa-smoke-whatsapp-receipt-`)
9. **tracking_session smoke** — `public.tracking_sessions` com `tenant_id`, `ad_id` (FK para o ad smoke), `tracking_id`, `short_ref` válido (formato `OA-[A-Z2-9]{5}`)

Não criar: `tenant_capabilities`, `attribution_results`, `orders`, `tracking_events`, `decision_jobs`. Esses são criados ou não pelo write path sob controle do smoke.

## 7. Campos mínimos por tabela

### `auth.users`
```
email    text   — smoke+whatsapp-receipt@origemads.local
password text   — gerado pelo setup, não exposto
email_confirm: true
```

### `public.tenants`
```
id         uuid   — gerado pelo setup
name       text   — "Origem Smoke WhatsApp Receipt"
email      text   — smoke+whatsapp-receipt@origemads.local
owner_id   uuid   — id do Auth user criado acima
created_at timestamptz
```

### `public.users_profile`
```
user_id    uuid   — id do Auth user
email      text
full_name  text   — "Smoke WhatsApp Receipt User"
tenant_id  uuid   — id do tenant smoke
```

### `public.tenant_members`
```
tenant_id  uuid
user_id    uuid
role       text   — "owner"
is_default boolean — true
```

### `public.sales_sources`
```
id         uuid   — gerado pelo setup
tenant_id  uuid   — id do tenant smoke
name       text   — "Smoke WhatsApp Receipt Source"
provider   text   — "whatsapp_assistant"  ← obrigatório
status     text   — "active"              ← obrigatório
```

### `public.whatsapp_phone_number_mappings`
```
id                   uuid   — gerado pelo setup
tenant_id            uuid   — id do tenant smoke
sales_source_id      uuid   — id da sales_source acima
phone_number_id      text   — "phone-test-smoke-<random>" (prefixo obrigatório)
business_account_id  text   — "business-test-smoke-<random>" ou null
status               text   — "active"
```

Restrição: `phone_number_id` com `status = 'active'` deve ser globalmente único na tabela (unique index parcial). O setup deve verificar ausência de conflito antes de inserir.

### `public.ads`
```
id              uuid   — gerado pelo setup
tenant_id       uuid   — id do tenant smoke
name            text   — "Smoke WhatsApp Receipt Ad"
platform        text   — "meta"
destination_url text   — url placeholder
```

### `public.tracking_links`
```
id               uuid   — gerado pelo setup
tenant_id        uuid   — id do tenant smoke
name             text   — "Smoke WhatsApp Receipt Link"
slug             text   — "oa-smoke-whatsapp-receipt-<random>"
destination_type text   — "whatsapp"
active           boolean — true
```

Nota: `tracking_links.ad_id` é TEXT (external ad platform ID, nullable) — não é FK para `public.ads`. Não usar no smoke.

### `public.tracking_sessions`
```
id          uuid        — gerado pelo setup
tenant_id   uuid        — id do tenant smoke
ad_id       uuid        — id do ad smoke (FK para public.ads — NÃO é tracking_link_id)
tracking_id text        — text ID canônico da sessão (pode ser igual ao id uuid em string)
short_ref   text        — formato "OA-[A-Z2-9]{5}" (ex: "OA-SMKWB")
expires_at  timestamptz — futuro (ex: now() + interval '7 days')
```

Restrição: `(tenant_id, short_ref)` é único na tabela (unique index parcial). O `short_ref` pode ser `"OA-SMKWB"` ou similar — deve ter exatamente 5 caracteres Crockford após `"OA-"`.

Vínculo com `tracking_links`: não existe FK direto de `tracking_sessions` para `tracking_links`. A relação é indireta — em produção o `/r/[slug]` cria a sessão com o `ad_id` do link. No smoke, `tracking_sessions.ad_id` aponta diretamente para o ad criado no passo 7.

## 8. External order id canônico

Formato determinístico:

```
origem_smoke_whatsapp_receipt_whatsapp:<phoneNumberId>:<businessAccountId>:<messageKey>:<trackingKey>
```

Exemplo com prefixos canônicos:
```
origem_smoke_whatsapp_receipt_whatsapp:phone-test-smoke-receipt:business-test-smoke-receipt:message-smoke-receipt:OA-SMKWB
```

Regras:
* `messageKey` deve ser estático e determinístico — não gerado com `randomUUID()`.
* `trackingKey` deve preferir `shortRef` no primeiro smoke.
* Não pode conter UUID shape (`[0-9a-f]{8}-...-[0-9a-f]{12}`).
* Não pode conter timestamp shape (`\d{4}-\d{2}-\d{2}T\d{2}:\d{2}` ou epoch de 13 dígitos).
* O planner valida isso com `containsUuidShape` e `containsTimestampShape` antes de aceitar.

## 9. Regras de isolamento

* Nenhum dado real pode estar presente no tenant smoke.
* Todo identificador textual deve conter `smoke`, `test` ou `fixture`.
* `phone_number_id` deve satisfazer `/(?:test|fake|smoke|sandbox|fixture)/i` — verificado pelo planner.
* `phone_number_id` ativo deve ser globalmente único em `whatsapp_phone_number_mappings`.
* `short_ref` é único por tenant — não globalmente.
* Cleanup futuro nunca pode deletar apenas por `tenant_id` sem filtro adicional de chave específica.
* Todo DELETE futuro deve exigir prefixo seguro (`origem_smoke_whatsapp_receipt_`) ou fixture id exclusivo.
* O setup deve verificar zero-resíduo antes de executar write (step `confirm-zero-residue-for-order-event-and-job` no `preCheckPlan`).

## 10. Regras de preservação

* `whatsapp_inbound_events` nunca entra no cleanup — é auditoria permanente.
* Logs de recebimento de mensagens do webhook não são parte do cleanup de receipt.
* `decision_jobs` concluídos podem ser preservados como auditoria; se cleanup for necessário, requer decisão futura explícita.
* A constraint `validateCleanupPlan` rejeita qualquer plano que inclua `whatsapp_inbound_events` como target de delete.

## 11. Ordem de teardown futuro (cleanup)

Baseada nas FKs (`attribution_results.order_id → orders.id`):

1. Ler `orders.id` pelo `externalOrderId` (read-only, captura campo)
2. DELETE `attribution_results` WHERE `order_id = <captured>` AND `tenant_id = <smoke_tenant>`
3. DELETE `orders` WHERE `order_id = externalOrderId` AND `tenant_id = <smoke_tenant>`
4. DELETE `tracking_events` WHERE `unique_external_id = externalOrderId` AND `tenant_id = <smoke_tenant>`
5. DELETE `internal.decision_jobs` WHERE `source_event_id = externalOrderId` AND `tenant_id = <smoke_tenant>`
6. DELETE `tracking_sessions` (apenas se criado exclusivamente pelo smoke)
7. DELETE `tracking_links` (apenas se exclusivo do smoke)
8. DELETE `whatsapp_phone_number_mappings` (apenas se exclusivo do smoke)
9. DELETE `sales_sources` (apenas se exclusivo do smoke)
10. DELETE `public.tenant_members`, `users_profile`, `tenants` (apenas se setup foi exclusivo)
11. DELETE Auth user via `admin.auth.admin.deleteUser` (apenas se criado pelo setup)
12. Preservar `whatsapp_inbound_events` (nunca deletar)

Todo step de DELETE futuro deve incluir `tenant_id` filter E chave específica — nunca broad DELETE por tenant.

## 12. Variáveis futuras possíveis (não aprovadas nesta etapa)

| Variável | Propósito |
|---|---|
| `ORIGEM_ASSISTANT_SMOKE_TENANT_ID` | ID do tenant smoke para scripts de smoke receipt |
| `ORIGEM_ASSISTANT_SMOKE_WHATSAPP_PHONE_NUMBER_ID` | phone_number_id do mapping smoke |
| `ORIGEM_ASSISTANT_SMOKE_WHATSAPP_BUSINESS_ACCOUNT_ID` | business_account_id do mapping smoke |
| `ORIGEM_ASSISTANT_SMOKE_TRACKING_SHORT_REF` | shortRef da tracking_session smoke |
| `ORIGEM_ASSISTANT_SMOKE_WHATSAPP_SALES_SOURCE_ID` | ID da sales_source smoke |
| `ORIGEM_ASSISTANT_SMOKE_WHATSAPP_MAPPING_ID` | ID do mapping smoke |

Nenhuma dessas variáveis deve ser criada nesta etapa. Cada uma requer etapa própria com justificativa de necessidade e aprovação explícita.

## 13. Critérios para aprovar etapa futura de setup

* Setup local-only primeiro — antes de qualquer write em preview.
* Teardown em dry-run ou mockado antes de teardown real em DB.
* Todos os inserts com prefixos canônicos desta especificação.
* Cleanup por chaves específicas — nunca broad por tenant.
* `git diff` limitado ao setup script e documentação.
* `npm run lint` e `npx tsc --noEmit` passando.
* Output do setup estruturado e auditável.
* Verificação de zero-resíduo antes do write.

## 14. Critérios para reprovar etapa futura

* Seed SQL direto em preview sem prova local anterior.
* UUID fixo em migration sem justificativa e aprovação explícita.
* DELETE amplo apenas por `tenant_id`.
* Qualquer identificador de fixture sem `smoke`, `test` ou `fixture`.
* `phone_number_id` que não satisfaz `/(?:test|fake|smoke|sandbox|fixture)/i`.
* Write de receipt real antes de setup e teardown aprovados separadamente.
* Ativação de `ORIGEM_ASSISTANT_WHATSAPP_RECEIPT_WRITES_ENABLED` sem todos os gate criteria do contrato `WA-FULL-3A` seção 9 atendidos.
* `writeWhatsappReceipt` chamado sem smoke controlado aprovado.
* `execute-controlled` desbloqueado sem os 7 blockers E4 fechados.

## 15. Relação com blockers E4

| Blocker | Estado | O que fecha |
|---|---|---|
| `E4_BLOCKED_TEST_TENANT_NOT_FINAL` | Aberto | Este contrato define o padrão; etapa de setup real fecha o blocker |
| `E4_BLOCKED_CLEANUP_SCRIPT_NOT_IMPLEMENTED` | Parcialmente aberto | Planner aprovado (WA-FULL-4D); executor real com DB ainda pendente |
| `E4_BLOCKED_DECISION_JOBS_CLEANUP_UNCLEAR` | Aberto | Política documentada aqui (preservar por padrão); executor real pendente |
| `E4_BLOCKED_RECEIPT_WRITE_PATH_NOT_AUTHORIZED` | Aberto | `writeWhatsappReceipt` não existe; requer etapa própria |
| `E4_BLOCKED_RECEIPT_SMOKE_CREATES_REAL_ORDER` | Aberto | Requer setup + cleanup + gate aprovados; este contrato é pré-requisito |

## 16. Decisão WA-FULL-5B

`WA_FULL_5B_SMOKE_FIXTURES_CONTRACT_APPROVED_NO_IMPLEMENTATION`

Justificativa: o contrato define valores canônicos, prefixos de isolamento, ordem de setup, regras de cleanup e critérios de aprovação/reprovação com precisão suficiente para guiar a etapa de implementação do setup real. Nenhum dado foi criado ou alterado. O blocker `E4_BLOCKED_TEST_TENANT_NOT_FINAL` permanece aberto até que o setup real seja aprovado.

## 17. Próxima etapa

`WA-FULL-5C` — Setup script local do tenant smoke (sem write receipt, sem gate on, sem execute-controlled):

* script TypeScript em `scripts/` que cria os fixtures na ordem desta especificação;
* output estruturado com os IDs gerados;
* dry-run mode antes de write real;
* teardown script correspondente;
* lint/typecheck/test pass;
* zero alteração em `app/`, `lib/`, migrations ou env.
