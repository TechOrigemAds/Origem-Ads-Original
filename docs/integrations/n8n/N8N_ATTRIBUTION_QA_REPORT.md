# N8N_ATTRIBUTION_QA_REPORT — Attribution da venda real n8n

Data: 2026-05-25  
Ambiente: Origem Ads produção + Supabase produção  
Estado final: APROVADO COM RESSALVAS

## 1. Objetivo

Investigar se a venda real controlada via n8n, já capturada em `tracking_events` e `orders`, materializa `attribution_results` após uma rodada controlada do pipeline de attribution.

Esta frente não criou nova venda, não chamou webhook de venda, não alterou código/schema e não mexeu no n8n.

## 2. Caso investigado

```txt
tenant_id: 319e0cb8-e036-4d2f-9f73-711a187c5446
tracking_id: fce75fec-5e35-4c2b-aea5-b7fa6418f528
tracking_event_id: b86d8301-f33b-46da-8c00-e39175d20daa
order_uuid: a6f46cd2-86b7-4f0e-b3b2-7fee9c8cb4ea
order_id: n8n-real-sale-qa-001
```

## 3. Contexto antes da execução

Discovery read-only anterior confirmou:

```txt
tracking_session: existe
click_event: existe
tracking_event sale: existe
order: existe
attribution_results para o caso: 0 linhas
pipeline_runs: última execução anterior à venda
```

A venda real via n8n tinha sido capturada corretamente até `orders` e `tracking_events`, mas ainda não havia linha em `attribution_results`.

## 4. Arquivos lidos

- `app/api/cron/attribution/route.ts`
- `app/api/attribution/run/route.ts`
- `workers/attribution/worker.ts`

## 5. Endpoint, método e autorização confirmados

Endpoint confirmado:

```txt
GET /api/cron/attribution
```

Escopo:

```txt
tenant_id via query string
```

Autorização:

```txt
Authorization: Bearer <CRON_SECRET|VERCEL_CRON_SECRET|CONTROL_ROOM_SECRET>
```

Pipeline chamado:

```txt
run_attribution_pipeline()
```

O worker usa RPCs relacionadas à atribuição, incluindo:

```txt
resolve_identity_edges
deterministic_attribution
```

## 6. Pré-condições antes da execução

- Order esperada existe: PASS.
- Tracking event esperado existe: PASS.
- Click event relacionado existe: PASS.
- `attribution_results` do caso vazio antes da execução: PASS.
- Endpoint/método/autorização/escopo confirmados: PASS.
- Sem alteração de código/schema: PASS.

Observação local: `supabase/.temp/cli-latest` apareceu como artefato local de Supabase CLI em etapa anterior e não faz parte do runtime/produto.

## 7. Queries antes

### 7.1 Attribution do caso antes

Resultado:

```txt
0 linhas
```

### 7.2 Pipeline runs antes

Última execução antes da venda n8n:

```txt
pipeline_run_id: a04fd902-a10e-4c22-9aab-fe3da1738409
created_at: 2026-05-15 14:08:06.256025+00
edges_created: 1
orders_attributed: 1
```

A venda n8n ocorreu em:

```txt
2026-05-23 18:36:02+00
```

Logo, antes da execução controlada, não havia `pipeline_run` posterior à venda n8n para este tenant.

## 8. Execução controlada

Foi executada uma única chamada autorizada ao endpoint de attribution com escopo no tenant:

```txt
tenant_id=319e0cb8-e036-4d2f-9f73-711a187c5446
```

Resposta observada:

```txt
status: WORKER_LIVE
resolved: 4
inserted: 4
skipped: 0
trackingReconcileUpdated: 0
reconcileUpdated: 0
revenueResidualZeroCount: 0
refreshed: True
refreshError: null
```

Nenhum segredo foi registrado no relatório.

## 9. Queries depois

### 9.1 Attribution do caso depois

Foi criada uma linha em `attribution_results` para a venda n8n:

```json
{
  "id": "9d055f85-44e1-44c4-b2dc-3e523ba84c90",
  "tenant_id": "319e0cb8-e036-4d2f-9f73-711a187c5446",
  "order_id": "a6f46cd2-86b7-4f0e-b3b2-7fee9c8cb4ea",
  "tracking_id": "fce75fec-5e35-4c2b-aea5-b7fa6418f528",
  "click_id": null,
  "external_ad_id": "f2632080-3f6a-4c1c-b0b7-10b2dc8213d9",
  "attributed_revenue": "197.00",
  "engine_type": "deterministic",
  "created_at": "2026-05-25 01:52:44.735261+00"
}
```

