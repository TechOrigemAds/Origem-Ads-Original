# Contrato — Fakes Locais para Dry-Run-Local WhatsApp Receipt — Origem Assistant E4D-5

## 1. Estado

E4D-5 é contrato documental.
E4D-5 não implementa `dry-run-local`.

Explicitamente:

- sem `/api/receipt`;
- sem `/api/sale`;
- sem `/api/webhooks/sale`;
- sem order;
- sem `tracking_events`;
- sem Core v0 runtime;
- sem `conversation_events`;
- sem cleanup;
- sem smoke com order;
- sem Supabase;
- sem Meta;
- sem endpoint real;
- sem produção limitada.

## 2. Base validada

- E4D-4 criou o script `plan-only` em `scripts/run-whatsapp-receipt-controlled-smoke.ts`;
- E4D-4G aprovou gate zero writes em `docs/origem-assistant-whatsapp-e4d4-plan-only-script-gate.md`;
- `dry-run-local` segue bloqueado;
- `execute-controlled` segue bloqueado;
- o próximo passo ainda não pode chamar endpoint real;
- `/api/receipt` continua writer real com `tracking_events`, `orders` e `decision_jobs`.

## 3. Objetivo do dry-run-local futuro

`dry-run-local` futuro deve simular, em memória:

- tenant/auth de teste;
- mapping WhatsApp;
- sales source;
- tracking session;
- `external_order_id`;
- replay/idempotência;
- cross-tenant match/mismatch;
- kill switch state;
- resposta planejada;
- zero side effects.

`dry-run-local` não é smoke real e não prova banco real.

## 4. Fakes locais permitidos

### FakeTenantAuth

Campos:

- `tenantId`;
- `userId`;
- `authContextTenantId`;
- `isTestTenant: true`.

Finalidade:

- simular `requireTenantContext` sem chamar auth real.

### FakeWhatsappMapping

Campos:

- `tenantId`;
- `mappingId`;
- `salesSourceId`;
- `phoneNumberId`;
- `businessAccountId | "none"`;
- `provider: "whatsapp_assistant"`;
- `status: "active"`.

Finalidade:

- simular `resolveWhatsappTenant` sem Supabase.

### FakeTrackingSession

Campos:

- `tenantId`;
- `trackingId`;
- `shortRef`;
- `trackingLinkId`;
- `isTestSession: true`.

Finalidade:

- simular `tracking_sessions` sem banco.

### FakeReceiptPlan

Campos:

- `externalOrderId`;
- `amount`;
- `currency: "BRL"`;
- `wouldCallReceipt: false`;
- `wouldCreateOrder: false`;
- `wouldCreateTrackingEvent: false`.

Finalidade:

- simular o plano sem write.

### FakeReplayStore

Campos:

- lista em memória de `externalOrderId`;
- sem persistência;
- sem arquivo;
- sem banco.

Finalidade:

- simular replay/idempotência sem criar order.

## 5. Fakes proibidos

São proibidos:

- fake que chama Supabase;
- fake que chama endpoint;
- fake que usa `fetch`;
- fake que grava arquivo;
- fake que persiste estado;
- fake que usa `.env.local`;
- fake que usa service role;
- fake que cria order;
- fake que cria `tracking_events`;
- fake que chama `writeCanonicalOrder`;
- fake que simula sucesso de `/api/receipt` como se fosse prova real;
- fake que aceita tenant público como autoridade;
- fake que aceita `messages[].from` como autoridade;
- fake que aceita `display_phone_number` como tenant.

## 6. Regras de simulação permitida

`dry-run-local` futuro pode retornar:

- `ok: true` para plano local válido;
- `mode: "dry-run-local"`;
- `blocked: false` apenas dentro da simulação local;
- `writePathAuthorized: false`;
- `receiptCallPlanned: false`;
- `supabasePlanned: false`;
- `cleanupPlanned: false`;
- `wouldCreateOrder: false`;
- `wouldCreateTrackingEvent: false`.

`dry-run-local` não pode retornar qualquer campo que sugira write real autorizado.

## 7. Kill switch fake

O kill switch em `dry-run-local` deve ser parâmetro explícito fake, nunca env real.

Permitido:

