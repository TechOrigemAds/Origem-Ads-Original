# Contrato - Idempotencia e Replay WhatsApp - Origem Assistant E4B

## 1. Estado

E4B e contrato documental.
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

## 2. Base E4A e E4B-Discovery

Base herdada e mantida:

* WhatsApp sozinho nao confirma venda;
* texto livre/OCR/IA nao confirmam venda;
* kill switch server-side off por padrao continua obrigatorio antes de write futuro;
* E4B-Discovery encontrou risco critico em `/api/receipt` sem `external_order_id` estavel;
* E4B nao libera write.

## 3. Regra final de idempotencia para WhatsApp futuro

Qualquer write futuro originado do WhatsApp so pode avancar se existir uma chave deterministica, estavel e repetivel para o mesmo evento logico.

Essa chave deve ser definida antes de chamar `/api/receipt`.

A ausencia de chave estavel bloqueia:

* `/api/receipt`;
* order;
* Core v0 runtime;
* attribution real;
* radar update real.

## 4. Chave contratada para futuro `external_order_id`

Contrato futuro, sem implementacao neste prompt:

`external_order_id = whatsapp:{phone_number_id}:{business_account_id_or_none}:{message_id_or_provider_event_id}:{tracking_id_or_short_ref}`

Regras obrigatorias:

* `phone_number_id` e obrigatorio;
* `business_account_id` deve ser usado quando disponivel; se ausente, usar marcador estavel `none`;
* `message_id_or_provider_event_id` e obrigatorio para write futuro;
* `tracking_id_or_short_ref` e obrigatorio para write futuro;
* todos os componentes devem ser sanitizados e sem whitespace nas bordas;
* a chave deve ser exatamente igual em replay do mesmo evento;
* a chave nao pode incluir UUID novo por chamada;
* a chave nao pode incluir timestamp de processamento;
* a chave nao pode depender de texto livre;
* a chave nao pode depender de `messages[].from` como autoridade;
* a chave nao pode depender de `tenant_id` publico.

Esta chave e contrato para etapa futura, nao implementacao neste prompt.

## 5. Relacao com `/api/receipt`

* `/api/receipt` so pode ser chamado futuramente pela ponte WhatsApp se receber `external_order_id` estavel;
* sem `external_order_id` estavel, `/api/receipt` fica bloqueado;
* gerar `receipt:{trackingId}:{uuid}` por chamada e incompatível com replay Meta/WhatsApp;
* `tracking_events.unique_external_id` so ajuda quando a chave de entrada e estavel.

## 6. Relacao com `writeCanonicalOrder`

* `writeCanonicalOrder` pode tolerar conflito `23505`;
* tolerancia a conflito nao substitui idempotencia antes do write;
* o fluxo WhatsApp deve tentar impedir duplicidade antes do write, nao apenas tolerar conflito depois;
* `uniqueExternalId` ou `external_order_id` estavel deve chegar ao writer;
* `trk:{trackingId}` sozinho e insuficiente para multiplas vendas possiveis no mesmo tracking.

## 7. Matriz de componentes da chave

| Componente | Obrigatorio para write WhatsApp? | Status | Observacao |
| ---------- | -------------------------------: | ------ | ---------- |
| provider `whatsapp` | sim | obrigatorio como namespace | evita colisao com outras origens |
| `phone_number_id` | sim | obrigatorio | componente estrutural minimo |
| `business_account_id` | nao em todos os casos | obrigatorio quando disponivel, senao `none` | ajuda escopo e replay consistente |
| `message.id` | sim, quando for a chave disponivel | depende de prova futura | ainda nao esta provado em replay Meta real |
| `messageId` | sim, quando espelhar `message.id` | depende de prova futura | alias interno, nao prova independente |
| `providerEventId` | sim, quando for a chave disponivel | depende de prova futura | ainda nao esta provado na rota/payload atual |
| `trackingId` | sim, quando disponivel | obrigatorio por um dos dois | exige cross-tenant guard E4C |
| `shortRef` | sim, quando `trackingId` nao vier | obrigatorio por um dos dois | exige cross-tenant guard E4C |
| `external_order_id` | sim | resultado final da chave | deve ser estavel e deterministicamente derivado |
| `unique_external_id` | nao como input publico | uso interno/canonico conforme writer | writer pode reusar como chave canônica |
| amount | nao | auxiliar | nunca e chave principal |
| texto livre | nao | bloqueado | nao e prova nem componente de replay |
| `messages[].from` | nao | bloqueado | nao e autoridade de tenant nem chave principal |
| `tenant_id` publico | nao | bloqueado | proibido |
| timestamp | nao | bloqueado | muda por processamento e quebra replay |
| UUID novo por chamada | nao | bloqueado | invalida idempotencia |

## 8. Replay policy

* replay do mesmo evento com a mesma chave deve ser idempotente;
* retry tecnico com a mesma chave nao pode criar nova order;
* mesma chave com amount divergente deve bloquear e retornar erro sanitizado em etapa futura;
* mesma chave com tracking divergente deve bloquear;
* mesma chave com tenant divergente deve bloquear via E4C;
* ausencia de `message_id_or_provider_event_id` bloqueia write;
* ausencia de `tracking_id_or_short_ref` bloqueia write.

## 9. Erros futuros sugeridos

* `whatsapp_idempotency_key_missing`
* `whatsapp_idempotency_message_id_missing`
* `whatsapp_idempotency_tracking_missing`
* `whatsapp_idempotency_amount_mismatch`
* `whatsapp_idempotency_tracking_mismatch`
* `whatsapp_idempotency_replay_blocked`
* `whatsapp_idempotency_external_order_id_required`
* `whatsapp_idempotency_write_blocked`
* `whatsapp_idempotency_server_error`

## 10. Blockers que continuam

Continuam bloqueando write real:

* `E4_BLOCKED_META_MESSAGE_ID_NOT_PROVEN`
* `E4_BLOCKED_PROVIDER_EVENT_ID_NOT_PROVEN`
* `E4_BLOCKED_CROSS_TENANT_GUARD_REQUIRED`
* `E4_BLOCKED_KILL_SWITCH_NOT_IMPLEMENTED`
* `E4_BLOCKED_REPLAY_SMOKE_NOT_IMPLEMENTED`
* `E4_BLOCKED_RECEIPT_WRITE_ENVIRONMENT_NOT_DEFINED`
* `E4_BLOCKED_ROLLBACK_CLEANUP_NOT_DEFINED`

## 11. O que E4B nao autoriza

E4B nao autoriza:

* chamada a `/api/receipt`;
* order;
* Core v0 runtime;
* smoke com order;
* migration;
* helper de submit;
* integracao write;
* producao limitada;
* `conversation_events`;
* mudanca em tracking/radar.

## 12. Decisao E4B

`E4B_IDEMPOTENCY_REPLAY_CONTRACT_APPROVED_NO_WRITES`

## 13. Proxima etapa unica

`E4C-Discovery - mapear cross-tenant guard WhatsApp mapping x tracking/receipt`

E4C-Discovery deve mapear, sem implementar:

* onde buscar tenant do `trackingId`;
* onde buscar tenant do `shortRef`;
* como comparar com tenant do WhatsApp mapping;
* como impedir `/api/receipt` em mismatch;
* quais testes serao necessarios depois.
