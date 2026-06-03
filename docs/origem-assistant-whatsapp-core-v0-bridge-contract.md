# Contrato — WhatsApp -> Core v0 Bridge — Origem Assistant Delivery E3A

## 1. Estado

Este documento e contrato de ponte.
E3A nao implementa nada.

Declaracao explicita:

* nao chama `/api/receipt`;
* nao cria order;
* nao chama Core v0;
* nao persiste `conversation_events`;
* nao altera tracking/radar/billing/paywall/dashboard;
* nao chama Meta;
* nao testa mensagem real.

## 2. Base validada em E2

Base validada no repo:

* inbound WhatsApp GET validado;
* POST com HMAC obrigatorio;
* assinatura validada antes do JSON confiavel;
* `phone_number_id` extraido;
* tenant resolvido server-side por `resolveWhatsappTenant`;
* mapping em `public.whatsapp_phone_number_mappings`;
* resposta sanitizada;
* E2 termina sem writes criticos.

## 3. Problema que E3A resolve

Ponte futura desejada:

`WhatsApp inbound validado -> tenant resolvido server-side -> extracao/normalizacao segura de intencao/payload -> Core v0 / receipt canonico -> orders/attribution/radar somente pela cadeia canonica`

E3A define apenas o contrato dessa ponte, sem executar.

## 4. Cadeia canonica preservada

Qualquer venda futura deve preservar:

`tracking_links -> tracking_sessions/click_events -> orders -> attribution_results -> radar`

Regras:

* Supabase e fonte de verdade;
* Meta/WhatsApp e canal de entrada, nao fonte canonica de revenue, attribution ou radar;
* texto livre do WhatsApp nao e venda confirmada;
* `tenant_id` nunca vem do payload publico;
* `messages[].from` nunca identifica tenant;
* `display_phone_number` nao e chave unica de tenant.

## 5. Pre-condicoes futuras para E3B

E3B so pode ser considerado se:

* E2D estiver commitado;
* HMAC real estiver validado;
* tenant mapping server-side estiver funcionando;
* `phone_number_id` existir no payload;
* `resolveWhatsappTenant` retornar `ok: true`;
* nao houver spoofing de tenant;
* houver contrato claro do Core v0/receipt atual no repo;
* houver teste/smoke isolado para payload futuro;
* `/api/receipt` ou equivalente canonico estiver explicitamente confirmado como caminho correto;
* order continuar bloqueado ate validacao canonica;
* conversation persistence continuar bloqueada ate contrato proprio.

## 6. Entradas permitidas para a ponte futura

A ponte futura so pode usar como contexto confiavel:

* `tenant_id` resolvido server-side;
* `mappingId`;
* `salesSourceId`;
* `phone_number_id` validado;
* `business_account_id`, se presente e validado;
* payload Meta sanitizado;
* identificadores de tracking somente se validados contra tenant.

Nao pode usar como autoridade:

* `tenant_id` publico;
* remetente `messages[].from`;
* nome de contato;
* texto livre;
* print/imagem/OCR;
* display phone como chave unica;
* source token como contrato final.

## 7. Regras para Core v0 / receipt canonico

Mapeamento encontrado no repo:

* parser: `lib/origem-assistant/parseMerchantReply.ts`
* summary: `lib/origem-assistant/buildAssistantSummary.ts`
* payload candidate: `lib/origem-assistant/buildReceiptPayloadCandidate.ts`
* receipt canonico identificado: `app/api/receipt/route.ts`
* order canonica: `lib/orders/writeCanonicalOrder.ts`
* smokes do assistant: `scripts/run-origem-assistant-receipt-payload-simulator.ts`, `scripts/run-origem-assistant-receipt-payload-real-dry-run.ts`, `scripts/run-origem-assistant-receipt-e2e-smoke.ts`, `scripts/run-origem-assistant-attribution-radar-e2e-smoke.ts`

Caminho canonico identificado para Origem Assistant no estado atual:

`parseMerchantReply -> buildAssistantSummary -> buildReceiptPayloadCandidate -> POST /api/receipt -> tracking_events + writeCanonicalOrder -> enqueue_decision_job -> attribution/radar pela cadeia canonica`

