# Discovery — Cross-Tenant Guard WhatsApp → Receipt — Origem Assistant E4C

## 1. Estado

E4C e discovery documental.
E4C nao implementa nada.

Explicito neste passo:

* sem `/api/receipt`;
* sem `/api/sale`;
* sem `/api/webhooks/sale`;
* sem order;
* sem Core v0 runtime;
* sem `conversation_events`;
* sem tracking/radar/billing/paywall/dashboard;
* sem chamada Meta real;
* sem mensagem real.

## 2. Base E4A/E4B

* WhatsApp sozinho nao confirma venda.
* Write futuro exige kill switch server-side off por padrao.
* Write futuro exige `external_order_id` estavel.
* E4B manteve cross-tenant guard como blocker.
* E4C nao libera write.

## 3. Problema cross-tenant

* WhatsApp mapping resolve um tenant server-side.
* Tracking/link/session pertence a um tenant proprio.
* `/api/receipt` opera dentro de um contexto autenticado de tenant.
* Sem comparacao explicita, um fluxo futuro pode tentar registrar venda no tenant errado.
* Mismatch deve bloquear antes de `/api/receipt`.

## 4. Mapa das fontes de tenant

### WhatsApp mapping

* Helper: `lib/origem-assistant/resolveWhatsappTenant.ts`
* Tabela principal: `whatsapp_phone_number_mappings`
* Campos usados: `tenant_id`, `sales_source_id`, `phone_number_id`, `business_account_id`, `status`
* Cross-check adicional: `sales_sources.id = mapping.sales_source_id` e `sales_sources.tenant_id === mapping.tenant_id`
* Saida: `tenantId`, `mappingId`, `salesSourceId`

### Tracking/link/session

* `tracking_links` carrega `tenant_id` e e a origem publica por `slug`.
* `app/r/[slug]/route.ts` le `tracking_links`, extrai `tenant_id` do link e cria `tracking_sessions` com esse mesmo `tenant_id`.
* `tracking_sessions` persiste `tenant_id`, `tracking_id`, `short_ref`, `ad_id`.
* `registerClickEvent` recebe `tenant_id`, `tracking_id` e `tracking_link_id`, entao `click_events` ficam alinhados ao tenant da sessao/link.
* `trackingId` no receipt atual representa `tracking_sessions.tracking_id`; nao ha prova de que seja `tracking_links.id` ou `tracking_sessions.id`.
* `shortRef` representa `tracking_sessions.short_ref`; no receipt atual ele e resolvido primeiro para a sessao e depois para o `tracking_id` canonico.

### `/api/receipt`

* Tenant vem de `requireTenantContext(request)`.
* Depois disso a rota consulta `tracking_sessions` com `.eq("tenant_id", tenantId)`.
* Se o input parecer `short_ref`, busca `tracking_sessions.short_ref`; senao busca `tracking_sessions.tracking_id`.
* A rota nao recebe tenant do payload e nao conhece o tenant do WhatsApp mapping.
* Risco para ponte futura: mesmo com tenant forte por auth, ainda falta compatibilizar esse tenant com o tenant resolvido pelo mapping WhatsApp antes de chamar a rota.

### `/api/sale`

* Tenant vem de `requireTenantContext(request)`.
* A rota valida `ads.tenant_id = tenantId`.
* A rota valida `tracking_sessions.tracking_id = trackingId` e `tracking_sessions.tenant_id = tenantId`.
* Relevancia: mostra o padrao auth-context + sessao do proprio tenant, mas nao resolve a ponte WhatsApp.

### `/api/webhooks/sale`

* No fluxo custom/legacy, a rota valida `tracking_sessions.tenant_id` pelo `tracking_id`.
* Se houver source token, compara `verifiedSource.source.tenant_id !== session.tenant_id` e bloqueia com 403.
* Esse e o exemplo mais forte hoje de cross-tenant guard explicito antes de `tracking_events` e `writeCanonicalOrder`.
* No fluxo provider-supported, o writer usa o tenant resolvido do provider; isso nao prova guard suficiente para WhatsApp.

### `writeCanonicalOrder`

* Recebe `tenantId` e `trackingId` do chamador.
* Insere `orders.tenant_id = tenantId` e `orders.tracking_id = trackingId`.
* Nao faz validacao interna de tracking x tenant.
* Logo, qualquer guard precisa acontecer antes de chamar esse helper.

## 5. Matriz de fontes de tenant

