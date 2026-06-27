# WhatsApp Sale Evidence Contract

Estado: Discovery / Mapeamento Estrito.

Este documento define o contrato operacional documental para classificar uma conversa de WhatsApp em `IGNORE`, `SALE_CANDIDATE`, `REVIEW_ONLY` ou `AUTO_RECEIPT`, com base apenas no codigo e na documentacao existentes. Ele nao implementa comportamento novo.

## Objetivo

Reduzir ambiguidade antes de W2/W3, separando comportamento atual comprovado de propostas futuras.

Regra geral: nenhum estado abaixo autoriza fonte paralela de tracking, order, attribution ou radar. Quando houver escrita real de venda, ela deve usar exclusivamente o pipeline canonico existente ate `writeReceiptCore`.

## Caminho canonico encontrado

Classificacao: CONFIRMADA NO CODIGO.

Evidencias:

* `app/api/webhooks/whatsapp/route.ts`: `POST` valida assinatura, rejeita chaves de tenant no payload, resolve tenant por mapping, persiste inbound opcionalmente, avalia candidate/gate e so entao chama `buildWhatsappReceiptPayload` + `writeReceiptCore`.
* `lib/origem-assistant/resolveWhatsappTenant.ts`: resolve `tenantId`, `mappingId` e `salesSourceId` via `whatsapp_phone_number_mappings` + `sales_sources`.
* `lib/origem-assistant/parseMerchantReply.ts`: parser textual de reply do lojista.
* `lib/origem-assistant/buildWhatsappReceiptPayload.ts`: adapta `shortRef` ou `trackingId`, valor, moeda e `messageId` para payload de receipt.
* `lib/receipt/writeReceiptCore.ts`: resolve `tracking_sessions` por `tenant_id` + `short_ref` ou `tracking_id`, escreve `tracking_events`, chama `writeCanonicalOrder`, e enfileira `enqueue_decision_job`.
* `lib/orders/writeCanonicalOrder.ts`: escreve `orders` e trata duplicidade `23505` como sucesso idempotente.

Fluxo confirmado:

```text
Meta webhook
-> app/api/webhooks/whatsapp/route.ts
-> resolveWhatsappTenant
-> parseMerchantReply
-> evaluateWhatsappReceiptWriteGate
-> buildWhatsappReceiptPayload
-> writeReceiptCore
-> tracking_events + orders + enqueue_decision_job
-> attribution/radar apenas por pipeline downstream existente
```

## Estados possiveis

### IGNORE

Classificacao: PARCIALMENTE CONFIRMADA.

Criterio minimo atual:

* payload ou request invalido antes de conversa util: content-type invalido, assinatura ausente/invalida, JSON invalido, estrutura invalida, telefone de mapping ausente, `tenant_id` publico no payload, tenant mapping inexistente/invalido; ou
* mensagem sem texto util para venda automatica; ou
* write gate desligado; ou
* parser nao retorna venda parseada com valor positivo e `shortRef`.

Evidencias:

* `app/api/webhooks/whatsapp/route.ts`: retorna erros seguros para `unsupported_content_type`, `missing_signature`, `invalid_signature`, `invalid_json`, `tenant_key_not_allowed`, `invalid_payload_structure`, `whatsapp_mapping_phone_number_missing`.
* `app/api/webhooks/whatsapp/route.ts`: se nao houver write tentado, resposta inclui `warning: "no_writes_no_receipt_no_core"`.
* `lib/origem-assistant/whatsappReceiptWriteGate.ts`: gate desliga writes quando `ORIGEM_ASSISTANT_WHATSAPP_RECEIPT_WRITES_ENABLED` esta ausente, `false` ou inesperado.
* `lib/origem-assistant/parseMerchantReply.ts`: retorna `ambiguous`/`invalid` para texto vazio, `tenant_id`, short ref invalido, valor ausente/invalido ou acao desconhecida.

Limite: `IGNORE` nao existe como enum/estado nomeado no runtime. Este documento usa o nome como classificacao operacional para caminhos sem receipt/write.

Observacao importante para W2:

