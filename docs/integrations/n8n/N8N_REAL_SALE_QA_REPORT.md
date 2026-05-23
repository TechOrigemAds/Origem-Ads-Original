# N8N_REAL_SALE_QA_REPORT — Venda real controlada via n8n

Data: 2026-05-23  
Ambiente: n8n Cloud trial + Origem Ads produção  
Estado final: APROVADO COM RESSALVAS

## 1. Objetivo

Validar uma venda real controlada enviada pelo n8n ao webhook custom do Origem Ads, somente após validate-only passar, comprovando writes canônicos mínimos e idempotência.

Esta frente não libera template público de venda real para clientes.

## 2. Escopo executado

Fluxo testado:

```txt
n8n -> Origem Ads validate-only -> Origem Ads venda real controlada
```

Endpoints envolvidos:

```txt
POST https://origemads.com.br/api/webhooks/sale/validate?provider=custom
POST https://origemads.com.br/api/webhooks/sale?provider=custom
```

## 3. Pré-condições

Tracking session real confirmada em produção:

```txt
tracking_id: fce75fec-5e35-4c2b-aea5-b7fa6418f528
tenant_id: 319e0cb8-e036-4d2f-9f73-711a187c5446
ad_id: f2632080-3f6a-4c1c-b0b7-10b2dc8213d9
journey_id: 30689798-603c-483d-adbb-508ad10208d2
short_ref: OA-6C23A
created_at: 2026-05-22 02:50:19.504352
expires_at: 2026-05-29 02:50:19.504352+00
```

Baseline antes da venda real:

```txt
orders para n8n-real-sale-qa-001: 0 linhas
tracking_events para tracking_id: 0 linhas
attribution_results para tracking_id: 0 linhas
```

## 4. Payload usado

```json
{
  "tracking_id": "fce75fec-5e35-4c2b-aea5-b7fa6418f528",
  "external_order_id": "n8n-real-sale-qa-001",
  "revenue": 197,
  "currency": "BRL"
}
```

O payload não enviou `tenant_id`.

## 5. Resultado validate-only

O fluxo validate-only foi aprovado anteriormente e o payload real controlado foi enviado somente depois da pré-validação operacional.

Evidência regressiva pós-venda:

```txt
run-webhook-sale-validate-smoke: PASS=11 FAIL=0 NOT_EXECUTED=0
```

## 6. Resultado da primeira venda real

Resposta observada no PowerShell:

```txt
received=True
valid_payload=True
origem_ads_called=True
origem_ads_response.ok=True
origem_ads_response.queued=True
```

Order criada:

```json
{
  "id": "a6f46cd2-86b7-4f0e-b3b2-7fee9c8cb4ea",
  "tenant_id": "319e0cb8-e036-4d2f-9f73-711a187c5446",
  "tracking_id": "fce75fec-5e35-4c2b-aea5-b7fa6418f528",
  "external_order_id": "trk:fce75fec-5e35-4c2b-aea5-b7fa6418f528",
  "order_id": "n8n-real-sale-qa-001",
  "revenue": "197.00",
  "created_at": "2026-05-23 18:36:02.146+00"
}
```

## 7. Tracking event criado

```json
{
  "id": "b86d8301-f33b-46da-8c00-e39175d20daa",
  "tenant_id": "319e0cb8-e036-4d2f-9f73-711a187c5446",
  "tracking_id": "fce75fec-5e35-4c2b-aea5-b7fa6418f528",
  "event_type": "sale",
  "created_at": "2026-05-23 18:36:02.093854+00",
  "metadata": {
    "currency": "BRL",
    "sale_value": 0,
    "sales_source_id": "4fe2e2ea-6836-4413-823d-fcfb9583be5e",
    "external_order_id": "n8n-real-sale-qa-001",
    "sales_source_type": "custom",
    "sales_source_provider": "custom"
  }
}
```

## 8. Idempotência

A mesma chamada foi repetida uma única vez com o mesmo payload.

Resposta observada:

```txt
received=True
valid_payload=True
origem_ads_called=True
origem_ads_response.ok=True
origem_ads_response.duplicate=True
```

Resultado após repetição:

