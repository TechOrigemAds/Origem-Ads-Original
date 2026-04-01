# Pull Request

## Tipo de mudança
- [ ] Hotfix
- [ ] Tracking spine (zona vermelha)
- [ ] Attribution / serving (zona amarela)
- [ ] UI / copy / landing (zona verde)
- [ ] Infra / CI
- [ ] Refactor

## Objetivo
Descreva em 3-5 linhas o problema real e o objetivo desta PR.

## Contrato afetado
Marque o que esta PR toca.
- [ ] `/api/track/[adId]`
- [ ] `tracking_id`
- [ ] `tracking_session`
- [ ] `click_event`
- [ ] `external_order_id = trk:{tracking_id}`
- [ ] `identity_edges`
- [ ] `attribution_results`
- [ ] `/api/radar`
- [ ] nenhum contrato crítico do tracking

## Escopo real
- Arquivos alterados:
  - 
  - 
  - 
- Número total de arquivos alterados:
- Por que este é o menor patch possível?

## Núcleo canônico
Confirme que a mudança:
- [ ] escreve no núcleo canônico, ou
- [ ] deriva do núcleo canônico
- [ ] não cria fonte paralela de verdade

Núcleo canônico:
- `tracking_links`
- `click_events`
- `conversation_events`
- `orders`
- `identity_edges`
- `attribution_results`

## Validação executada
### Local
- [ ] typecheck
- [ ] build
- [ ] smoke local
- [ ] não aplicável

### Preview / homolog
- [ ] `predeploy:preview`
- [ ] smoke homolog
- [ ] não aplicável

### Evidência objetiva
Cole os resultados relevantes.

```txt
SMOKE_TRACK_VERSION=
STEP track:
tracking_session_persisted=
click_event_persisted=
attribution_result_persisted=
contract_blocked_track_no_orphan_writes=
contract_radar_not_silent_when_serving_has_data=
```

## Golden path
Se a PR toca tracking spine ou zona vermelha, marque obrigatoriamente:
- [ ] redirect com `tracking_id`
- [ ] `tracking_session` persistida
- [ ] `click_event` persistido
- [ ] `order.external_order_id = trk:{tracking_id}`
- [ ] `attribution_result` persistido
- [ ] sem orphan writes
- [ ] `/api/radar` não silencioso com dado real

## Segurança operacional
- [ ] não misturei schema + rota + worker no mesmo passo
- [ ] não desabilitei o gate
- [ ] não relaxei o smoke para “fazer passar”
- [ ] não toquei em mais de 3 superfícies críticas
- [ ] não exposei secrets/logs sensíveis

## Riscos remanescentes
Liste o que ainda não foi provado ou o que pode regredir.

- 
- 
- 

## Rollback
Como reverter esta PR com segurança?

## Decisão do autor
- [ ] pronta para review
- [ ] pronta para preview
- [ ] NÃO pronta para merge
