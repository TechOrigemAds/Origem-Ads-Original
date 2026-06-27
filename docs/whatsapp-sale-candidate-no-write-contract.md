# WhatsApp Sale Candidate No-Write Contract

## 1. Estado do contrato

W2A e uma fase docs-only. Nao implementa candidate, nao cria tabela, nao cria migration, nao cria runtime, nao cria UI, nao cria review queue e nao liga AUTO_RECEIPT. Classificacao: CONFIRMADO EM DOC. Evidencia: `docs/whatsapp-sale-evidence-contract.md`; `docs/whatsapp-model-b-build-readiness.md`; comando `rg "whatsapp-sale-evidence-contract|whatsapp-model-b-build-readiness" docs`.

Este contrato define somente o menor contrato seguro para uma futura camada SALE_CANDIDATE no-write. Qualquer comportamento runtime descrito como futuro deve ser tratado como PROPOSTA PARA W2B ou BLOQUEADO PARA W3+, nunca como implementacao atual.

## 2. Objetivo do candidate

SALE_CANDIDATE deve representar evidencia estruturada de possivel venda WhatsApp, com escopo de tenant, auditavel, idempotente e incapaz de escrever order, attribution ou Radar diretamente. Classificacao: PROPOSTA PARA W2B. Evidencia base: `docs/whatsapp-model-b-build-readiness.md` identifica ausencia de persistencia e idempotencia propria de candidate; `lib/origem-assistant/buildWhatsappReceiptCandidate.ts` existe apenas como helper de candidate em memoria.

Regras negativas obrigatorias:

* SALE_CANDIDATE nao e venda confirmada. Classificacao: CONFIRMADO NO CODIGO. Evidencia: `lib/origem-assistant/buildWhatsappReceiptCandidate.ts` retorna `saleConfirmed: false`.
* SALE_CANDIDATE nao altera revenue. Classificacao: CONFIRMADO EM DOC. Evidencia: `docs/whatsapp-sale-evidence-contract.md`; `docs/whatsapp-model-b-build-readiness.md`.
* SALE_CANDIDATE nao entra no Radar. Classificacao: CONFIRMADO EM DOC. Evidencia: `docs/whatsapp-sale-evidence-contract.md`; `docs/whatsapp-model-b-build-readiness.md`.
* SALE_CANDIDATE nao autoriza AUTO_RECEIPT. Classificacao: CONFIRMADO EM DOC. Evidencia: `docs/whatsapp-sale-evidence-contract.md`; `docs/whatsapp-model-b-build-readiness.md`.

## 3. Estados minimos propostos

Os estados abaixo sao apenas documentais para uma futura camada. Nao existe enum runtime para estes estados no repositorio. Classificacao: PROPOSTA PARA W2B. Evidencia de ausencia: comando `rg "REVIEW_ONLY|SALE_CANDIDATE|AUTO_RECEIPT|IGNORE" app lib scripts docs` registrado em `docs/whatsapp-model-b-build-readiness.md`; comando `rg "buildWhatsappReceiptCandidate|WhatsappReceiptCandidate|saleConfirmed" lib app scripts docs`.

| Estado                      | Descricao                                                                           | Evidencia minima                                                                                 | Reason codes aceitaveis                                                                            | Pode escrever order | Pode aparecer no Radar | Fase |
| --------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- | ------------------- | ---------------------- | ---- |
| `candidate_created`         | Possivel venda registrada como evidencia no-write.                                  | Tenant resolvido server-side, mapping resolvido, provider message identificado, estado no-write. | Parser/candidate/payload/mapping codes ja existentes ou W2B approved.                              | NAO                 | NAO                    | W2B  |
| `candidate_duplicate`       | Mensagem repetida ou replay detectado pela chave idempotente futura.                | Mesma chave idempotente no mesmo tenant/mapping.                                                 | `candidate_duplicate_provider_message` proposto; inbound unique key como referencia.               | NAO                 | NAO                    | W2B  |
| `candidate_rejected`        | Evidencia insuficiente ou payload invalido sem escalada para review.                | Falha explicita de parser, amount, tracking ou mensagem incompativel.                            | Parser/candidate/payload invalid/missing codes.                                                    | NAO                 | NAO                    | W2B  |
| `candidate_blocked`         | Bloqueio de seguranca, tenant mismatch, PII, origem invalida ou tentativa de write. | Evidencia de mismatch, campo proibido ou tentativa de contaminar pipeline canonico.              | `whatsapp_candidate_tracking_tenant_mismatch`; W2B blocked codes propostos.                        | NAO                 | NAO                    | W2B  |
| `candidate_review_required` | Evidencia ambigua preservada para review futura sem write.                          | Parser/candidate indica que nao ha seguranca para rejeitar nem confirmar.                        | `whatsapp_candidate_receipt_payload_unclear`; `candidate_review_required_ambiguous_text` proposto. | NAO                 | NAO                    | W3+  |

