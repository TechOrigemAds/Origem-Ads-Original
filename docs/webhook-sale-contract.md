# Contrato - Webhook Sale Universal

## 1. Objetivo
O endpoint `/api/webhooks/sale` recebe notificacoes de venda confirmada de providers externos e transforma esses dados em evento e order para abastecer atribuicao e radar.

## 2. Cadeia canonica
provider externo
-> `/api/webhooks/sale`
-> `tracking_events` como event log/raw log
-> `orders` como venda canonica basica
-> `attribution_results`
-> radar

## 3. Providers atuais
Providers implementados atualmente:
- legacy/custom
- shopify
- nuvemshop
- lojaintegrada
- hotmart

Status de validacao atual:
- Shopify esta validado por smoke (`smoke:webhook-sale`) no estado informado.
- Nuvemshop, Loja Integrada e Hotmart possuem adapters no codigo, mas precisam smoke proprio antes de virarem promessa comercial de comportamento em producao.

## 4. Fluxo legacy/custom atual
Campos exigidos no payload:
- `tracking_id`
- `revenue`
- `currency`
- `external_order_id` ou `unique_external_id` ou `external_id` (chave de idempotencia)

Comportamento atual:
- Sem `tracking_id`: retorna erro de payload invalido.
- Sem `currency`: retorna erro de payload invalido.
- Sem chave de idempotencia (`external_order_id`/`unique_external_id`/`external_id`): retorna erro de payload invalido.
- Tenant e resolvido por `tracking_sessions` via `tracking_id`, nao por input autoritativo do cliente.
- Cria registro em `tracking_events`.
- Cria registro em `orders` (venda canonica basica).
- Roda/enfileira decisao para pipeline posterior.

## 5. Fluxo Shopify atual
Comportamento atual:
- Tenant resolution por header `x-shopify-shop-domain` mapeado em `tenants.store_domain`.
- Validacao HMAC por header `x-shopify-hmac-sha256` usando `tenants.webhook_secret`.
- `tracking_id` pode vir direto no payload ou em `note_attributes`.
- Shopify valido com `tracking_id` cria `tracking_event` e `order`.
- Duplicidade e tratada como idempotente.
- Sem `tracking_id` nao cria `order` nem `attribution`.
- HMAC invalido nao escreve dados.
- Money invalido nao vira venda valida com `revenue=0` segundo smoke validado.

## 6. tracking_events
Colunas reais relevantes no contrato atual:
- `provider`
- `raw_payload`
- `metadata`
- `unique_external_id`
- `normalization_status`
- `revenue`
- `tracking_id`

Papel contratual:
- `tracking_events` e event log/raw log.
- `tracking_events` nao e fonte canonica de receita.

## 7. orders
Colunas reais relevantes no contrato atual:
- `order_id`
- `external_order_id`
- `order_value`
- `revenue`
- `tracking_id`
- `tenant_id`

Papel contratual:
- `orders` e a fonte canonica basica de venda confirmada.

Limitacoes atuais:
- `orders` nao tem colunas para `currency`, `status`, `provider`, `metadata` ou `raw_payload`.

## 8. Idempotencia
Estado atual documentado:
- `orders` possui `unique(order_id)`.
- Fluxo legacy/custom usa chave de idempotencia como `order_id`.
- Shopify usa `uniqueExternalId` no formato `shopify:id`.
- `tracking_events` possui `unique_external_id` como coluna, mas a unique constraint formal para `tracking_events.unique_external_id` nao foi confirmada no `information_schema.table_constraints` ativo.

Nao afirmar garantias alem do que esta comprovado no banco e nos smokes.

## 9. Politica sem tracking_id
Politica atual:
- Sem `tracking_id`, o fluxo nao deve criar `order`/`attribution`.
- Venda unattributed e evolucao futura, nao contrato atual aprovado.
- Nao atribuir venda sem evidencia.

## 10. Limites atuais
- `orders` nao possui `currency/status/provider/metadata/raw_payload`.
- `tracking_events` pode conter PII em `raw_payload` e `metadata`.
- Providers nao-Shopify precisam smoke proprio antes de compromisso comercial.
- Evolucao de schema deve ser frente separada.
- Nao existe `order unattributed` como contrato aprovado hoje.

## 11. Validacoes oficiais
Comandos oficiais existentes no repositorio:
- `npm run lint`
- `npm run build`
- `npm run smoke:webhook-sale`
- `npm run gate:tracking-spine:local`
- `npm run gate:tracking-spine:homolog`
- `npm run predeploy:preview`

## 12. O que nao fazer
- Nao criar pipeline paralelo por provider para canonicidade de venda/atribuicao.
- Nao escrever direto em radar como fonte final de venda.
- Nao tratar Meta/Google/Shopify/ERP como fonte final de atribuicao sem prova na cadeia canonica Supabase.
- Nao aceitar `tenant_id` do cliente como autoridade de tenant resolution.
- Nao criar order sem `tracking_id` sem contrato separado aprovado.
- Nao mudar schema junto com runtime sem validacao propria e independente.