Quando houver evidencia suficiente de venda, mas o write gate estiver desligado, o comportamento runtime atual e "sem write". Esse caso nao deve ser tratado como descarte definitivo na W2. Ele deve ser avaliado como candidato natural a `SALE_CANDIDATE` ou `REVIEW_ONLY`, desde que exista evidencia persistivel, idempotencia propria e nenhum risco de contaminacao do tracking spine.

### SALE_CANDIDATE

Classificacao: PARCIALMENTE CONFIRMADA.

Criterio minimo atual:

* tenant resolvido server-side;
* mapping, sales source e phone number presentes;
* `trackingId` ou `shortRef` presente quando o candidate helper recebe esses campos;
* `amount` numerico, finito e maior que zero;
* moeda ausente ou `BRL`;
* sem `publicTenantId`, `messageFrom` ou `displayPhoneNumber` como autoridade de tenant;
* candidate sempre com `saleConfirmed: false`.

Evidencias:

* `lib/origem-assistant/buildWhatsappReceiptCandidate.ts`: tipo `WhatsappReceiptCandidate`, required ids, tracking obrigatorio, amount > 0, moeda `BRL`, rejeicao de campos publicos sensiveis e `saleConfirmed: false`.
* `scripts/test-whatsapp-receipt-candidate.ts`: cobre candidate valido, idempotencia deterministica de candidate e garantia de `saleConfirmed === false`.
* `app/api/webhooks/whatsapp/route.ts`: chama `buildWhatsappReceiptCandidate`, mas hoje passa apenas tenant/mapping/source/phone/message text/message id; nao passa `shortRef` nem `amount` extraidos pelo parser para esse helper.

Limite: a rota WhatsApp atual pode retornar `receiptCandidate: false` mesmo quando o parser depois reconhece venda suficiente para tentar `AUTO_RECEIPT`. Portanto `SALE_CANDIDATE` ainda nao e uma maquina de estado runtime unificada.

### REVIEW_ONLY

Classificacao: NAO CONFIRMADA.

Criterio minimo atual:

* Nao ha criterio runtime confirmado para estado `REVIEW_ONLY`.

Evidencias:

* Busca por `REVIEW_ONLY` nao encontrou enum, constante, rota, tabela ou fila de review.
* `docs/origem-assistant-whatsapp-sale-confirmation-contract.md` descreve candidate sem write e cuidado com texto livre, mas nao implementa review queue.

Uso permitido neste documento: apenas proposta para W2. Nao documentar `REVIEW_ONLY` como comportamento atual.

### AUTO_RECEIPT

Classificacao: CONFIRMADA NO CODIGO, condicionada ao gate.

Criterio minimo atual:

* webhook POST valido, assinado e com JSON de WhatsApp valido;
* payload sem `tenant_id`, `tenantId` ou `x-tenant-id` em qualquer nivel;
* `phone_number_id` resolvido para mapping ativo e unico;
* `sales_sources` correspondente ativo, provider `whatsapp_assistant`, e mesmo `tenant_id` do mapping;
* `ORIGEM_ASSISTANT_WHATSAPP_RECEIPT_WRITES_ENABLED === "true"`;
* primeira mensagem de texto parseada como `status: "parsed"`, `action: "sale"`, `amount > 0` e `shortRef`;
* `messageId` presente;
* `buildWhatsappReceiptPayload` retorna payload valido;
* `writeReceiptCore` encontra `tracking_sessions` por `tenant_id` resolvido + `short_ref` ou `tracking_id`, sessao nao expirada, e escreve pelo pipeline canonico.

Evidencias:

* `app/api/webhooks/whatsapp/route.ts`: condicional do parser/gate/payload/core.
* `lib/origem-assistant/parseMerchantReply.ts`: reconhecimento de venda, valor e `shortRef`.
* `lib/origem-assistant/buildWhatsappReceiptPayload.ts`: exige tenant, phone number, message id, tracking ref e amount > 0; gera `external_order_id`.
* `lib/receipt/writeReceiptCore.ts`: lookup por `tenant_id`, `short_ref`/`tracking_id`, validacao de `expires_at`, insert em `tracking_events`, `writeCanonicalOrder`, `enqueue_decision_job`.

