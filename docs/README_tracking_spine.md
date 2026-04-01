# Tracking Spine — Guia Rápido

## O que é
O tracking do Origem Ads é infraestrutura crítica.

A cadeia mínima que precisa funcionar é:

`tracking_link → /api/track/[adId] → tracking_session → click_event → identity → order → attribution_result → radar`

Se essa cadeia quebrar, a release não sobe.

---

## Regra de ouro
Não trate tracking como feature comum.

Antes de mexer em qualquer parte crítica, responda:

- o redirect continua saindo com `tracking_id`?
- `tracking_session` continua persistindo?
- `click_event` continua persistindo?
- o dado continua chegando em `attribution_results`?
- o radar continua lendo dado real?

Se a resposta não estiver provada, pare.

---

## Núcleo canônico
Tudo deve escrever ou derivar de:

- `tracking_links`
- `click_events`
- `conversation_events`
- `orders`
- `identity_edges`
- `attribution_results`

Não crie fonte paralela de verdade.

---

## Como mexer sem quebrar
Cada mudança deve ter:

- no máximo 3 arquivos/superfícies
- um único propósito
- uma validação executável
- preview antes de produção

Evite no mesmo passo:

- schema + rota + worker
- tracking + radar + attribution
- refactor amplo em zona crítica

---

## O que é zona vermelha
Mude com cirurgia mínima:

- `/api/track/[adId]`
- geração de `tracking_id`
- write path de `tracking_session`
- write path de `click_event`
- joins de identidade
- writes de atribuição

---

## Gate obrigatório
Toda release deve provar:

- redirect com `tracking_id`
- `tracking_session_persisted`
- `click_event_persisted`
- `attribution_result_persisted`
- `contract_blocked_track_no_orphan_writes`
- `contract_radar_not_silent_when_serving_has_data`

Se o gate falhar, não sobe produção.

---

## Em caso de incidente
Faça nesta ordem:

1. congelar zona vermelha
2. reproduzir a golden path
3. achar a primeira quebra real
4. corrigir com patch mínimo
5. validar local
6. validar preview
7. só depois retomar o resto

---

## Para Codex/Copilot
```txt
Tracking é infraestrutura crítica.
Não avance por cosmética.
Corrija a primeira quebra real da golden path.
Sem prova executável, não declare sucesso.
```