## 4. Campos minimos do candidate

Nenhum campo abaixo existe como schema de candidate persistido hoje. A lista e contrato proposto para W2B. Classificacao: PROPOSTA PARA W2B. Evidencia: `docs/whatsapp-model-b-build-readiness.md` registra ausencia de `sale_candidates` e de persistencia de candidate.

### Campos obrigatorios minimos

| Campo                                 | Regra                                                              | Classificacao                                                                                | Evidencia                                                                                                                                                       |
| ------------------------------------- | ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tenant_id`                           | Deve vir somente de mapping/server-side; nunca de payload publico. | CONFIRMADO NO CODIGO para resolucao atual; PROPOSTA PARA W2B para candidate.                 | `app/api/webhooks/whatsapp/route.ts`; `lib/origem-assistant/resolveWhatsappTenant.ts`; migrations `whatsapp_phone_number_mappings` e `whatsapp_inbound_events`. |
| `mapping_id`                          | Deve apontar para mapping resolvido no backend.                    | CONFIRMADO EM MIGRATION para inbound; PROPOSTA PARA W2B para candidate.                      | `supabase/migrations/20260614020500_create_whatsapp_inbound_events.sql`.                                                                                        |
| `sales_source_id`                     | Deve preservar a sales source validada no mapping.                 | CONFIRMADO EM MIGRATION para mapping/inbound; PROPOSTA PARA W2B para candidate.              | `supabase/migrations/20260602155606_create_whatsapp_phone_number_mappings.sql`; `supabase/migrations/20260614020500_create_whatsapp_inbound_events.sql`.        |
| `phone_number_id`                     | Deve identificar o numero WhatsApp recebido.                       | CONFIRMADO NO CODIGO para webhook/inbound; PROPOSTA PARA W2B para candidate.                 | `app/api/webhooks/whatsapp/route.ts`; `lib/origem-assistant/persistWhatsappInboundEvent.ts`.                                                                    |
| `provider_message_id` ou `message_id` | Deve identificar idempotentemente a mensagem do provedor.          | CONFIRMADO NO CODIGO para inbound; PROPOSTA PARA W2B para candidate.                         | `persistWhatsappInboundEvent` exige `providerMessageId`; migration tem unique `(phone_number_id, provider_message_id)`.                                         |
| `message_type`                        | Deve registrar o tipo da mensagem.                                 | CONFIRMADO NO CODIGO para inbound; PROPOSTA PARA W2B para candidate.                         | `persistWhatsappInboundEvent`; `whatsapp_inbound_events.message_type`.                                                                                          |
| `state`                               | Deve conter um dos estados documentais aprovados para W2B.         | PROPOSTA PARA W2B                                                                            | Este documento.                                                                                                                                                 |
| `reason_code`                         | Deve explicar o estado sem depender de texto livre.                | PROPOSTA PARA W2B                                                                            | Reason codes mapeados neste documento.                                                                                                                          |
| `evidence_level`                      | Deve indicar nivel de evidencia sem autorizar write.               | PROPOSTA PARA W2B                                                                            | Secao Evidence levels.                                                                                                                                          |
| `created_at`                          | Deve registrar criacao auditavel.                                  | CONFIRMADO EM MIGRATION como padrao em tabelas existentes; PROPOSTA PARA W2B para candidate. | Migrations de mapping/inbound/orders usam timestamps.                                                                                                           |

### Campos condicionais

Campos condicionais devem existir somente quando derivados de evidencia permitida e necessaria para auditoria futura: `business_account_id`, `short_ref`, `tracking_id`, `amount`, `currency`, `message_text_excerpt`, `message_text_hash`, `payload_digest`, `from_phone_hash`, `raw_confidence`, `parser_status`, `parser_action`, `parser_reason`.

Classificacao: PARCIALMENTE CONFIRMADO para campos que ja existem em inbound/parser/payload; PROPOSTA PARA W2B para persistencia em candidate. Evidencia: `lib/origem-assistant/parseMerchantReply.ts`; `lib/origem-assistant/buildWhatsappReceiptPayload.ts`; `lib/origem-assistant/persistWhatsappInboundEvent.ts`; migration `20260614020500_create_whatsapp_inbound_events.sql`; comando `rg "provider_message_id|message_id|from_phone_hash|payload_digest|message_text" app lib supabase/migrations docs`.

### Campos proibidos ou perigosos

Sao proibidos ou perigosos para candidate persistido: `tenant_id` vindo do payload publico, telefone completo do cliente, payload bruto integral, conversa integral, access token, app secret, verify token, texto livre sem limite, revenue confirmado, attribution result e Radar decision.

Classificacao: PROPOSTA PARA W2B, com regra de seguranca derivada dos contratos W1A/W1B. Evidencia: `docs/whatsapp-sale-evidence-contract.md`; `docs/whatsapp-model-b-build-readiness.md`.

## 5. Chave idempotente proposta

Nao ha idempotencia propria de candidate no runtime atual. Classificacao: CONFIRMADO EM DOC. Evidencia: `docs/whatsapp-model-b-build-readiness.md`; ausencia de tabela candidate no comando `rg "buildWhatsappReceiptCandidate|WhatsappReceiptCandidate|saleConfirmed" lib app scripts docs`.

| Opcao                                                         | Vantagem                                                                          | Risco                                                                                                               | Protege cross-tenant?              | Depende de campo obrigatorio? | Recomendacao                                          |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ---------------------------------- | ----------------------------- | ----------------------------------------------------- |
| `phone_number_id + provider_message_id`                       | Alinha com inbound existente.                                                     | Nao explicita tenant/mapping; depende de mapping correto e pode ficar fraco para auditoria cross-tenant.            | Parcialmente.                      | Sim.                          | Nao recomendar isoladamente para candidate.           |
| `phone_number_id + business_account_id + provider_message_id` | Adiciona escopo de WABA quando disponivel.                                        | `business_account_id` pode estar ausente ou nao persistido em todos os eventos.                                     | Parcialmente.                      | Parcialmente.                 | Util apenas como componente auxiliar.                 |
| `mapping_id + provider_message_id`                            | Usa mapping resolvido server-side e reduz dependencia de payload publico.         | Precisa tratar troca/desativacao de mapping e conflito de replay historico.                                         | Sim, se mapping for tenant-scoped. | Sim.                          | Boa base minima se `tenant_id` tambem for armazenado. |
| `tenant_id + mapping_id + provider_message_id`                | Escopo explicito de tenant e mapping, auditavel e alinhado ao guard cross-tenant. | Exige resolucao server-side antes do candidate; nao resolve conflito de mesmo id com payload divergente sem digest. | Sim.                               | Sim.                          | Recomendacao conservadora documental para W2B.        |

Recomendacao documental: W2B deve preferir `tenant_id + mapping_id + provider_message_id` como chave primaria de idempotencia no-write, com verificacao adicional de conflito por `payload_digest` quando disponivel. Nao criar indice, constraint ou migration nesta fase.

## 6. Evidence levels

Nenhum evidence level de W2A autoriza AUTO_RECEIPT. Classificacao: PROPOSTA PARA W2B; BLOQUEADO PARA W3+ para qualquer write automatico.

| Evidence level     | Definicao                                                                | Pode escrever order | Pode escrever attribution | Pode entrar no Radar |
| ------------------ | ------------------------------------------------------------------------ | ------------------- | ------------------------- | -------------------- |
| `none`             | Sem evidencia util ou mensagem nao classificavel.                        | NAO                 | NAO                       | NAO                  |
| `weak`             | Possivel sinal textual, sem estrutura suficiente.                        | NAO                 | NAO                       | NAO                  |
| `structured`       | Parser/adapter extraiu partes estruturadas, mas sem aprovacao posterior. | NAO                 | NAO                       | NAO                  |
| `confirmed_manual` | Proposta futura de revisao manual aprovada, ainda sem runtime atual.     | NAO em W2A/W2B      | NAO em W2A/W2B            | NAO                  |
| `blocked`          | Bloqueado por seguranca, tenant, PII, idempotencia ou policy.            | NAO                 | NAO                       | NAO                  |

## 7. Reason codes minimos

Reason codes existentes devem ser reaproveitados quando possivel. Novos codes ficam em secao separada e nao existem no runtime atual.

### Parser

Codes encontrados: `empty_text`, `tenant_id_not_allowed`, `invalid_short_ref`, `missing_amount`, `invalid_amount`, `unknown_action`. Classificacao: CONFIRMADO NO CODIGO. Evidencia: `lib/origem-assistant/parseMerchantReply.ts`.

### Candidate helper

Codes encontrados: `whatsapp_candidate_tenant_not_resolved`, `whatsapp_candidate_payload_unsupported`, `whatsapp_candidate_tracking_missing`, `whatsapp_candidate_invalid_amount`, `whatsapp_candidate_tracking_tenant_mismatch`, `whatsapp_candidate_receipt_payload_unclear`, `whatsapp_candidate_sale_not_confirmed`, `whatsapp_candidate_idempotency_required`, `whatsapp_candidate_write_blocked`, `whatsapp_candidate_server_error`. Classificacao: CONFIRMADO NO CODIGO. Evidencia: `lib/origem-assistant/buildWhatsappReceiptCandidate.ts`.

### Payload adapter

Codes encontrados: `whatsapp_receipt_payload_tracking_missing`, `whatsapp_receipt_payload_invalid_amount`, `whatsapp_receipt_payload_currency_unsupported`, `whatsapp_receipt_payload_message_id_missing`, `whatsapp_receipt_payload_phone_number_id_missing`, `whatsapp_receipt_payload_tenant_id_missing`. Classificacao: CONFIRMADO NO CODIGO. Evidencia: `lib/origem-assistant/buildWhatsappReceiptPayload.ts`.

### Write gate

Codes encontrados: `whatsapp_receipt_writes_enabled`, `whatsapp_receipt_writes_disabled_env_missing`, `whatsapp_receipt_writes_disabled_env_false`, `whatsapp_receipt_writes_disabled_env_unexpected`. Classificacao: CONFIRMADO NO CODIGO. Evidencia: `lib/origem-assistant/whatsappReceiptWriteGate.ts`.

### Tenant mapping

Codes encontrados: `whatsapp_mapping_phone_number_missing`, `whatsapp_mapping_storage_not_available`, `whatsapp_mapping_source_not_found`, `whatsapp_mapping_multiple_sources`, `whatsapp_mapping_business_account_mismatch`, `whatsapp_mapping_source_inactive`, `whatsapp_mapping_source_provider_mismatch`, `whatsapp_mapping_tenant_source_mismatch`, `whatsapp_mapping_server_error`. Classificacao: CONFIRMADO NO CODIGO. Evidencia: `lib/origem-assistant/resolveWhatsappTenant.ts`.

### Inbound persist

Codes de inbound persist devem ser tratados com cautela em W2A.

A W1A documentou reason codes especificos de `lib/origem-assistant/persistWhatsappInboundEvent.ts`, incluindo validacoes de campo obrigatorio, campo proibido, hash/digest, received_at, write disabled e insert failed. A W2A nao altera esse helper e nao deve redefinir seus codes.

Para W2B, qualquer reaproveitamento de reason code de inbound deve ser validado diretamente contra `lib/origem-assistant/persistWhatsappInboundEvent.ts` no diff/hunk da frente, sem copiar lista incompleta.

Classificacao: PARCIALMENTE CONFIRMADO.
Evidencia: `docs/whatsapp-sale-evidence-contract.md`; `lib/origem-assistant/persistWhatsappInboundEvent.ts`; comando `rg "whatsapp_inbound_" lib/origem-assistant docs`.

### Receipt core como referencia de bloqueio

Codes de receipt core servem apenas como referencia para bloquear escalada indevida; candidate W2A nao chama receipt core. Exemplos encontrados: `receipt_core_tracking_not_found`, `receipt_core_session_expired`, `receipt_core_session_lookup_error`, `receipt_core_tracking_event_insert_error`, `receipt_core_order_insert_error`. Classificacao: CONFIRMADO NO CODIGO para receipt core; BLOQUEADO PARA W3+ para candidate. Evidencia: `lib/receipt/writeReceiptCore.ts`.

### Reason codes propostos para W2B

Codes propostos: `candidate_duplicate_provider_message`, `candidate_payload_digest_mismatch`, `candidate_missing_provider_message_id`, `candidate_missing_mapping`, `candidate_tracking_tenant_mismatch`, `candidate_pii_policy_blocked`, `candidate_radar_write_forbidden`, `candidate_order_write_forbidden`, `candidate_attribution_write_forbidden`, `candidate_review_required_ambiguous_text`.

Classificacao: PROPOSTA PARA W2B. Estes codes nao existem no runtime atual.

## 8. Regras anti-contaminacao do Radar

Candidate nao entra em `orders`, nao entra em `attribution_results`, nao entra em `ad_profit_radar`, nao altera `tracking_events` como venda, nao dispara `enqueue_decision_job` e nao aparece como revenue em dashboard.

Classificacao: CONFIRMADO EM DOC para a regra; CONFIRMADO NO CODIGO para o caminho canonico atual de order/attribution/Radar. Evidencia: `docs/whatsapp-sale-evidence-contract.md`; `docs/whatsapp-model-b-build-readiness.md`; `lib/receipt/writeReceiptCore.ts`; `lib/orders/writeCanonicalOrder.ts`; migrations e serving encontrados pelo comando `rg "writeReceiptCore|writeCanonicalOrder|enqueue_decision_job|attribution_results|ad_profit_radar" app lib supabase/migrations docs`.

Qualquer futura leitura de candidate deve ser painel separado, review futura ou auditoria. Candidate nunca deve ser serving canonico de valor. Classificacao: PROPOSTA PARA W2B.

## 9. Regras de tenant e cross-tenant

Tenant deve vir sempre do mapping server-side. Payload publico nunca define tenant. Candidate futuro deve preservar `tenant_id`, `mapping_id` e `sales_source_id` resolvidos. Classificacao: CONFIRMADO NO CODIGO para webhook/mapping/inbound; PROPOSTA PARA W2B para candidate. Evidencia: `app/api/webhooks/whatsapp/route.ts`; `lib/origem-assistant/resolveWhatsappTenant.ts`; migrations `whatsapp_phone_number_mappings` e `whatsapp_inbound_events`; comando `rg "tenant_id|tenantId|x-tenant-id|resolveWhatsappTenant|whatsapp_phone_number_mappings" app lib supabase/migrations docs`.

Qualquer `short_ref` ou `tracking_id` futuro deve ser validado contra o mesmo tenant antes de qualquer escalada. Mismatch deve gerar `candidate_blocked` ou `candidate_rejected`; mismatch nunca pode virar order. Classificacao: PROPOSTA PARA W2B; BLOQUEADO PARA W3+ para qualquer escalada automatica.

## 10. Privacidade e PII

Candidate futuro deve preferir hash, digest e excerpt curto em vez de conversa integral. Nao deve persistir telefone completo, payload bruto ou conversa integral. `message_text_excerpt` deve ter limite explicito em W2B. Se texto integral for necessario em fase futura, exigir justificativa, retencao, masking e consentimento operacional.

Classificacao: PROPOSTA PARA W2B. Evidencia atual: `persistWhatsappInboundEvent` aceita `messageText`, `fromPhoneHash` e `payloadDigest`; migration `whatsapp_inbound_events` tem `message_text`, `from_phone_hash` e `payload_digest`; W1B documenta que `from_phone_hash` e `payload_digest` nao sao populados de fato pelo webhook atual.

Logs e respostas nao podem expor tenant completo, telefone completo, token ou payload bruto. Classificacao: PARCIALMENTE CONFIRMADO. Evidencia: `app/api/webhooks/whatsapp/route.ts` usa mascaramento em logs/resposta; regra completa para candidate ainda e PROPOSTA PARA W2B.

## 11. Bloqueadores antes de W2B

Antes de implementar candidate persistido, W2B precisa decidir:

* chave idempotente final;
* campos minimos obrigatorios e condicionais;
* politica de excerpt/hash de mensagem;
* estados aceitos;
* reason codes finais;
* smoke cross-tenant;
* smoke de isolamento do Radar;
* smoke no-write;
* politica minima de PII;
* se candidate sera tabela propria ou objeto temporario em codigo.

Classificacao: PROPOSTA PARA W2B. Evidencia: `docs/whatsapp-model-b-build-readiness.md` lista lacunas de candidate persistence, review queue, idempotencia candidate, autoria/conversation context e smokes futuros.

## 12. Smokes/gates propostos

Nenhum script novo e criado em W2A. Os smokes abaixo sao apenas proposta documental para W2B/W2C.

| Smoke/gate                               | Objetivo                                                                 | Camada testada                 | Evidencia esperada                                                        | Fase sugerida |
| ---------------------------------------- | ------------------------------------------------------------------------ | ------------------------------ | ------------------------------------------------------------------------- | ------------- |
| candidate duplicate provider message     | Provar idempotencia por provider message.                                | Candidate persistence.         | Segundo evento vira `candidate_duplicate`; zero order/attribution/Radar.  | W2B           |
| candidate missing tracking ref           | Provar que falta de tracking nao escreve venda.                          | Parser/candidate.              | `candidate_rejected` ou `candidate_review_required`; zero write canonico. | W2B           |
| candidate tenant mismatch                | Provar bloqueio cross-tenant.                                            | Tenant guard/candidate.        | `candidate_blocked`; zero order.                                          | W2B           |
| candidate inactive mapping               | Provar bloqueio de mapping inativo.                                      | Mapping resolver.              | Candidate nao criado ou `candidate_blocked`.                              | W2B           |
| candidate inactive sales source          | Provar bloqueio de source inativa.                                       | Sales source/mapping.          | `candidate_blocked`; zero write.                                          | W2B           |
| candidate expired tracking session       | Provar janela temporal sem write.                                        | Candidate/tracking validation. | `candidate_rejected` ou `candidate_blocked`; zero receipt core.           | W2B/W3        |
| candidate invalid amount                 | Provar rejeicao de amount invalido.                                      | Parser/payload/candidate.      | Reason de amount invalido; zero order.                                    | W2B           |
| candidate free text false positive       | Provar que texto livre nao vira venda confirmada.                        | Parser/candidate.              | `weak` ou rejected; zero AUTO_RECEIPT.                                    | W2B           |
| candidate gate disabled no-write         | Provar que gate nao permite write.                                       | Candidate/write isolation.     | Zero chamada a receipt core/write order.                                  | W2B           |
| candidate does not enter Radar           | Provar isolamento de serving.                                            | Radar/serving.                 | `ad_profit_radar` e dashboard sem revenue de candidate.                   | W2B/W2C       |
| candidate does not create order          | Provar no-write em orders.                                               | Orders.                        | Nenhuma linha nova em `orders`.                                           | W2B           |
| candidate does not create attribution    | Provar no-write em attribution.                                          | Attribution.                   | Nenhuma linha nova em `attribution_results`.                              | W2B           |
| candidate rejects tenant_id from payload | Provar regra `tenant_id` nunca vem do cliente.                           | Webhook/parser/candidate.      | Payload com tenant publico e rejeitado/bloqueado.                         | W2B           |
| candidate preserves PII policy           | Provar ausencia de telefone completo, payload bruto e conversa integral. | Storage/logs/responses.        | Apenas hash/digest/excerpt permitido.                                     | W2B/W2C       |

## 13. Menor W2B possivel

W2B pode comecar: SIM, somente se o escopo for no-write, sem order, sem attribution, sem Radar, sem AUTO_RECEIPT, sem UI ampla e com validacao propria de isolamento. Classificacao: PROPOSTA PARA W2B.

Menor escopo seguro: definir e testar uma camada candidate no-write, tenant-scoped e idempotente, preferencialmente isolada de `writeReceiptCore`, `writeCanonicalOrder`, Radar e attribution. Se W2B incluir persistencia, migration so deve entrar apos contrato DDL aprovado, chave idempotente decidida e smokes de no-write/cross-tenant/radar isolation definidos. Caso contrario, W2B deve ficar restrita a contrato de tipos/helper e testes no-write.

Superficies maximas sugeridas para W2B: um modulo novo ou dedicado em `lib/origem-assistant/*`, testes/smokes especificos de candidate e, apenas se explicitamente aprovado, migration propria de candidate. Continuam bloqueados: webhook operacional, receipt core, canonical order, attribution, Radar, dashboard, preview, paywall, billing, auth, parser novo, IA, detector e AUTO_RECEIPT.

Validacoes obrigatorias futuras: `git status --short`, `git diff --stat`, `git diff --check`, teste unitario/integracao de candidate, smoke no-write, smoke cross-tenant, smoke Radar isolation, smoke PII, e prova de que `/api/receipt`, `writeReceiptCore` e `writeCanonicalOrder` nao sao chamados pelo fluxo candidate.

AUTO_RECEIPT permanece BLOQUEADO PARA W3+. Texto livre nunca pode ser venda confirmada. WhatsApp, Meta, IA, OCR, n8n ou qualquer integracao externa nao sao fonte canonica de revenue, attribution, Radar ou tenant.
