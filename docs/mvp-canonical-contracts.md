# MVP Canonical Contracts — Origem Ads

## Objetivo
Congelar os contratos canônicos do MVP para impedir ambiguidade entre tabelas, views, APIs e UI.

## Regra central
O produto só é confiável quando segue esta cadeia:

tracking_links → click_events → identity_edges / conversation_events → orders → attribution_results → ad_profit_radar → dashboard

---

## Legenda

- **CANÔNICO**: fonte de verdade
- **SUPORTE**: apoio operacional, observabilidade ou performance
- **LEGADO**: manter apenas para reconciliação/migração
- **SERVING**: camada de leitura para UI

---

## Matriz

| Tabela / View | Status | Papel | UI lê? | Regra |
|---|---|---|---|---|
| `tracking_links` | CANÔNICO | origem do tracking | não direto | só serving/backend |
| `click_events` | CANÔNICO | evento causal primário de clique | não | runner/backend apenas |
| `conversation_events` | CANÔNICO | evento de conversa / qualificação | não | alimenta identity |
| `orders` | CANÔNICO | revenue canon | não | fonte única para atribuição |
| `identity_edges` | CANÔNICO | resolução de identidade | não | nunca expor direto |
| `attribution_results` | CANÔNICO | contrato único de atribuição | não direto | backend/serving usam |
| `tenant_capabilities` | CANÔNICO | feature flags por tenant/plano | sim | UI pode ler |
| `attribution_runs` | SUPORTE | observabilidade do runner | não | log operacional |
| `dashboard_metrics_cache` | SUPORTE | cache de serving | sim | UI pode ler |
| `event_stream` | SUPORTE | stream normalizado | não | motores apenas |
| `tracking_sessions` | SUPORTE | contexto de sessão | não | nunca usar como truth |
| `tracking_events` | LEGADO | evento genérico antigo | não | congelar |
| `sales` | LEGADO | revenue antigo | não | reconciliação apenas |
| `ad_profit_radar` | SERVING | leitura do radar | sim | fonte principal da UI |

---

## Regras de Ouro

1. UI nunca lê legado.
2. UI nunca lê evento bruto.
3. Runner escreve apenas em `attribution_results`.
4. Radar lê `ad_profit_radar` e/ou `dashboard_metrics_cache`.
5. Pedido sem chave de junção é receita dark.
6. Qualquer query nova do dashboard deve passar por serving layer.

---

## Política de leitura da UI

### UI pode ler:
- `ad_profit_radar`
- `dashboard_metrics_cache`
- `tenant_capabilities`

### UI não deve ler diretamente:
- `click_events`
- `orders`
- `identity_edges`
- `tracking_sessions`
- `event_stream`
- `tracking_events`
- `sales`

---

## Revenue Canon

### Oficial
- `orders`

### Legado em reconciliação
- `sales`

### Regra
A atribuição deve usar `orders` como fonte de revenue.
`orders` só conta como atribuível quando tem chave de junção válida.

---

## Tracking Canon

### Oficial
- `tracking_links`
- `click_events`

### Regra
Todo clique real deve gerar `click_event` síncrono antes do redirect `302`.

---

## Attribution Canon

### Entrada
- `click_events`
- `conversation_events`
- `orders`
- `identity_edges`

### Saída única
- `attribution_results`
- Contrato de receita atribuida: `docs/attribution-revenue-canonical-contract.md`

---

## Serving Layer

### Oficial para radar
- `ad_profit_radar`

### Oficial para performance/cache
- `dashboard_metrics_cache`

---

## Checklist de aprovação antes de lançar

- [ ] clique real gera `click_event`
- [ ] `orders` é a fonte única de revenue para attribution
- [ ] attribution escreve em `attribution_results`
- [ ] radar lê `ad_profit_radar`
- [ ] dashboard não lê tabela bruta
- [ ] legado não está em rota crítica

---

## Teste mínimo de spine fechado

```sql
-- Clique materializado
SELECT COUNT(*) FROM click_events WHERE tracking_link_id = '<test_id>';

-- Revenue atribuível
SELECT COUNT(*) FROM orders WHERE tracking_session_id IS NOT NULL;

-- Atribuição fechada
SELECT COUNT(*) FROM attribution_results WHERE order_id IS NOT NULL;

-- Radar servindo
SELECT COUNT(*) FROM ad_profit_radar;
