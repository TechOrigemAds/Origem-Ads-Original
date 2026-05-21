# TEMPLATE_QA — Checklist conservador para templates n8n (Origem Ads)

Objetivo: revisar templates n8n antes de publicação para impedir envio acidental de venda real, vazamento de token, quebra do contrato canônico e bypass do tracking spine.

## 1) Segurança do contrato

Marcar REPROVADO se qualquer item abaixo falhar.

- [ ] Não envia `tenant_id` no payload nem em headers/query.
- [ ] Não usa `OA-XXXXX` como `tracking_id`.
- [ ] Não gera `tracking_id` fake/sintético no n8n.
- [ ] `tracking_id` vem de clique real rastreável (fonte operacional real).
- [ ] `external_order_id` é estável, único e auditável no sistema de origem.
- [ ] Não usa `Date.now()`/timestamp puro como `external_order_id` em produção.

## 2) Segurança de token

Marcar REPROVADO se qualquer item abaixo falhar.

- [ ] Não há token real hardcoded no JSON exportado.
- [ ] Usa placeholder `\<ORIGEM_ADS_SOURCE_TOKEN\>` no template.
- [ ] Recomenda uso de credencial/variável secreta no n8n.
- [ ] Workflow não deve ser exportado com token preenchido.

## 3) Segurança de execução

Marcar REPROVADO se qualquer item abaixo falhar.

- [ ] Fluxo conectado por padrão é somente validate-only.
- [ ] Node de venda real está desativado ou desconectado por padrão.
- [ ] Venda real só pode ser conectada/ativada após validação manual explícita.
- [ ] Importar template não pode disparar venda real.

## 4) Endpoints canônicos

Marcar REPROVADO se qualquer item abaixo falhar.

- [ ] Validate-only usa `POST /api/webhooks/sale/validate?provider=custom`.
- [ ] Venda real usa `POST /api/webhooks/sale?provider=custom`.
- [ ] Não usa endpoint alternativo para esses dois propósitos.

## 5) Observabilidade mínima

Marcar REPROVADO se qualquer item abaixo falhar.

- [ ] Registra status HTTP de retorno.
- [ ] Registra `external_order_id` enviado.
- [ ] Registra erro retornado (corpo/mensagem) quando houver falha.
- [ ] Trata e documenta cenários `400`, `401`, `403`, `404`.

## 6) Proibições de escopo

Marcar REPROVADO se qualquer item abaixo falhar.

- [ ] n8n não calcula atribuição.
- [ ] n8n não alimenta Radar diretamente.
- [ ] n8n não escreve no Supabase.
- [ ] n8n não é fonte de verdade de tracking, receita ou serving.

## 7) Critérios de reprovação imediata

Reprovar o template se encontrar qualquer item abaixo:

- [ ] Venda real conectada por padrão.
- [ ] Token real embutido no JSON.
- [ ] `tenant_id` enviado pelo template.
- [ ] Uso de `OA-XXXXX`.
- [ ] Tracking fake/sintético.
- [ ] `external_order_id` com timestamp puro.
- [ ] Promessa de "Radar imediato" como garantia operacional.

## 8) Procedimento de QA (execução obrigatória)

1. Rodar `git status --short` antes.
2. Revisar README e template JSON.
3. Aplicar checklist completo acima.
4. Rodar `git diff --check`.
5. Rodar `git diff --name-only`.
6. Rodar `git status --short` depois.

## 9) Critério de aprovação deste passo

A revisão só pode ser APROVADA quando:

- [ ] Apenas `docs/integrations/n8n/TEMPLATE_QA.md` foi criado/alterado.
- [ ] Nenhum runtime/backend/webhook/schema/dashboard foi alterado.
- [ ] Checklist cobriu contrato, token, execução, endpoints, observabilidade e reprovação.
- [ ] `git diff --check` terminou sem erro.

## 10) Regra de saída

- Se qualquer validação falhar: estado final `REPROVADO`, informando comando, erro, impacto e próximo passo mínimo.
- Se qualquer validação não puder ser executada: não declarar `APROVADO` sem ressalvas; reportar comando não executado, motivo, impacto e próximo passo para validar.
