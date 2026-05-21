# n8n — Origem Ads

Receitas seguras para usar o n8n como automação periférica do Origem Ads.

## Regra central

O n8n não é fonte de verdade de tracking, atribuição, receita ou Radar.

Use o n8n apenas para encaminhar eventos confirmados para o Origem Ads.

## Receita atual

- `templates/sale-webhook-basic.json`: template básico para enviar venda confirmada ao webhook custom do Origem Ads.

## Contrato obrigatório

Toda receita n8n deve respeitar:

- usar `tracking_id` real gerado por clique em link rastreável;
- nunca usar `OA-XXXXX` como `tracking_id`;
- nunca gerar `tracking_id` fake;
- nunca enviar `tenant_id` no payload;
- usar `external_order_id` estável e único vindo do sistema de origem;
- guardar `X-Origem-Source-Token` como credencial/variável, nunca hardcoded em template exportado;
- não prometer atualização imediata do Radar;
- não calcular atribuição no n8n;
- não escrever direto no Supabase.

## Endpoints

### Validar configuração sem criar venda

```txt
POST https://origemads.com.br/api/webhooks/sale/validate?provider=custom
```

Use para validar token, `tracking_id` e tenant match sem write canônico.

### Enviar venda real confirmada

```txt
POST https://origemads.com.br/api/webhooks/sale?provider=custom
```

Use apenas quando a venda estiver confirmada. Este endpoint grava no pipeline real do Origem Ads.

## Payload mínimo

```json
{
  "tracking_id": "trk:<uuid-real>",
  "external_order_id": "<id-estavel-do-pedido>",
  "revenue": 197,
  "currency": "BRL"
}
```

## Erros esperados

- `200`: payload aceito.
- `400`: payload inválido ou campo obrigatório ausente.
- `401`: token ausente ou inválido.
- `403`: token inativo, revogado ou tenant divergente.
- `404`: `tracking_id` não encontrado.

## Antes de publicar ou recomendar novo template

Validar:

```bash
npm run smoke:webhook-sale
npm run gate:tracking-spine:local
npx tsx scripts/run-webhook-sale-validate-smoke.ts
```
