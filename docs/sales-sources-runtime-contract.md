# Contrato Runtime — Sales Sources

## 1. Objetivo

Este documento define o contrato runtime futuro para permitir que fontes de venda configuradas em `public.sales_sources` possam autenticar envios para `/api/webhooks/sale`.

Esta frente prepara CRM, gateway, sistema de gestão e fontes custom como fontes operacionais de venda, sem criar fonte paralela de receita, atribuição, tracking ou radar.

O contrato canônico continua:

```txt
provider externo
-> /api/webhooks/sale
-> tracking_events como event log/raw log
-> orders como venda canônica básica
-> attribution_results
-> radar