| Fonte | Onde aparece | Autoridade | Pode ser usada no guard futuro? | Observacao |
| ----- | ------------ | ---------- | ------------------------------: | ---------- |
| WhatsApp mapping tenant | `resolveWhatsappTenant`, `whatsapp_phone_number_mappings` | forte, server-side | sim | fonte principal do inbound WhatsApp |
| `salesSourceId` | `resolveWhatsappTenant`, `sales_sources` | forte como canal configurado | sim | auxilia a confirmar o mapping |
| `trackingId` | `tracking_sessions.tracking_id`, `/api/receipt`, `/api/sale`, `/api/webhooks/sale` | precisa lookup | sim | lookup atual aponta para `tracking_sessions` |
| `shortRef` | `tracking_sessions.short_ref`, `/api/receipt` | precisa lookup | sim | primeiro resolve sessao, depois tracking canonico |
| `tracking_links` | `/r/[slug]` | forte para origem do clique | sim, como apoio | nao e lookup atual do receipt |
| `tracking_sessions` | `/r/[slug]`, `/api/receipt`, `/api/sale`, `/api/webhooks/sale` | forte | sim | ancora pratica do tenant para tracking/shortRef |
| `click_events` | `registerClickEvent`, docs de tracking spine | secundaria | nao como fonte principal | participa da cadeia, nao do guard atual |
| `/api/receipt` auth context | `requireTenantContext` | forte para receipt | sim | precisa bater com o mapping WhatsApp |
| `orders.tenant_id` | `writeCanonicalOrder` | derivada do caller | nao sozinha | resultado do writer, nao fonte primaria do guard |
| payload publico | payloads HTTP em geral | bloqueado | nao | `tenant_id` publico e proibido |
| `messages[].from` | payload WhatsApp | bloqueado | nao | nao e tenant |
| `display_phone_number` | metadata WhatsApp | bloqueado como chave unica | nao | nao substitui mapping server-side |

## 6. Regra futura esperada

Hipotese de contrato futuro, sem implementar:

`tenantIdFromWhatsappMapping === tenantIdFromTrackingOrReceipt`

Isto significa:

* ainda nao esta implementado;
* precisa de contrato E4C final;
* precisa de teste de match;
* precisa de teste de mismatch;
* precisa de kill switch;
* precisa da idempotency key de E4B.

## 7. Comportamento esperado em mismatch

* nao chama `/api/receipt`;
* nao cria order;
* nao chama Core v0 runtime;
* nao altera tracking;
* nao altera radar;
* retorna erro sanitizado;
* nao vaza tenant IDs completos;
* evento tecnico so se contrato futuro aprovar explicitamente.

## 8. Blockers encontrados

* `E4_BLOCKED_CROSS_TENANT_CONTRACT_NOT_FINAL`
* `E4_BLOCKED_RECEIPT_CONTEXT_COMPATIBILITY_UNCLEAR`
* `E4_BLOCKED_MISMATCH_TEST_NOT_AVAILABLE`
* `E4_BLOCKED_KILL_SWITCH_NOT_IMPLEMENTED`
* `E4_BLOCKED_IDEMPOTENCY_REPLAY_SMOKE_NOT_TESTED`

Notas dos blockers:

* `trackingId` -> tenant esta relativamente claro hoje via `tracking_sessions`.
* `shortRef` -> tenant tambem esta relativamente claro hoje via `tracking_sessions.short_ref`.
* A lacuna real esta em compatibilizar tenant do mapping WhatsApp com o tenant exigido por `requireTenantContext` em `/api/receipt`.

## 9. O que E4C-Discovery nao autoriza

Nao autoriza:

* `/api/receipt`;
* order;
* Core v0 runtime;
* smoke com order;
* migration;
* helper de guard;
* integracao write;
* producao limitada;
* conversation events;
* mudanca em tracking/radar.

## 10. Decisao E4C-Discovery

`E4C_DISCOVERY_APPROVED_WITH_BLOCKERS`

Justificativa conservadora:

* ha caminho suficiente para desenhar o contrato final;
* o lookup de tenant para `trackingId` e `shortRef` ja aponta com boa clareza para `tracking_sessions`;
* mas ainda faltam regra final de compatibilidade com `/api/receipt` autenticado e prova de mismatch em uma ponte WhatsApp futura.

## 11. Proxima etapa unica

`E4C-Contract — contrato final de cross-tenant guard`

Esse contrato deve mapear, sem implementar:

* lookup futuro de `tenantIdFromTrackingOrReceipt` a partir de `trackingId` ou `shortRef`;
* comparacao obrigatoria com `tenantIdFromWhatsappMapping`;
* erro sanitizado de mismatch antes de `/api/receipt`;
* compatibilidade com `requireTenantContext` ou necessidade de contrato interno equivalente;
* testes minimos de match e mismatch para a fase seguinte.