### 9.2 Pipeline run depois

Foi criado um novo `pipeline_run` para o tenant:

```json
{
  "id": "be4ee4be-ef32-402e-be56-781745a47095",
  "tenant_id": "319e0cb8-e036-4d2f-9f73-711a187c5446",
  "edges_created": 4,
  "orders_attributed": 4,
  "runtime_ms": 3073,
  "created_at": "2026-05-25 01:52:46.70694+00",
  "skipped": 0,
  "tracking_reconcile_updated": 0,
  "reconcile_updated": 0,
  "revenue_residual_zero_count": 0,
  "refreshed": true,
  "refresh_error": null
}
```

### 9.3 Order após execução

A order permaneceu consistente:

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

### 9.4 Tracking event após execução

O tracking event permaneceu consistente em valor canônico:

```json
{
  "id": "b86d8301-f33b-46da-8c00-e39175d20daa",
  "tenant_id": "319e0cb8-e036-4d2f-9f73-711a187c5446",
  "tracking_id": "fce75fec-5e35-4c2b-aea5-b7fa6418f528",
  "event_type": "sale",
  "revenue": "197.00",
  "normalization_status": "pending",
  "metadata": {
    "currency": "BRL",
    "sale_value": 0,
    "sales_source_id": "4fe2e2ea-6836-4413-823d-fcfb9583be5e",
    "external_order_id": "n8n-real-sale-qa-001",
    "sales_source_type": "custom",
    "sales_source_provider": "custom"
  },
  "created_at": "2026-05-23 18:36:02.093854+00"
}
```

## 10. Delta observado

Antes:

```txt
attribution_results do caso: 0 linhas
pipeline_runs após a venda: 0 execuções novas
```

Depois:

```txt
attribution_results do caso: +1
pipeline_runs: +1 execução nova
orders_attributed na rodada: 4
```

## 11. Hipótese confirmada

Hipótese confirmada:

```txt
A venda n8n não estava sem atribuição por erro de captura.
Ela estava sem atribuição porque o worker de attribution ainda não tinha rodado depois da venda.
```

A cadeia comprovada ficou:

```txt
n8n
-> webhook real de venda
-> tracking_events
-> orders
-> attribution worker
-> attribution_results
```

## 12. Cadeia validada

```txt
tracking_session: PASS
click_event: PASS
tracking_event sale: PASS
order: PASS
pipeline_run: PASS
attribution_result: PASS
```

## 13. Confirmações de segurança

- Nenhuma venda real foi chamada nesta frente.
- Nenhum webhook de venda foi chamado nesta frente.
- Nenhum validate-only foi chamado nesta frente.
- Nenhum código/schema foi alterado nesta frente.
- Nenhum write manual foi executado no Supabase.
- A única ação com writes foi o endpoint oficial controlado de attribution, com escopo por tenant.
- Nenhum segredo foi registrado no relatório.

## 14. Ressalvas

### 14.1 Tracking event antigo continua com `metadata.sale_value = 0`

O evento investigado foi criado antes da correção do PR #34. Por isso, seu metadata histórico ainda mostra:

```txt
metadata.sale_value = 0
```

Isso não bloqueou a atribuição, porque os valores canônicos permaneceram corretos:

```txt
tracking_events.revenue = 197.00
orders.revenue = 197.00
attribution_results.attributed_revenue = 197.00
```

### 14.2 `normalization_status` continua `pending`

O tracking event investigado permaneceu com:

```txt
normalization_status = pending
```

Isso não impediu a atribuição determinística, mas deve ser tratado como observação para futura investigação de normalização/reconciliação.

### 14.3 A rodada atribuiu 4 orders

A execução foi limitada ao tenant, mas atribuiu 4 orders pendentes:

```txt
orders_attributed = 4
```

Isso é aceitável dentro da execução controlada por tenant, mas mostra que a rodada não atua exclusivamente sobre uma única order.

## 15. Veredito

```txt
APROVADO COM RESSALVAS
```

A attribution da venda real n8n foi comprovada após execução controlada do worker.

## 16. Próximo passo seguro

1. Não executar nova rodada de attribution para este caso.
2. Avaliar separadamente a cadência operacional do attribution worker/cron, pois a causa do atraso foi ausência de execução após a venda.
3. Se necessário, abrir discovery separado para entender `normalization_status=pending`, sem misturar com n8n.
4. Manter template público de venda real ainda bloqueado até decidir política operacional de cron/attribution e documentação de limites.
