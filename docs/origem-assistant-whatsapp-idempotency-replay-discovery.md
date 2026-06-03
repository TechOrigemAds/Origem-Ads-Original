# Discovery - Idempotencia e Replay WhatsApp - Origem Assistant E4B

## 1. Estado

E4B e discovery documental.
E4B nao implementa nada.

Este passo permanece explicitamente:

* sem `/api/receipt`;
* sem `/api/sale`;
* sem `/api/webhooks/sale`;
* sem order;
* sem Core v0 runtime;
* sem `conversation_events`;
* sem tracking/radar/billing/paywall/dashboard;
* sem chamada Meta real;
* sem mensagem real.

## 2. Base E4A

Base valida herdada de E4A:

* WhatsApp sozinho nao confirma venda;
* texto livre/OCR/IA nao confirmam venda;
* kill switch server-side off por padrao continua obrigatorio antes de qualquer write futuro;
* E4B nao libera write.

## 3. Problema de replay/duplicidade

Meta/WhatsApp pode reenviar o mesmo evento.
Retries internos ou externos tambem podem repetir o mesmo payload.
Se um fluxo futuro chamar `/api/receipt` sem chave estavel de idempotencia antes do write, o repo pode criar order duplicada.
Duplicidade de order continua risco critico porque orders e revenue alimentam atribuicao e radar.

## 4. Mapa de idempotencia atual no repo

### `/api/receipt`

* cria order: sim, depois do `tracking_events.insert(...)`;
* usa `external_order_id`: sim, se o caller enviar;
* usa `unique_external_id`: sim, sempre grava em `tracking_events`;
* usa `source_event_id`: nao encontrado;
* usa `provider_event_id`: nao encontrado;
* dedupe antes do write: parcial; depende de `unique_external_id` estavel no `tracking_events`;
* tolera conflito: sim; `tracking_events` com `23505` retorna `duplicate: true` e sai antes do order;
* risco de duplicidade: alto se `external_order_id` nao vier. Nesse caso a rota gera `receipt:{trackingId}:{uuid}` por chamada, o que nao protege replay.

### `/api/sale`

* cria order: sim, via `writeCanonicalOrder`, antes do insert em `sales`;
* usa `external_order_id`: nao diretamente;
* usa `unique_external_id`: sim, le do payload e grava em `sales`;
* usa `source_event_id`: nao encontrado;
* usa `provider_event_id`: nao encontrado;
* dedupe antes do write: nao comprovado;
* tolera conflito: parcialmente; `sales.insert(...)` retorna `duplicate: true` so quando ha `23505` e `unique_external_id` presente;
* risco de duplicidade: relevante. O order pode ser tentado antes do dedupe do legado `sales`, e a protecao depende de `unique_external_id` consistente.

### `/api/webhooks/sale`

* cria order: sim, depois do `tracking_events.insert(...)`;
* usa `external_order_id`: sim, resolve `external_order_id | unique_external_id | external_id`;
* usa `unique_external_id`: sim, `idempotencyKey` vira `unique_external_id`;
* usa `source_event_id`: nao encontrado;
* usa `provider_event_id`: nao encontrado no writer atual;
* dedupe antes do write: sim, no sentido de exigir uma chave de idempotencia no payload legado/custom antes de aceitar o fluxo;
* tolera conflito: sim; `tracking_events` com `23505` retorna `duplicate: true` e sai antes do order;
* risco de duplicidade: menor que `/api/receipt` e `/api/sale`, mas ainda depende da estabilidade da chave enviada pelo provider/chamador.

### `lib/orders/writeCanonicalOrder.ts`

* cria order: sim;
* usa `external_order_id`: sim, mas grava `external_order_id = trk:{trackingId}`;
* usa `unique_external_id`: sim, indiretamente; `orderKey = uniqueExternalId || trk:{trackingId}`;
* usa `source_event_id`: nao;
* usa `provider_event_id`: nao;
* dedupe antes do write: nao;
* tolera conflito: sim; trata erro `23505` como sucesso;
* risco de duplicidade: o helper e tolerante a conflito, mas isso nao prova idempotencia semantica antes do write. Ele nao consulta estado anterior nem compara payload.

### Scripts/smokes relevantes

* `scripts/run-receipt-minimal-smoke.ts`
  * prova que `external_order_id` duplicado em `/api/receipt` retorna comportamento idempotente;
  * prova que sem `external_order_id` cada chamada gera `idempotency_key` unica;
  * nao prova replay Meta/WhatsApp.
* `scripts/run-origem-assistant-receipt-e2e-smoke.ts`
  * prova retry idempotente quando o payload para `/api/receipt` leva `external_order_id` estavel;
  * nao prova origem WhatsApp real.
