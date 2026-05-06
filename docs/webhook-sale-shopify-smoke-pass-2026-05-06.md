# Checkpoint — Webhook sale Shopify smoke PASS — 2026-05-06

## Estado final

```txt
WEBHOOK_SALE_SHOPIFY_SMOKE
PASS
```

## Comando executado

```powershell
npm run smoke:webhook-sale
```

## Resultado consolidado

```txt
PASS=14
FAIL=0
SKIPPED_ENV=0
NOT_EXECUTED=0
BLOCKERS=0
WARNINGS=0
```

## Contexto do run

```txt
app_origin=https://origemads.com.br
tenant_id=45826e12-bd7e-43dc-956f-72fe881a6c01
ad_id=c56a328c-b05a-4fdc-bee3-1ed9a5b5f67a
tracking_link_id=d8512fab-8e24-4297-b212-4cf2a7e6fa0d
tracking_id=cf01a544-17e5-475b-9693-7e2d989b11e0
provider_order_id=provider-order-cf01a544-17e5-475b-9693-7e2d989b11e0
missing_shopify_env=[]
```

## Checks legacy/custom aprovados

```txt
invalid_missing_tracking_id: PASS
invalid_missing_currency: PASS
invalid_missing_provider_order_id: PASS
valid_webhook_sale_accepted: PASS
tracking_event_persisted: PASS
canonical_order_persisted: PASS
webhook_sale_idempotent: PASS
attribution_result_persisted: PASS
radar_not_silent: PASS
```

## Checks Shopify aprovados

```txt
shopify_valid_hmac_with_tracking_id: PASS
shopify_duplicate_idempotent: PASS
shopify_missing_tracking_id_no_order: PASS
shopify_invalid_hmac_no_writes: PASS
shopify_invalid_money_detected: PASS
```

## Evidências importantes

### Shopify válido com tracking_id

```txt
Shopify válido inseriu tracking_event e order
status=200
tracking_delta=1
order_delta=1
```

### Idempotência Shopify

```txt
Shopify idempotente
status=200
orders_before=1
orders_after=1
tracking_before=1
tracking_after=1
```

### Shopify sem tracking_id

```txt
sem tracking_id não criou order/attribution
status=200
```

### HMAC inválido

```txt
HMAC inválido rejeitado sem writes
status=401
```

### Dinheiro inválido

```txt
money inválido não virou venda válida com revenue=0
status=500
orders_before=0
orders_after=0
persisted_revenue=null
```

## Decisão

A frente de smoke do webhook sale Shopify está aprovada como validação executável do adapter Shopify dentro do caminho existente:

```txt
/api/webhooks/sale
→ tracking_events como event log/raw log
→ orders como venda canônica
→ attribution_results
→ radar
```

## O que este checkpoint NÃO aprova sozinho

```txt
não aprova mudança de runtime
não aprova alteração de schema
não aprova criação de pipeline paralelo
não aprova liberar integrações fiscais/ERP/PDV como produto
não aprova criar order sem tracking_id sem contrato separado
```

## Próximo passo seguro

Após este PASS, a próxima frente segura é uma destas, em ordem conservadora:

```txt
1. consultar schema real ativo de orders/tracking_events
2. documentar contrato real do webhook universal
3. rodar predeploy:preview com envs completas
4. só depois avaliar ajuste isolado de parser de dinheiro, se ainda necessário
```
