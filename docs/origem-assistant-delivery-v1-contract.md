# Contrato — Origem Assistant Delivery v1

## 1. Estado
Este documento é um contrato **documental** da frente Delivery v1.
Não implementa código, rota, migration, schema, UI ou env.

## 2. Relação com o Core v0
O Core v0 já validou:
- parser puro (`parseMerchantReply`)
- summary de aberturas WhatsApp (`buildAssistantSummary`)
- payload candidate (`buildReceiptPayloadCandidate`)
- caminho canônico de venda via `/api/receipt`
- smokes de receipt, attribution e radar

Delivery v1 **consome** o Core v0. Delivery v1 não duplica nem reescreve lógica do Core.

## 3. Definição de Delivery v1
Delivery v1 é a camada futura de entrada/entrega operacional para mensagens/eventos externos (começando por WhatsApp/Meta), sem virar fonte canônica de revenue.

## 4. Contratos invioláveis
- `/api/receipt` é a entrada canônica de venda nesta frente.
- `orders` é a fonte canônica de revenue.
- `attribution_results` é o contrato único de atribuição.
- Radar deriva da cadeia canônica (`orders` -> `attribution_results` -> `/api/radar`).
- `tenant_id` nunca vem do cliente.
- Inbound não cria `order` diretamente.
- WhatsApp/Meta não é fonte canônica de revenue.
- Texto ambíguo não vira venda.
- Core v0 não deve ser reescrito.
- `/api/recibo` não deve existir.

## 5. Tenant mapping
Mapeamento WhatsApp account/phone -> tenant deve ser resolvido **server-side** por configuração confiável.

Candidatos para discovery futuro (sem decisão agora):
- `account_settings`
- `tenant_capabilities`
- `ad_accounts`
- `sales_sources`
- tabela/config futura somente se comprovadamente necessária

Payload público de webhook nunca carrega autoridade de tenant.

## 6. Política anti-venda-fantasma
Uma venda só pode avançar para payload candidate quando houver:
- match forte (`short_ref` OA-XXXXX explícito ou `itemIndex` de summary controlado)
- valor explícito e `> 0`
- intenção parseada como `sale`
- tenant resolvido server-side
- `tracking_id` resolvido de forma compatível
- ausência de ambiguidade textual

`appointment`, `no_sale` e `ambiguous` não criam order.

## 7. Webhook WhatsApp/Meta futuro
A implementação futura deve começar por:
- verification dry-run
- validação de assinatura/verify token
- logs sanitizados
- zero writes críticos
- sem chamada a `/api/receipt`
- sem criação de `order`
- sem mutation no tracking spine

## 8. conversation_events
`conversation_events` já aparece no ecossistema canônico, mas Delivery v1 não cria/altera schema sem discovery próprio.
Se necessário no futuro, tratar `conversation_events` como evento de conversa/qualificação, não como revenue.

## 9. Sales sources e validate-only
`sales_sources` e `/api/webhooks/sale/validate` são padrões existentes úteis para estudo/reuso.
Não acoplar automaticamente ao fluxo WhatsApp sem prompt próprio.

## 10. Env names futuros
Nomes candidatos (sem criar/configurar agora):
- `WHATSAPP_VERIFY_TOKEN`
- `WHATSAPP_APP_SECRET`
- `WHATSAPP_ACCESS_TOKEN`
- `WHATSAPP_PHONE_NUMBER_ID`
- `WHATSAPP_BUSINESS_ACCOUNT_ID`

Nomes finais dependem de prompt próprio de env contract.

## 11. Próxima sequência segura
- D3 — Discovery técnico de tenant mapping/config
- D4 — Webhook verification dry-run
- D5 — Inbound webhook dry-run sem writes críticos
- D6 — Discovery de schema `conversation_events`, se necessário
- D7 — Config server-side mínima, se comprovada necessária
- D8 — Delivery real -> Core v0 -> `/api/receipt`, somente depois

## 12. Critérios de bloqueio
Bloquear prompt futuro que:
- crie order direto no inbound
- aceite `tenant_id` de payload público
- crie `/api/recibo`
- crie tabela paralela de venda
- crie attribution/radar paralelo
- reescreva Core v0
- trate IA/OCR/texto livre como venda confirmada
- altere tracking spine sem prompt próprio
