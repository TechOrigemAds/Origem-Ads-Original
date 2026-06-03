# Contrato - Cross-Tenant Guard WhatsApp -> Receipt - Origem Assistant E4C

## 1. Estado

E4C e contrato documental.
E4C nao implementa nada.

Explicitamente:

* sem `/api/receipt`;
* sem `/api/sale`;
* sem `/api/webhooks/sale`;
* sem order;
* sem Core v0 runtime;
* sem `conversation_events`;
* sem tracking/radar/billing/paywall/dashboard;
* sem chamada Meta real;
* sem mensagem real.

## 2. Base E4B e E4C-Discovery

* write futuro exige kill switch server-side off por padrao;
* write futuro exige `external_order_id` estavel;
* E4C-Discovery identificou `tracking_sessions` como ancora pratica do tenant de `trackingId` e `shortRef`;
* E4C-Discovery identificou `/api/receipt` como dependente de `requireTenantContext`;
* E4C nao libera write.

## 3. Regra final de cross-tenant guard

Qualquer write futuro originado do WhatsApp so pode avancar se:

`tenantIdFromWhatsappMapping === tenantIdFromTrackingSession === tenantIdExpectedByReceiptContext`

A comparacao deve acontecer antes de:

* `/api/receipt`;
* order;
* Core v0 runtime;
* attribution real;
* radar update real.

## 4. Fonte de tenant do WhatsApp mapping

* `resolveWhatsappTenant` resolve tenant server-side;
* fonte: `public.whatsapp_phone_number_mappings`;
* valida `sales_sources`;
* retorna `tenantId`, `mappingId`, `salesSourceId`;
* `tenant_id` publico nunca entra nessa resolucao.

## 5. Fonte de tenant do tracking

* `trackingId` deve ser resolvido via `tracking_sessions.tracking_id`;
* `shortRef` deve ser resolvido via `tracking_sessions.short_ref`;
* o tenant de referencia deve ser `tracking_sessions.tenant_id`;
* `tracking_links.tenant_id` pode ser apoio/origem do link, mas o guard do receipt deve ancorar na sessao usada pelo receipt;
* se `tracking_sessions` nao encontrar match, bloquear.

## 6. Compatibilidade com `/api/receipt`

* `/api/receipt` hoje obtem tenant por `requireTenantContext(request)`;
* futuro bridge WhatsApp nao pode simplesmente injetar `tenant_id` publico;
* futuro bridge WhatsApp nao pode bypassar `requireTenantContext` sem contrato proprio;
* antes de qualquer chamada real a `/api/receipt`, precisa existir contrato/runtime que garanta que o tenant esperado pelo receipt e o mesmo tenant validado pelo mapping e tracking;
* se essa compatibilidade nao estiver provada, `/api/receipt` fica bloqueado para WhatsApp.

## 7. Comportamento em mismatch

Em qualquer mismatch:

* nao chama `/api/receipt`;
* nao cria order;
* nao chama Core v0 runtime;
* nao altera tracking;
* nao altera attribution;
* nao altera radar;
* retorna erro sanitizado;
* nao vaza tenant IDs completos;
* nao tenta corrigir tenant automaticamente;
* nao usa fallback para tenant publico;
* nao usa `messages[].from`;
* nao usa `display_phone_number`.

## 8. Matriz de fontes de tenant

| Fonte | Autoridade | Uso permitido no guard futuro | Status |
| ----- | ---------- | ----------------------------- | ------ |
| WhatsApp mapping tenant | forte, server-side | sim | fonte principal do inbound WhatsApp |
| `salesSourceId` | apoio forte de canal configurado | sim | valida o mapping server-side |
| `tracking_sessions.tenant_id` | fonte principal para tracking guard | sim | ancora pratica do tenant de tracking |
| `tracking_links.tenant_id` | apoio/origem | sim, como apoio | nao substitui a sessao usada pelo receipt |
| `/api/receipt` auth context | forte, mas exige compatibilidade com mapping | sim | depende de `requireTenantContext` |
| `orders.tenant_id` | efeito do writer, nao fonte primaria para pre-guard | nao como fonte principal | deriva do caller |
| payload publico | bloqueado | nao | `tenant_id` publico e proibido |
| `messages[].from` | bloqueado | nao | nao e tenant |
| `display_phone_number` | bloqueado como chave unica | nao | nao substitui mapping server-side |

## 9. Erros futuros sugeridos

* `whatsapp_cross_tenant_tracking_missing`
* `whatsapp_cross_tenant_tracking_not_found`
* `whatsapp_cross_tenant_short_ref_not_found`
* `whatsapp_cross_tenant_mismatch`
* `whatsapp_cross_tenant_receipt_context_required`
* `whatsapp_cross_tenant_receipt_context_mismatch`
* `whatsapp_cross_tenant_write_blocked`
* `whatsapp_cross_tenant_server_error`

## 10. Blockers que continuam

Continuam bloqueando write real:

* `E4_BLOCKED_RECEIPT_CONTEXT_COMPATIBILITY_UNCLEAR`
* `E4_BLOCKED_KILL_SWITCH_NOT_IMPLEMENTED`
* `E4_BLOCKED_REPLAY_SMOKE_NOT_IMPLEMENTED`
* `E4_BLOCKED_MISMATCH_TEST_NOT_AVAILABLE`
* `E4_BLOCKED_RECEIPT_WRITE_ENVIRONMENT_NOT_DEFINED`
* `E4_BLOCKED_ROLLBACK_CLEANUP_NOT_DEFINED`

## 11. O que E4C nao autoriza

E4C nao autoriza:

* chamada a `/api/receipt`;
* order;
* Core v0 runtime;
* smoke com order;
* migration;
* helper de guard;
* integracao write;
* producao limitada;
* conversation events;
* mudanca em tracking/radar.

## 12. Decisao E4C

`E4C_CROSS_TENANT_GUARD_CONTRACT_APPROVED_NO_WRITES`

## 13. Proxima etapa unica

`E4D-0 - discovery de compatibilidade runtime /api/receipt + ambiente/tenant teste/cleanup`

E4D-0 deve mapear, sem executar:

* como compatibilizar tenant server-side do WhatsApp com `requireTenantContext`;
* qual ambiente/tenant de teste seria seguro;
* se smoke futuro criaria order;
* como identificar order criada;
* como limpar/rollback;
* como testar match/mismatch sem producao.
