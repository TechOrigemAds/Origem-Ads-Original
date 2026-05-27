# Contrato — WhatsApp Env/Auth — Origem Assistant Delivery v1

## 1. Estado
Este é um contrato documental.
Não implementa webhook, env real, rota, schema, UI ou chamada externa.

## 2. Relação com Delivery v1
Este documento complementa:
- `docs/origem-assistant-delivery-v1-contract.md`
- D3 Discovery de tenant mapping/config

## 3. Diferença entre WhatsApp atual e WhatsApp Cloud API
- WhatsApp atual: redirect `wa.me` com ref via `/r/[slug]`.
- Delivery futura: inbound WhatsApp/Meta autenticado.
- Inbound não equivale a venda.
- Inbound não cria order.

## 4. Env names candidatos
Nomes candidatos (sem criar/configurar agora):
- `WHATSAPP_VERIFY_TOKEN`
- `WHATSAPP_APP_SECRET`
- `WHATSAPP_ACCESS_TOKEN`
- `WHATSAPP_PHONE_NUMBER_ID`
- `WHATSAPP_BUSINESS_ACCOUNT_ID`

Regras:
- nomes finais dependem de prompt próprio de env contract/runtime;
- secrets nunca devem ser logados;
- valores reais nunca devem aparecer em docs, logs, smoke output ou chat.

## 5. Classificação dos envs
- `WHATSAPP_VERIFY_TOKEN`: secret para verification challenge.
- `WHATSAPP_APP_SECRET`: secret para assinatura/HMAC Meta.
- `WHATSAPP_ACCESS_TOKEN`: secret para chamadas outbound futuras; não necessário no inbound dry-run inicial sem envio.
- `WHATSAPP_PHONE_NUMBER_ID`: identificador técnico; não é autoridade de tenant isoladamente.
- `WHATSAPP_BUSINESS_ACCOUNT_ID`: identificador técnico; não é autoridade de tenant isoladamente.

## 6. Auth inbound obrigatória
Qualquer webhook público futuro deve validar:
- verification challenge/token no `GET`;
- assinatura Meta no `POST`, quando aplicável;
- uso de raw body para cálculo de assinatura;
- método HTTP esperado;
- content-type esperado;
- payload size razoável;
- rejeição segura de payload inválido;
- logs sanitizados.

Payload público nunca tem autoridade para tenant.

## 7. Tenant spoofing
- `tenant_id` vindo de payload público é proibido.
- `phone_number_id`, `business_account_id` ou sender phone não bastam isoladamente para criar order.
- mapping para tenant deve ser server-side por configuração confiável.
- candidato técnico atual: `sales_sources` ou config futura mínima, conforme D3.
- `tenant_capabilities` pode gatear recurso, mas não guardar mapping técnico.

## 8. Replay/idempotência
Futuro inbound deve considerar:
- idempotency key por `provider + external_message_id` (ou equivalente canônico);
- rejeição/ignore seguro de duplicatas;
- zero writes críticos no dry-run inicial;
- nenhum retry pode criar order duplicada.

## 9. Redaction/logging
Logs nunca podem conter:
- access token;
- app secret;
- verify token;
- raw body completo com dados pessoais;
- número completo quando não necessário;
- conteúdo integral de conversa sem contrato de privacidade.

Logs permitidos:
- ids mascarados;
- provider;
- status de validação;
- erro sanitizado;
- tenant resolvido mascarado, quando aplicável.

## 10. Relação com sales_sources
- `sales_sources` é o melhor candidato técnico identificado no D3.
- ainda não deve ser acoplado automaticamente ao WhatsApp inbound.
- qualquer uso de `sales_sources` para WhatsApp exige prompt próprio.
- `sales_sources` pode representar canal/fonte configurada, não revenue truth.
- source token ou mapping interno nunca substitui `/api/receipt`.

## 11. Política anti-order no inbound
- webhook inbound não escreve `orders`;
- webhook inbound não chama `/api/receipt` no primeiro dry-run;
- webhook inbound não escreve `attribution_results`;
- webhook inbound não altera radar;
- qualquer venda futura deve passar por Core v0 -> payload candidate -> `/api/receipt`.

## 12. Próximos passos seguros
- D4B — Webhook verification dry-run contract/implementation, sem writes críticos
- D4C — Discovery/contrato de config mínima `sales_sources` vs config nova
- D5 — Inbound POST dry-run sem writes críticos
- D6 — Discovery de `conversation_events`, se necessário
- D7 — Config server-side mínima
- D8 — Delivery real -> Core v0 -> `/api/receipt`

## 13. Critérios de bloqueio
Bloquear prompts futuros se:
- aceitarem `tenant_id` do payload;
- criarem order no inbound;
- chamarem `/api/receipt` no primeiro dry-run;
- logarem secret ou raw body sensível;
- usarem `phone_number_id` como autoridade única de tenant;
- misturarem `ad_accounts`/Meta Ads OAuth com WhatsApp Messaging sem contrato próprio;
- criarem schema antes de discovery;
- criarem `/api/recibo`;
- tratarem IA/OCR/texto livre como venda confirmada.