Regra explicita: `AUTO_RECEIPT` utiliza exclusivamente o pipeline canonico existente. Ele nao escreve direto em Radar, nao cria attribution direta e nao cria fonte paralela de revenue.

Regra explicita: nenhum `candidate` entra diretamente no Radar. Candidate nao e order, nao e attribution, e nao e dado de serving.

Regra explicita anti-texto-livre: texto livre de conversa, sem `shortRef` ou `trackingId`, sem valor positivo e sem tracking ref validado por `tenant_id`, nunca autoriza `AUTO_RECEIPT`.

## Evidencias obrigatorias por estado

Classificacao: PARCIALMENTE CONFIRMADA.

Para qualquer classificacao futura, registrar no minimo:

* status do parser (`parsed`, `ambiguous`, `invalid`) e `reason`, quando existir;
* `receiptCandidate` e eventual `receiptCandidateCode`;
* `receiptWriteGateCode`;
* `receiptWriteAttempted`, `receiptWriteOk`, `receiptWriteDuplicate`, `receiptWriteCode`, quando houver tentativa;
* tenant resolvido apenas de mapping server-side, nunca de payload publico;
* tracking ref aceito apenas apos lookup por `tenant_id` no `writeReceiptCore`.

Evidencias:

* `app/api/webhooks/whatsapp/route.ts`: resposta inclui `receiptCandidate`, `receiptCandidateCode`, `receiptWriteGateCode`, `saleConfirmed`, detalhes de write quando tentado, e warning sem write.
* `lib/receipt/writeReceiptCore.ts`: retorna `trackingId`, `orderKey`, `idempotencyKey`, `duplicate` ou code seguro de erro.

Limite: nao existe hoje objeto unificado de decision/evidence com esses quatro estados.

## reason_codes existentes encontrados

Classificacao: CONFIRMADA NO CODIGO.

Parser (`lib/origem-assistant/parseMerchantReply.ts`):

* `empty_text`
* `tenant_id_not_allowed`
* `invalid_short_ref`
* `missing_amount`
* `invalid_amount`
* `unknown_action`

Candidate (`lib/origem-assistant/buildWhatsappReceiptCandidate.ts`):

* `whatsapp_candidate_tenant_not_resolved`
* `whatsapp_candidate_payload_unsupported`
* `whatsapp_candidate_tracking_missing`
* `whatsapp_candidate_invalid_amount`
* `whatsapp_candidate_tracking_tenant_mismatch`
* `whatsapp_candidate_receipt_payload_unclear`
* `whatsapp_candidate_sale_not_confirmed`
* `whatsapp_candidate_idempotency_required`
* `whatsapp_candidate_write_blocked`
* `whatsapp_candidate_server_error`

Payload (`lib/origem-assistant/buildWhatsappReceiptPayload.ts`):

* `whatsapp_receipt_payload_tracking_missing`
* `whatsapp_receipt_payload_invalid_amount`
* `whatsapp_receipt_payload_currency_unsupported`
* `whatsapp_receipt_payload_message_id_missing`
* `whatsapp_receipt_payload_phone_number_id_missing`
* `whatsapp_receipt_payload_tenant_id_missing`

Write gate (`lib/origem-assistant/whatsappReceiptWriteGate.ts`):

* `whatsapp_receipt_writes_enabled`
* `whatsapp_receipt_writes_disabled_env_missing`
* `whatsapp_receipt_writes_disabled_env_false`
* `whatsapp_receipt_writes_disabled_env_unexpected`

Tenant mapping (`lib/origem-assistant/resolveWhatsappTenant.ts`):

* `whatsapp_mapping_phone_number_missing`
* `whatsapp_mapping_storage_not_available`
* `whatsapp_mapping_source_not_found`
* `whatsapp_mapping_multiple_sources`
* `whatsapp_mapping_business_account_mismatch`
* `whatsapp_mapping_source_inactive`
* `whatsapp_mapping_source_provider_mismatch`
* `whatsapp_mapping_tenant_source_mismatch`
* `whatsapp_mapping_server_error`

