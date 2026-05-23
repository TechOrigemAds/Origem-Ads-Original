# N8N_EXTERNAL_VALIDATE_QA_REPORT — External payload para Origem Ads validate-only

Data: 2026-05-22  
Ambiente: n8n Cloud trial + Origem Ads produção  
Estado final: APROVADO COM RESSALVAS

## 1. Objetivo

Validar o fluxo externo:

```txt
Payload externo -> n8n -> Origem Ads validate-only
```

Sem enviar venda real.

## 2. Endpoint permitido

```txt
POST https://origemads.com.br/api/webhooks/sale/validate?provider=custom
```

## 3. Endpoint proibido nesta frente

```txt
POST https://origemads.com.br/api/webhooks/sale?provider=custom
```

## 4. Workflow testado

```txt
Webhook Trigger
-> Validate Payload
-> Check Valid
   true  -> Origem Ads Validate Only -> Respond Success
   false -> Respond Invalid Payload
```

## 5. Pré-checagem

- Workflow usa somente endpoint validate-only.
- Não há node Supabase.
- Não há node Radar.
- Não há lógica de attribution.
- Token real não foi exposto em print/export/log.
- Payload externo não envia `tenant_id`.

## 6. Cenários executados

| Cenário | Resultado | Status |
|---|---|---|
| Sem `tracking_id` | `400`, `tracking_id_missing`, `origem_ads_called=false` | PASS |
| Payload válido | `200`, `valid_payload=true`, `origem_ads_called=true`, Origem Ads `ok=true` | PASS |
| `revenue` como texto `"197"` | convertido para número, validate-only retornou sucesso | PASS |
| `tenant_id` proibido | `400`, `tenant_id_forbidden`, `origem_ads_called=false` | PASS |
| `revenue` inválido `"abc"` | `400`, `revenue_invalid`, `origem_ads_called=false` | PASS |

## 7. Contratos preservados

- n8n não chamou endpoint real de venda.
- n8n não escreveu no Supabase.
- n8n não calculou atribuição.
- n8n não alimentou Radar.
- n8n bloqueou `tenant_id`.
- n8n converteu `revenue` string numérica antes do validate-only.
- Origem Ads continuou como fonte de verdade.

## 8. Ressalvas

- Esta frente valida apenas o endpoint validate-only.
- Venda real ainda não foi testada.
- Qualquer uso futuro do endpoint `/api/webhooks/sale?provider=custom` exige QA separado.
- Token real usado no n8n deve permanecer fora de exports, prints e logs.

## 9. Veredito

```txt
APROVADO COM RESSALVAS
```

## 10. Próximo passo seguro

Planejar QA separado para envio real controlado, com escopo mínimo, validação de writes em `orders`/`tracking_events`, idempotência e impacto em attribution/Radar.
