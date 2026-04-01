# Política Operacional — Tracking Spine

## Objetivo

O tracking do Origem Ads é **infraestrutura crítica**.
Ele não deve ser tratado como feature comum de produto.

Toda mudança deve preservar a **golden path**:

1. `tracking_link` válido
2. request em `/api/track/[adId]`
3. redirect com `tracking_id`
4. persistência de `tracking_session`
5. persistência de `click_event`
6. ligação downstream com conversa/pedido
7. geração de `attribution_result`
8. serving consistente no radar

Se essa trilha falhar, a release é bloqueada.

---

## Contrato inviolável

Os itens abaixo são tratados como **contrato interno rígido**:

- rota pública `/api/track/[adId]`
- geração de `tracking_id`
- redirect final com `tracking_id` no destino
- persistência de `tracking_session`
- persistência de `click_event`
- chaves de ligação entre clique, conversa e pedido
- geração de `attribution_results`

Mudanças nesses pontos exigem validação completa da golden path.

---

## Núcleo canônico

O núcleo oficial do tracking é:

- `tracking_links`
- `click_events`
- `conversation_events`
- `orders`
- `identity_edges`
- `attribution_results`

### Regra
Tudo novo deve:

- **escrever nesse núcleo**, ou
- **derivar desse núcleo**

É proibido criar fonte paralela de verdade para tracking.

---

## Zonas de alteração

### Zona vermelha — mudança crítica
Exige cirurgia mínima e validação obrigatória.

- `/api/track/[adId]`
- criação/resolução de tracking link
- geração de `tracking_id`
- write path de `tracking_session`
- write path de `click_event`
- joins de identidade
- writes que afetam atribuição

### Zona amarela — mudança controlada
Só com shadowing ou prova de não regressão.

- views analíticas
- materialized views
- serving intermediário
- cache
- lógica de leitura do radar

### Zona verde — mudança livre
Pode evoluir normalmente, desde que não toque no núcleo.

- landing
- copy
- pricing
- UI read-only
- onboarding
- workflows de deploy que não relaxem o gate

---

## Regras de engenharia

### Regra 1 — escopo mínimo
Cada alteração deve seguir:

- no máximo **3 arquivos/superfícies**
- **um propósito só**
- **uma validação executável**
- preview antes de produção

### Regra 2 — mudanças proibidas
É proibido, no mesmo passo:

- alterar schema + rota + worker
- mudar tracking + radar + attribution juntos
- abrir refactor amplo em zona vermelha
- relaxar gate para “fazer deploy passar”

### Regra 3 — sem bypass arquitetural
É proibido:

- escrever tracking em tabela paralela
- mascarar ausência de dado real com fallback silencioso
- fazer UI parecer correta quando o spine não foi provado

---

## Gate obrigatório

Toda release de preview deve passar no gate de tracking.

### O gate deve provar:
- redirect com `tracking_id`
- `tracking_session_persisted`
- `click_event_persisted`
- `contract_external_order_id_trk`
- `attribution_result_persisted`
- `contract_blocked_track_no_orphan_writes`
- `contract_radar_not_silent_when_serving_has_data`

### Regra
Se o gate falhar:
- não sobe produção
- não se desabilita o gate como solução normal
- primeiro se corrige a causa

---

## Padrão de rollout

Mudanças no tracking devem seguir esta ordem:

1. discovery
2. patch mínimo
3. validação local
4. validação preview
5. merge
6. produção

### Em mudanças de maior risco
Usar:
- shadow write
- shadow read
- comparação de saída
- ativação gradual

---

## Observabilidade mínima obrigatória

O sistema deve permitir comprovar:

- taxa de redirect válido
- taxa de `tracking_session` persistida
- taxa de `click_event` persistido
- taxa de orphan writes
- taxa de geração de `attribution_result`
- latência da rota `/api/track`
- divergência entre preview e local

### Logs de debug
Logs diagnósticos podem existir em preview enquanto o spine estiver estabilizando, mas:
- não podem expor segredo
- não podem substituir validação funcional

---

## Checklist obrigatório para PR que toca tracking

Toda PR em zona vermelha deve responder:

### Escopo
- Qual contrato está sendo alterado?
- Quais arquivos foram tocados?
- Por que esse é o menor patch possível?

### Prova
- O redirect contém `tracking_id`?
- `tracking_session` persiste?
- `click_event` persiste?
- não existem orphan writes?
- a rodada canônica gera `attribution_result`?
- o radar lê dado real?

### Segurança
- tocou schema?
- tocou worker?
- tocou auth/proxy?
- tocou preview gate?
- tocou Deployment Protection / bypass?

Se qualquer item crítico estiver “não provado”, a PR não está pronta.

---

## Resposta a incidente

Se o tracking quebrar:

### Fazer
1. congelar zona vermelha
2. reproduzir na golden path
3. identificar a primeira quebra do contrato
4. corrigir com patch mínimo
5. validar local
6. validar preview
7. só depois retomar mudanças paralelas

### Não fazer
- refatorar o sistema inteiro
- culpar a rota sem prova
- desativar gate permanentemente
- misturar correção com melhorias cosméticas

---

## Regra-mãe

> **Tracking não é feature de produto. Tracking é infraestrutura crítica.**

Qualquer mudança deve ser pensada para **preservar confiança no dado**, não só para “fazer o fluxo passar”.

---

## Anexo — Instrução curta para Codex/Copilot

```txt
O tracking do Origem Ads é infraestrutura crítica.
Nunca trate /api/track, tracking_id, tracking_session, click_event, identity_edges e attribution_results como área de refactor livre.

Regras:
- no máximo 3 arquivos por mudança
- um único propósito por passo
- uma validação executável ao final
- preview antes de produção
- não misturar schema + rota + worker
- não criar fonte paralela de verdade
- não desabilitar o gate para “fazer deploy passar”

Se tocar tracking:
1. preserve a golden path
2. prove redirect com tracking_id
3. prove tracking_session
4. prove click_event
5. prove attribution_result
6. prove ausência de orphan writes

Se não conseguir provar, pare e reporte. Não avance de escopo.
```