Receipt core (`lib/receipt/writeReceiptCore.ts`):

* `receipt_core_tracking_not_found`
* `receipt_core_session_expired`
* `receipt_core_session_lookup_error`
* `receipt_core_tracking_event_insert_error`
* `receipt_core_order_insert_error`

Webhook response/errors (`app/api/webhooks/whatsapp/route.ts`):

* `whatsapp_inbound_not_implemented`
* `whatsapp_app_secret_not_configured`
* `unsupported_content_type`
* `payload_too_large`
* `missing_signature`
* `invalid_signature`
* `invalid_json`
* `tenant_key_not_allowed`
* `invalid_payload_structure`
* `whatsapp_mapping_server_not_configured`
* `no_writes_no_receipt_no_core`
* `receipt_core_unexpected_error`

Inbound persist (`lib/origem-assistant/persistWhatsappInboundEvent.ts`):

* `whatsapp_inbound_forbidden_payload_field`
* `whatsapp_inbound_phone_number_id_missing`
* `whatsapp_inbound_provider_message_id_missing`
* `whatsapp_inbound_message_type_missing`
* `whatsapp_inbound_tenant_id_missing`
* `whatsapp_inbound_sales_source_id_missing`
* `whatsapp_inbound_mapping_id_missing`
* `whatsapp_inbound_business_account_id_invalid`
* `whatsapp_inbound_from_phone_hash_invalid`
* `whatsapp_inbound_payload_digest_invalid`
* `whatsapp_inbound_received_at_invalid`
* `whatsapp_inbound_write_disabled`
* `whatsapp_inbound_insert_failed`

## Idempotencia existente

Classificacao: CONFIRMADA NO CODIGO.

Regras atuais:

* `buildWhatsappReceiptPayload` gera `external_order_id = whatsapp:{phoneNumberId}:{businessAccountIdOrNone}:{messageId}` em production.
* `writeReceiptCore` usa `externalOrderId` como `unique_external_id`; duplicidade `23505` em `tracking_events` retorna sucesso com `duplicate: true`.
* `writeCanonicalOrder` trata duplicidade `23505` em `orders` como sucesso.
* `persistWhatsappInboundEvent` trata duplicidade `23505` como `status: "duplicate"`.

Evidencias:

* `lib/origem-assistant/buildWhatsappReceiptPayload.ts`
* `lib/receipt/writeReceiptCore.ts`
* `lib/orders/writeCanonicalOrder.ts`
* `lib/origem-assistant/persistWhatsappInboundEvent.ts`

Limite: a idempotencia de `AUTO_RECEIPT` atual nao inclui `trackingRef` no `external_order_id` de production; isso significa que o mesmo `messageId` para o mesmo numero/business account e a chave de replay, nao uma chave por tracking ref.

## Tenant resolution existente

Classificacao: CONFIRMADA NO CODIGO.

Regras atuais:

* `tenant_id` publico no payload WhatsApp e rejeitado antes da resolucao.
* Tenant e resolvido por `phone_number_id` em `whatsapp_phone_number_mappings`, filtrado por `status = "active"`.
* Se existir `business_account_id` no mapping, ele deve bater com o payload Meta.
* `sales_sources` deve existir, estar ativo, ter provider `whatsapp_assistant` e mesmo tenant do mapping.
* O lookup de tracking no receipt core filtra por `tenant_id` resolvido antes de aceitar `short_ref` ou `tracking_id`.

Evidencias:

* `app/api/webhooks/whatsapp/route.ts`: `hasTenantKey`, `getPhoneNumberId`, `resolveWhatsappTenant`.
* `lib/origem-assistant/resolveWhatsappTenant.ts`.
* `lib/receipt/writeReceiptCore.ts`.

## Janela temporal existente

Classificacao: CONFIRMADA NO CODIGO.

Regra atual:

* `writeReceiptCore` rejeita sessao quando `tracking_sessions.expires_at` existe e e menor ou igual a `Date.now()`, retornando `receipt_core_session_expired`.

