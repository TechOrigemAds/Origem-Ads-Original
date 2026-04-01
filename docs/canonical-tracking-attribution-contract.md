# Canonical Tracking-to-Attribution Contract

## Status
Draft operacional ativo

## Objetivo
Transformar o elo entre tracking e attribution em um contrato explícito, auditável e estável.

Hoje existe um caminho funcional parcial via:
- `click_events.metadata->>'tracking_id'`
- `orders.external_order_id = 'trk:' || tracking_id`
- `attribution_results.order_id`

Esse caminho foi suficiente para operar, mas é indireto, frágil e dificulta auditoria, backfill e observabilidade.

O objetivo deste contrato é tornar explícitas as chaves canônicas:
- `orders.tracking_id`
- `attribution_results.tracking_id`

---

## Problema que este contrato resolve
Sem esse contrato explícito:
- a atribuição depende de join indireto
- a auditoria do sistema fica difícil
- a sala de operação não mostra claramente onde o elo quebra
- parte do produto pode parecer correta sem estar lastreada por verdade forte

---

## Cadeia canônica alvo
A cadeia canônica alvo passa a ser:

tracking link
→ click event com tracking_id
→ order com tracking_id
→ attribution result com tracking_id
→ serving
→ radar
→ dashboard

---

## Fonte de verdade por etapa

### Tracking origin
Tabela principal:
- `tracking_links`

### Click capture
Tabela principal:
- `click_events`

Campos/contratos relevantes:
- `tracking_link_id`
- `metadata.tracking_id` enquanto durar a transição
- futuro preferencial: tracking_id explícito e auditável no encadeamento

### Order layer
Tabela principal:
- `orders`

Contrato novo:
- `orders.tracking_id`

Responsabilidade:
- tornar explícito o vínculo entre pedido e tracking
- reduzir dependência de parsing em `external_order_id`

### Attribution layer
Tabela principal:
- `attribution_results`

Contrato novo:
- `attribution_results.tracking_id`

Responsabilidade:
- tornar explícito o vínculo entre atribuição e tracking
- simplificar auditoria, cobertura e serving

---

## Regras de transição
1. `external_order_id` continua existindo por compatibilidade.
2. `external_order_id` não deve continuar como única ponte de verdade.
3. Backfill deve ser conservador.
4. Nunca inventar `tracking_id`.
5. Não sobrescrever valor canônico já preenchido sem justificativa forte e auditável.

---

## Estratégia de backfill

### orders
Preencher `orders.tracking_id` quando houver critério determinístico, prioritariamente:
- `external_order_id = 'trk:' || tracking_id`

### attribution_results
Preencher `attribution_results.tracking_id` prioritariamente via:
- `attribution_results.order_id`
- `orders.id`
- `orders.tracking_id`

Não usar `click_id` ou `conversation_id` como elo principal sem nova prova.

---

## Métricas de cobertura
O sistema deve medir continuamente:
- total de `click_events`
- total de `click_events` com tracking utilizável
- total de `orders`
- total de `orders.tracking_id` preenchido
- total de `attribution_results`
- total de `attribution_results.tracking_id` preenchido
- total de linhas quebradas
- cobertura percentual em orders
- cobertura percentual em attribution

---

## Gate esperado

### PASS
- cobertura aceitável em `orders.tracking_id`
- cobertura aceitável em `attribution_results.tracking_id`
- golden path sem quebra

### WARNING
- cobertura parcial
- legado ainda em migração
- sem quebra do fluxo principal

### CRITICAL
- regressão no elo canônico
- aumento de linhas sem tracking
- falha na golden path

---

## Ordem oficial de implementação
1. mapear writer atual
2. adicionar `orders.tracking_id`
3. adicionar `attribution_results.tracking_id`
4. backfill de `orders`
5. backfill de `attribution_results`
6. atualizar writers do runtime
7. criar view de cobertura
8. plugar gate
9. expor métricas na sala de operação

---

## Fora de escopo desta fase
- graph attribution
- neural attribution
- MMM
- troca ampla de decision engine
- refactor visual de dashboard
- mudança de pricing ou landing