```txt
orders para n8n-real-sale-qa-001: continuou 1 linha
tracking_events sale para tracking_id: continuou 1 linha
```

Idempotência: PASS.

## 9. Validações regressivas pós-venda

```txt
npx tsx scripts/run-webhook-sale-validate-smoke.ts
PASS=11 FAIL=0 NOT_EXECUTED=0
```

```txt
npm run smoke:webhook-sale
PASS=22 FAIL=0 SKIPPED_ENV=5 NOT_EXECUTED=0 BLOCKERS=0 WARNINGS=5
```

Warnings conhecidos:

```txt
Shopify env ausente: SMOKE_SHOPIFY_STORE_DOMAIN, SMOKE_SHOPIFY_WEBHOOK_SECRET
```

```txt
npm run gate:tracking-spine:local
tracking_spine=PASS
attribution_explanation=WARNING
```

O warning auxiliar de attribution explanation retornou 401 no read smoke, comportamento já observado antes desta frente.

## 10. Contratos preservados

- n8n não enviou `tenant_id`.
- tenant_id da order bateu com tenant_id da tracking session.
- tracking_id da order bateu com tracking_id da tracking session.
- revenue canônico em `orders.revenue` ficou correto: `197.00`.
- Foi criada exatamente 1 order na primeira chamada.
- Foi criado exatamente 1 tracking_event `sale` na primeira chamada.
- A repetição não duplicou order.
- A repetição não duplicou tracking_event sale.
- Token real não foi exposto no relatório.
- Nenhum código/schema foi alterado nesta frente.

## 11. Ressalvas críticas

### 11.1 `tracking_events.metadata.sale_value` ficou `0`

Apesar de `orders.revenue = 197.00`, o metadata do tracking event registrou:

```txt
metadata.sale_value = 0
```

Isso não bloqueou a persistência canônica da order nem a idempotência, mas não deve ser tratado como irrelevante sem mapeamento de impacto.

Query recomendada para classificar a gravidade:

```sql
select
  id,
  event_type,
  revenue,
  metadata->>'sale_value' as metadata_sale_value,
  metadata->>'external_order_id' as metadata_external_order_id,
  created_at
from public.tracking_events
where id = 'b86d8301-f33b-46da-8c00-e39175d20daa';
```

Se `tracking_events.revenue = 197`, a inconsistência fica concentrada no metadata auxiliar.  
Se `tracking_events.revenue` também estiver `0` ou `null`, a gravidade aumenta.

### 11.2 `attribution_results` não apareceu para a venda n8n

Consulta por `tracking_id` retornou 0 linhas em `attribution_results` após a venda controlada.

Isso significa que a venda n8n comprovou:

```txt
n8n -> webhook real -> tracking_events -> orders
```

Mas ainda não comprovou, para esta venda específica:

```txt
orders -> attribution_results -> Radar
```

O gate `tracking_spine` provou attribution/Radar em smoke próprio, mas não substitui a investigação da venda n8n específica.

### 11.3 Mapeamento observado entre `external_order_id` e `order_id`

O payload enviou:

```txt
external_order_id = n8n-real-sale-qa-001
```

O banco persistiu:

```txt
orders.order_id = n8n-real-sale-qa-001
orders.external_order_id = trk:fce75fec-5e35-4c2b-aea5-b7fa6418f528
```

Isso parece compatível com o contrato canônico atual, mas deve ser documentado para não confundir suporte, docs e templates futuros.

## 12. Veredito

```txt
APROVADO COM RESSALVAS
```

A venda real controlada via n8n foi aceita, criou order, criou sale event e preservou idempotência.

Não liberar como template público de venda real até investigar `sale_value` e attribution da venda n8n.

## 13. Próximo passo seguro

1. Rodar a query de classificação do `tracking_events.revenue` para o evento `b86d8301-f33b-46da-8c00-e39175d20daa`.
2. Abrir frente separada para corrigir `tracking_events.metadata.sale_value`, se confirmado impacto.
3. Abrir frente separada para investigar por que `attribution_results` não apareceu para a venda n8n específica.
4. Manter venda real n8n fora de template público até as ressalvas serem resolvidas ou formalmente aceitas.