* `scripts/run-webhook-sale-smoke.ts`
  * prova rejeicao sem idempotency key, duplicidade idempotente e ausencia de segunda order em varios cenarios;
  * continua sendo prova do writer webhook-sale, nao da futura ponte WhatsApp.
* `scripts/run-webhook-sale-validate-smoke.ts`
  * prova contrato validate-only exigindo `external_order_id | unique_external_id | external_id`;
  * nao cria order e nao resolve replay Meta.

## 5. Matriz comparativa de chaves

| Campo/chave | Encontrado onde | Pode compor idempotencia WhatsApp futura? | Confianca | Observacao |
| ----------- | --------------- | ----------------------------------------: | --------- | ---------- |
| provider `whatsapp` | helper/doc E3C/E3D | sim | inferido | serve mais como namespace do que como chave suficiente |
| `phone_number_id` | rota WhatsApp, mapping, helper | sim | claro | bom componente de escopo; nao evita replay sozinho |
| `business_account_id` | rota WhatsApp, helper | sim | inferido | auxiliar de escopo; opcional hoje |
| `message.id` | payload/testes/rota WhatsApp | candidato | incerto | existe no payload/testes, mas falta prova de estabilidade real para replay Meta |
| `messageId` | helper WhatsApp | candidato | inferido | espelho interno de `message.id`; ainda sem prova runtime real |
| `providerEventId` | helper/contrato E3C | candidato | bloqueado | nao e extraido da rota atual nem provado no payload |
| `trackingId` | receipt/sale/webhook-sale | sim | claro | forte para vinculo de venda; precisa cross-tenant guard |
| `shortRef` | receipt/candidate/docs | sim | claro | aceitavel como referencia estrutural; precisa normalizacao e cross-tenant guard |
| `external_order_id` | receipt/webhook-sale/smokes | sim | claro | ajuda idempotencia so se for estavel e reaproveitado em retry |
| `unique_external_id` | receipt/sale/webhook-sale/orders/smokes | sim | claro | mais proximo da chave real de dedupe hoje; sem semantica unica comum entre writers |
| amount | receipt/candidate/webhook-sale | auxiliar fraco | claro | nunca sozinho |
| texto livre | WhatsApp/docs | nao | bloqueado | bloqueado para idempotencia e para confirmacao de venda |
| `messages[].from` | payload WhatsApp/docs | nao | bloqueado | nao e tenant e nao e chave principal |
| `tenant_id` publico | contratos/docs | nao | bloqueado | proibido como autoridade |

## 6. Hipotese de idempotency key futura

Hipotese tecnica apenas para discovery, sem aprovacao de implementacao:

`whatsapp:{phone_number_id}:{business_account_id?}:{message_id_or_provider_event_id}:{tracking_id_or_short_ref}`

Esta hipotese:

* NAO esta aprovada para implementacao;
* precisa de contrato final de E4B;
* precisa de teste de replay;
* precisa de cross-tenant guard em E4C;
* precisa de kill switch implementado antes de qualquer write;
* precisa de ambiente/tenant de teste antes de smoke real.

## 7. Blockers encontrados

* `E4_BLOCKED_IDEMPOTENCY_CONTRACT_NOT_FINAL`
* `E4_BLOCKED_REPLAY_POLICY_NOT_TESTED`
* `E4_BLOCKED_META_MESSAGE_ID_NOT_PROVEN`
* `E4_BLOCKED_EXTERNAL_ORDER_ID_SEMANTICS_UNCLEAR`
* `E4_BLOCKED_DUPLICATE_ORDER_RISK`
* `E4_BLOCKED_CROSS_TENANT_GUARD_REQUIRED`
* `E4_BLOCKED_KILL_SWITCH_NOT_IMPLEMENTED`

## 8. O que E4B-Discovery nao autoriza

E4B-Discovery nao autoriza:

* `/api/receipt`;
* order;
* Core v0 runtime;
* smoke com order;
* migration;
* helper de submit;
* integracao write;
* producao limitada;
* `conversation_events`.

## 9. Decisao E4B-Discovery

`E4B_DISCOVERY_APPROVED_WITH_BLOCKERS`

Motivo conservador:

* o repo ja mostra chaves e pontos de dedupe relevantes;
* mas ainda existe ambiguidade pratica entre `external_order_id`, `unique_external_id`, `messageId` e `providerEventId`;
* e ainda falta prova de replay Meta/WhatsApp suficiente para fechar contrato sem ressalvas.

## 10. Proxima etapa unica

`E4B-Contract - contrato final de idempotencia/replay`

Esse proximo passo ainda deve permanecer documental e precisa:

* escolher a chave canonica futura para a ponte WhatsApp;
* registrar o que e pre-write idempotency e o que e apenas conflict tolerance;
* bloquear explicitamente ausencia de `message.id`/equivalente estavel;
* manter dependencia explicita de E4C para cross-tenant guard.
