# Typebot -> n8n -> Origem Ads (Receita conservadora)

## Princípio

- Typebot coleta os dados da venda confirmada.
- n8n guarda o token com segurança, monta payload e envia webhook.
- Origem Ads é a única fonte de verdade de orders, attribution e Radar.
- Typebot e n8n não calculam atribuição e não alimentam Radar diretamente.

## Fluxo recomendado (seguro por padrão)

1. Typebot envia os dados da venda para um webhook do n8n.
2. n8n valida a integração no endpoint validate-only.
3. Só após validação manual, n8n pode habilitar o envio de venda real.

Resumo do fluxo: `Typebot -> n8n webhook -> /api/webhooks/sale/validate?provider=custom -> (aprovado manualmente) -> /api/webhooks/sale?provider=custom`.

## Campos obrigatórios (Typebot -> n8n)

- `tracking_id` (real, vindo de clique rastreável)
- `external_order_id` (estável e único no sistema de origem)
- `revenue`
- `currency`

Regras críticas:
- Não enviar `tenant_id`.
- Não usar `OA-XXXXX` como `tracking_id`.
- Não gerar `tracking_id` fake.

## Campos obrigatórios (n8n -> Origem Ads)

Payload:

```json
{
  "tracking_id": "trk:<uuid-real>",
  "external_order_id": "<id-estavel-do-pedido>",
  "revenue": 197,
  "currency": "BRL"
}
```

Header obrigatório:
- `X-Origem-Source-Token: <ORIGEM_ADS_SOURCE_TOKEN>`

Regra de segurança:
- O token fica somente no n8n (credencial/variável).
- Nunca armazenar token no Typebot.

## Como capturar tracking_id real no Typebot

- Capturar `tracking_id` de parâmetro de URL ou campo oculto recebido no fluxo.
- O `tracking_id` precisa nascer de clique real em link rastreável.
- Se não houver `tracking_id`, não enviar venda real.

## Endpoints canônicos

Validação (sem criar venda):
- `POST /api/webhooks/sale/validate?provider=custom`

Venda real confirmada:
- `POST /api/webhooks/sale?provider=custom`

Não usar endpoints alternativos para este fluxo.

## Erros esperados

- `200`: payload aceito.
- `400`: payload inválido ou campo obrigatório ausente.
- `401`: token ausente ou inválido.
- `403`: token inativo/revogado ou tenant divergente.
- `404`: `tracking_id` não encontrado.

## Logs mínimos no n8n

Registrar em toda execução:
- `external_order_id`
- `tracking_id`
- status HTTP
- erro retornado (quando existir)
- timestamp da execução
- nome do workflow/node que enviou

## Critérios de reprovação da receita

Reprovar se houver qualquer item abaixo:
- token do Origem Ads dentro do Typebot
- `tenant_id` no payload
- `OA-XXXXX` como `tracking_id`
- tracking fake/sintético
- `external_order_id` baseado em timestamp puro
- venda real conectada antes do validate-only
- promessa de atualização imediata do Radar

## Copy curta para usuário

- Typebot: coleta os dados da venda.
- n8n: protege o token, organiza os dados e envia ao endpoint certo.
- Origem Ads: registra a venda, faz atribuição no backend e reflete no Radar quando o pipeline processa.