Dados minimos exigidos pelo caminho identificado:

* `tracking_id` ou `short_ref` valido que `/api/receipt` consiga normalizar;
* `revenue > 0`;
* `currency`;
* `external_order_id` idempotente, quando houver;
* tenant autenticado/resolvido fora do payload publico.

Ambiguidade registrada:

* `app/api/sale/route.ts` tambem escreve `orders` e ainda escreve `sales`;
* `app/api/webhooks/sale/route.ts` tambem escreve `tracking_events` e `orders`;
* `app/api/webhooks/sale/validate/route.ts` valida payload/token, mas nao e receipt canonico.

Conclusao conservadora:

* para Origem Assistant/Core v0, o repo aponta `/api/receipt` como caminho identificado hoje;
* para o produto como um todo existem outros writers de venda;
* qualquer troca de caminho para WhatsApp -> `/api/sale` ou WhatsApp -> `/api/webhooks/sale` fica bloqueada ate discovery proprio em E3B.

Declaracoes obrigatorias:

* E3A nao define novo endpoint;
* E3A nao cria `/api/recibo`;
* E3A nao cria alternativa a `/api/receipt`;
* E3A nao cria order diretamente no webhook WhatsApp.

## 8. Cross-tenant guard obrigatorio

Se houver `tracking_id`, `short_ref`, link ou sessao de tracking no payload/mensagem futura, o tenant desse tracking deve bater com o tenant resolvido pelo WhatsApp mapping.

Mismatch:

* bloqueia a ponte;
* nao chama `/api/receipt`;
* nao cria order;
* nao chama Core v0;
* retorna erro sanitizado.

## 9. Politica anti-write para E3B inicial

A primeira implementacao E3B, se aprovada futuramente, deve preferir modo sem writes criticos ou smoke controlado.

Bloqueado em E3B inicial, salvo contrato posterior:

* order real;
* attribution real;
* radar update real;
* conversation persistence;
* receipt real em producao;
* IA/OCR como confirmacao de venda.

## 10. Logging e redaction

Logs/respostas nunca podem conter:

* app secret;
* verify token;
* source token completo;
* access token;
* raw body completo;
* numero completo do cliente;
* conteudo integral da conversa;
* tenant_id completo;
* phone_number_id completo;
* payload de venda completo.

Permitido somente:

* provider;
* status;
* error code sanitizado;
* IDs mascarados;
* contadores estruturais;
* tenant resolvido mascarado.

## 11. Erros futuros sugeridos

* `whatsapp_bridge_tenant_not_resolved`
* `whatsapp_bridge_tracking_tenant_mismatch`
* `whatsapp_bridge_receipt_contract_missing`
* `whatsapp_bridge_core_contract_missing`
* `whatsapp_bridge_payload_not_supported`
* `whatsapp_bridge_sale_not_confirmed`
* `whatsapp_bridge_receipt_disabled`
* `whatsapp_bridge_write_blocked`
* `whatsapp_bridge_server_error`

## 12. Criterios de bloqueio

Bloquear prompts futuros que:

* chamem `/api/receipt` direto no webhook sem contrato E3B aprovado;
* criem order direto no inbound WhatsApp;
* aceitem `tenant_id` publico;
* usem `messages[].from` como tenant;
* usem texto livre como venda confirmada;
* usem OCR/IA como prova de pagamento sem contrato;
* criem `/api/recibo`;
* criem fonte paralela de venda;
* criem attribution paralelo;
* criem radar paralelo;
* persistam `conversation_events` antes de contrato proprio;
* ignorem cross-tenant guard;
* tratem WhatsApp/Meta como fonte canonica de revenue;
* pulem smoke/teste isolado.

## 13. Proxima sequencia segura

* E3B-Discovery - mapear contrato atual de Core v0/receipt e payload minimo
* E3B-Smoke - criar teste isolado da ponte sem writes criticos
* E3C - integracao controlada, se aprovada
* E3D - gate final antes de qualquer venda real