- `fakeKillSwitchState: "off" | "on"`.

Regras:

- `off` deve bloquear qualquer plano de write;
- `on` só permite simulação local, não write;
- `on` não pode mudar `writePathAuthorized` para `true`;
- `on` não pode liberar `/api/receipt`.

## 8. Replay/idempotência fake

`dry-run-local` deve simular replay com `FakeReplayStore` em memória.

Cenários obrigatórios:

- primeira chave: planejada como nova;
- segunda tentativa com mesma chave: planejada como duplicate local;
- mesma chave + amount divergente: bloqueia;
- mesma chave + tracking divergente: bloqueia;
- chave sem `messageId`/`providerEventId`: bloqueia;
- chave sem `trackingId`/`shortRef`: bloqueia.

Isso não prova banco real, apenas contrato lógico.

## 9. Cross-tenant fake

Regra simulada:

`fakeMapping.tenantId === fakeTrackingSession.tenantId === fakeAuth.authContextTenantId`

Cenários obrigatórios:

- match completo;
- mismatch mapping x tracking;
- mismatch auth x tracking;
- tentativa de tenant público;
- tentativa de usar `messages[].from`;
- tentativa de usar `display_phone_number`.

Todos os mismatches devem bloquear antes de qualquer plano de `/api/receipt`.

## 10. Saída auditável futura

A saída do `dry-run-local` futuro deve ser JSON sanitizado contendo:

- `mode`;
- `environment`;
- `tenantIdMasked`;
- `phoneNumberIdMasked`;
- `mappingIdMasked`;
- `salesSourceIdMasked`;
- `trackingIdMasked` ou `shortRefMasked`;
- `externalOrderId`;
- `fakeKillSwitchState`;
- `fakeCrossTenantCheck`;
- `fakeReplayCheck`;
- `writePathAuthorized: false`;
- `receiptCallPlanned: false`;
- `supabasePlanned: false`;
- `cleanupPlanned: false`;
- `wouldCreateOrder: false`;
- `wouldCreateTrackingEvent: false`;
- reason codes.

São proibidos na saída:

- bearer token;
- service role;
- raw env;
- secrets;
- raw Supabase URL;
- dados reais de cliente.

## 11. Testes obrigatórios para futura implementação

Testes mínimos para E4D-6:

- `dry-run-local` válido com fakes retorna ok local;
- `dry-run-local` não chama fetch;
- `dry-run-local` não importa Supabase;
- `dry-run-local` não chama endpoint;
- `dry-run-local` mantém write flags false;
- replay duplicado local é detectado;
- amount divergente bloqueia;
- tracking divergente bloqueia;
- cross-tenant match passa localmente;
- mapping x tracking mismatch bloqueia;
- auth x tracking mismatch bloqueia;
- tenant público bloqueia;
- `messages[].from` bloqueia;
- `display_phone_number` bloqueia;
- fake kill switch off bloqueia write;
- fake kill switch on não libera write;
- `execute-controlled` continua bloqueado;
- production continua bloqueado;
- saída mascara IDs;
- saída não contém segredo;
- regressões E4D-4 continuam passando;
- lint/build passam;
- buscas de segurança retornam zero endpoint/Supabase/write.

## 12. Critérios para implementação futura

E4D-6 só pode implementar se:

- alterar no máximo os dois scripts E4D-4;
- não alterar rota/helper/app;
- não importar Supabase;
- não usar `fetch`;
- não chamar `/api/receipt`;
- não criar writes;
- manter `execute-controlled` bloqueado;
- manter produção bloqueada;
- rodar testes e regressões.

## 13. Decisão E4D-5

`E4D5_DRY_RUN_LOCAL_FAKES_CONTRACT_APPROVED_NO_IMPLEMENTATION`

## 14. Próxima etapa única

`E4D-6 — implementar dry-run-local com fakes locais em memória, sem Supabase, sem endpoint e sem writes`

E4D-6 deve:

- alterar apenas os dois scripts E4D-4;
- não alterar app;
- não alterar rota;
- não alterar helper existente;
- não chamar `/api/receipt`;
- não usar Supabase;
- não usar `fetch`;
- não criar order;
- não criar `tracking_events`;
- manter `execute-controlled` bloqueado.
