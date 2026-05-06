Definir como negócios locais podem alimentar o Origem Ads usando CRM, sistema de gestão, gateway, WhatsApp, CSV ou n8n, sempre entrando pelo /api/webhooks/sale e terminando em orders.

# Plano — Fontes locais de venda via CRM, sistema de gestão e gateway

## 1. Objetivo

## 2. Decisão central
CRM/gateway/sistema de gestão é a frente prática para venda local.

## 3. Cadeia canônica
provider externo
→ /api/webhooks/sale
→ tracking_events
→ orders
→ attribution_results
→ radar

## 4. Público prioritário
clínicas, estética, odontologia, oficinas, serviços locais, cursos, lojas por WhatsApp, pequenos e-commerces.

## 5. Fontes aceitas
CRM, agenda, gateway, link de pagamento, CSV, n8n, ERP online.

## 6. Payload mínimo
tracking_id
revenue
currency
external_order_id

## 7. Evidências de atribuição
tracking_id, ref_code, coupon_code, telefone, email, CPF/CNPJ hash, lead_id, conversation_id.

## 8. O que não fazer
não criar pipeline paralelo
não escrever direto no radar
não aceitar tenant_id do cliente
não prometer atribuição sem evidência
não começar por fiscal/PDV pesado
