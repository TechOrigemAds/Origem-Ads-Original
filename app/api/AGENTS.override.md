# AGENTS.override.md

## Scope
Estas instruções valem para `app/api` e prevalecem sobre orientações mais genéricas quando houver conflito local.

O foco desta área é proteger o write path crítico do produto.

---

## Critical surfaces
Trate como superfícies críticas:

- rotas públicas de tracking
- criação de pedidos
- cron/job de atribuição
- rotas internas de operação e gate
- qualquer writer que toque:
  - `tracking_links`
  - `tracking_sessions`
  - `click_events`
  - `orders`
  - `attribution_results`

---

## Current priority in this directory
A prioridade atual nesta área é consolidar o **Canonical Tracking-to-Attribution Contract**.

Entregas prioritárias:
1. `orders.tracking_id` canônico
2. `attribution_results.tracking_id` canônico
3. backfill seguro
4. cobertura e gate do encadeamento

---

## Absolute rules
1. Não alterar redirect público casualmente.
2. Não alterar contrato de `tracking_id` sem prova reproduzível.
3. Não depender de `external_order_id` como verdade única nova.
4. Toda nova escrita em `orders` deve considerar `orders.tracking_id` como coluna canônica.
5. Toda nova escrita em `attribution_results` deve considerar `attribution_results.tracking_id` como coluna canônica.
6. Não promover `click_id` nem `conversation_id` a elo principal sem evidência nova.
7. Não confiar em `tenant_id` vindo do cliente.
8. Não criar fonte paralela de tracking fora do núcleo canônico.
9. Se tocar em writer crítico, validar com SQL ou request reproduzível.
10. Se não conseguir provar, marcar explicitamente como NÃO EXECUTADO.

---

## Current proven join path
Até segunda ordem, trate o elo hoje comprovado como:

tracking_links.id
→ click_events.tracking_link_id
→ click_events.metadata->>'tracking_id'
→ orders.external_order_id = 'trk:' || tracking_id
→ attribution_results.order_id

Objetivo da fase atual:
substituir a dependência operacional desse elo indireto por colunas canônicas explícitas:
- `orders.tracking_id`
- `attribution_results.tracking_id`

---

## Safe implementation order
Quando o trabalho tocar runtime nesta área:

1. mapear writer atual
2. preservar compatibilidade legada
3. gravar coluna canônica nova
4. manter legado como compatibilidade temporária
5. validar via SQL e request real
6. só depois considerar leitura prioritária da nova coluna

---

## Forbidden moves
- refactor amplo em múltiplas rotas críticas de uma vez
- alterar tracking + attribution + radar no mesmo passo
- relaxar gate para fazer deploy passar
- trocar contrato público sem necessidade
- escrever dado provisório sem rastreabilidade
- mascarar falha com default silencioso

---

## Expected validation
Buscar pelo menos um destes quando tocar `app/api`:
- curl reproduzível
- select SQL antes/depois
- contagem de linhas afetadas
- prova de `tracking_id` persistido em `orders`
- prova de `tracking_id` persistido em `attribution_results`
- prova de ausência de writes órfãos