Evidencia:

* `lib/receipt/writeReceiptCore.ts`.

Limite:

* Nao foi encontrado outro contrato runtime de janela temporal para texto WhatsApp, mensagem Meta ou candidate.

## Riscos conhecidos

Classificacao: PARCIALMENTE CONFIRMADA.

* `SALE_CANDIDATE` nao e hoje um estado unificado da rota; `buildWhatsappReceiptCandidate` existe, mas a rota nao alimenta esse helper com `shortRef`/`amount` extraidos pelo parser.
* `REVIEW_ONLY` nao existe em runtime.
* `AUTO_RECEIPT` depende de env flag; gate on sozinho nao basta, mas quando o parser aceita a venda o core pode escrever.
* Candidate documentado em contratos anteriores permanece sem `saleConfirmed`; venda real acontece apenas via parser + payload adapter + `writeReceiptCore`.
* Nao ha evidencia de queue/tabela propria de review ou sale candidate persistido.

## Limitacoes atuais

Classificacao: CONFIRMADA NO CODIGO.

* Nao ha enum runtime para `IGNORE`, `SALE_CANDIDATE`, `REVIEW_ONLY`, `AUTO_RECEIPT`.
* Nao ha `sale_candidates`.
* Nao ha review queue.
* Nao ha detector/IA/score.
* Candidate nao escreve order, attribution ou radar.
* Webhook nao aceita tenant publico.

## Bloqueadores explicitos antes de W2

Classificacao: PARCIALMENTE CONFIRMADA.

Antes de implementar qualquer `sale_candidate` persistido, W2 deve mapear e decidir:

* se a rota WhatsApp deve alimentar `buildWhatsappReceiptCandidate` com `shortRef`, `amount`, `currency` e `messageId` vindos do parser;
* qual chave idempotente sera usada para candidate, separada de `orders` e `tracking_events`;
* se `provider_message_id` e suficiente como replay key para candidate;
* se `message_text` atual e evidencia suficiente ou se precisa preservar mais contexto;
* se existe ou nao autoria/conversation identity suficiente para conversa livre;
* quais casos com gate desligado viram `SALE_CANDIDATE`, `REVIEW_ONLY` ou `IGNORE`;
* quais casos nunca podem virar `AUTO_RECEIPT`;
* quais smokes devem bloquear falso positivo antes de qualquer write automatico.

Sem responder esses itens, W2 nao deve criar migration, tabela, fila ou UI.

## Propostas para W2

Classificacao: NAO CONFIRMADA.

Estas propostas nao fazem parte da implementacao atual:

* Criar decision object unico com estado explicito: `IGNORE`, `SALE_CANDIDATE`, `REVIEW_ONLY`, `AUTO_RECEIPT`.
* Fazer a rota preencher `SALE_CANDIDATE` com a mesma evidencia usada pelo parser (`shortRef`, `amount`, `currency`, `messageId`) sem escrever.
* Definir `REVIEW_ONLY` para casos ambiguos com evidencia suficiente para revisao humana, sem write automatico.
* Definir reason codes especificos de estado, sem substituir os reason codes existentes.
* Persistir sale candidate ou review queue somente em fase propria, com schema, RLS, rollback e smoke aprovados.
* Definir contrato de janela temporal para mensagem WhatsApp/candidate, se necessario.
* Preservar mais contexto de conversa somente se W1B provar necessidade e escopo minimo.
* Nunca tratar texto livre, IA, OCR ou mensagem ambigua como venda confirmada sem tracking ref, valor, tenant resolvido e pipeline canonico.

## Resultado do Discovery

Estado documental: APROVADO COM RESSALVAS.

Ressalvas:

* Dois estados desejados (`SALE_CANDIDATE` e `REVIEW_ONLY`) ainda nao correspondem a estados runtime unificados.
* `AUTO_RECEIPT` existe como caminho condicional de runtime, mas nao como enum nomeado.
* Este documento nao prova comportamento em ambiente real; ele apenas mapeia contrato estatico do repo.
