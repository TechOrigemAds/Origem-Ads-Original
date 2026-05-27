# Checkpoint de Estado — Origem Ads — 2026-05-26

> **Modo Bigode.** Este documento congela o estado consolidado do repositório em 2026-05-26.
> Ele NÃO substitui blueprints anteriores — complementa e prioriza.
> Não alterar código, migrations, billing, tracking, gates ou env com base neste documento.
> Qualquer reativação de frente encerrada exige nova evidência real.

---

## 1. Resumo Executivo

Origem Ads é um sistema de decisão para anúncios online — não um dashboard genérico de métricas.
O tracking spine está provado de ponta a ponta com dados reais.
Billing/paywall está validado com Stripe.
Webhook de venda universal (incluindo Shopify) passou todos os smokes.
Sales sources com token de autenticação estão aprovados com ressalvas conhecidas.
Validate connection está aprovado com ressalvas.
Manual spend writer está consolidado.
Frente de Ads Platform Inventory (Meta/Google) está encerrada para pré-lançamento.

**Próximo foco:** produto/ativação — não infraestrutura.

---

## 2. Produto Consolidado

- Origem Ads **não** é dashboard genérico.
- Origem Ads **é** sistema de decisão para anúncios online.
- Promessa central: mostrar quais anúncios/origens trazem clientes, vendas e lucro — e quais queimam dinheiro.
- Decisões principais que o produto entrega: **Pausar / Ajustar / Escalar**.
- Conexão canônica: anúncio → origem/link → clique → conversa/pedido → venda confirmada → atribuição → radar/decisão.
- Meta/Google são **apoio** (inventário, spend, sinais auxiliares) — não são fonte canônica de receita, atribuição ou decisão.
- Receita confirmada entra sempre por caminho canônico.

---

## 3. Jornada Oficial Consolidada

```
Landing → Auth → /dashboard/tracking-links/new → /preview → /paywall → /dashboard/radar
```

| Rota | Papel |
|---|---|
| `/` | Landing pública |
| `/pricing` | Superfície pública/comercial de apoio e captura de intenção — **não é etapa canônica** |
| `/login` / `/signup` | Auth (compromisso leve, não cobra) |
| `/dashboard/tracking-links/new` | **Ativação principal** |
| `/dashboard/tracking-links` | Biblioteca de links rastreados |
| `/preview` | **Primeira prova de valor** |
| `/paywall` | **Monetização oficial** |
| `/dashboard/radar` | **Tela principal de valor pós-pagamento** |
| `/connect-ads` | Apoio opcional, não ponto de partida |
| `/help` | Ajuda e suporte |

**Regra de navegação:** nenhuma nova rota entra sem responder a qual etapa da jornada pertence, qual rota substitui, e se aproxima ou afasta da jornada oficial.

---

## 4. Núcleo Canônico e Contratos Invioláveis

### 4.1 Tracking Spine — Golden Path

```
tracking_link
→ tracking_session
→ click_event
→ identity_edge / conversation_event
→ order
→ attribution_result
→ /api/radar
→ dashboard
```

**Regras absolutas:**
- Nada está "feito" até esta cadeia funcionar com dados reais.
- Não criar fonte paralela de verdade para tracking, attribution ou revenue.
- Tudo novo deve escrever neste núcleo ou derivar dele.
- `tenant_id` nunca vem do cliente — sempre resolvido no backend.

### 4.2 Tabelas Canônicas

| Tabela | Status |
|---|---|
| `tracking_links` | CANÔNICO |
| `click_events` | CANÔNICO |
| `conversation_events` | CANÔNICO |
| `orders` | CANÔNICO — fonte única de revenue |
| `identity_edges` | CANÔNICO — nunca expor direto |
| `attribution_results` | CANÔNICO — contrato único de atribuição |
| `tenant_capabilities` | CANÔNICO — feature flags/plano, sempre server-side |
| `tracking_sessions` | SUPORTE — contexto de sessão, nunca usar como truth |
| `tracking_events` | LEGADO — congelar |
| `sales` | LEGADO — reconciliação apenas |
| `ad_profit_radar` | SERVING — leitura do Radar pela UI |
| `dashboard_metrics_cache` | SUPORTE — cache de serving |

### 4.3 Supabase Clients

- `lib/supabase/server.ts` — SSR, cookie-based, server components e API routes
- `lib/supabase.ts` — browser client, RLS enforced
- `lib/supabase-admin.ts` — service role, bypasses RLS, **server-only**

---

## 5. Conquistas Consolidadas — NÃO REABRIR

### 5.1 BILLING_CHECKOUT_WEBHOOK_SUBSCRIPTION_FLOW: **PASS**
- Fluxo: `/paywall` → Stripe Checkout → webhook Stripe → `public.stripe_webhook_events` → `public.subscriptions` → tenant com plano ativo → `/dashboard` liberado
- Eventos recebidos e gravados: `checkout.session.completed`, `invoice.payment_succeeded`, `customer.subscription.created`
- Subscription ativa gravada; tenant reconhecido com plano; gate liberou dashboard
- **Não mexer em Stripe sem nova evidência de falha**

### 5.2 PAYWALL_TO_DASHBOARD_GATE: **PASS**
- Gate server-side (`tenant_capabilities`) funcionando corretamente
- Fluxo de preview → bloqueio → paywall → billing → desbloqueio validado

### 5.3 WEBHOOK_SALE_UNIVERSAL: **APROVADO**

Resultados do smoke (`npm run smoke:webhook-sale`):

```
PASS=22  FAIL=0  SKIPPED_ENV=5  NOT_EXECUTED=0  BLOCKERS=0  WARNINGS=5
tracking_spine=PASS
```

Checks aprovados:
- `invalid_missing_tracking_id`: PASS
- `invalid_missing_currency`: PASS
- `invalid_missing_provider_order_id`: PASS
- `valid_webhook_sale_accepted`: PASS
- `tracking_event_persisted`: PASS
- `canonical_order_persisted`: PASS
- `webhook_sale_idempotent`: PASS
- `attribution_result_persisted`: PASS
- `radar_not_silent`: PASS
- `shopify_valid_hmac_with_tracking_id`: PASS
- `shopify_duplicate_idempotent`: PASS
- `shopify_missing_tracking_id_no_order`: PASS
- `shopify_invalid_hmac_no_writes`: PASS
- `shopify_invalid_money_detected`: PASS

Fluxo canônico confirmado: `/api/webhooks/sale` → `tracking_events` → `orders` → `attribution_results` → radar
**Não mexer mais nessa frente sem nova falha real**

### 5.4 MANUAL_SPEND_CANONICAL_FLOW: **PASS**
- `tenant_id` não vem do cliente
- `ad_id` compatível com `public.ads`
- `daily` promove 1 linha manual; `last_7d` promove 7 com soma exata
- spend não-manual não é sobrescrito
- mesmo link atualiza sem duplicar PK
- `tracking_links.metadata.investment` preservado
- schema/código permaneceram limpos

### 5.5 DATA_MOAT_V6 (Prompts 1–5): **CONSOLIDADO**
- Batch conversacional prioriza eventos não processados
- Trigger de inconsistência menos ruidoso
- Trigger de outcome sem acionamentos desnecessários
- Hardening final + QA crítico (A–G) executado
- Evidência: `docs/data_moat_v6_prompt5_report.md` + `docs/data_moat_v6_prompt5_final_result.json`

### 5.6 ATTRIBUTION_RUN_AUTH_FASE_B: **ENCERRADA**
- Commit: `85ff85f2978198bf17e7c9aa347e44f9b29dc590` (`fix: remove attribution run service role fallback`)
- `/api/attribution/run` não aceita mais Bearer `SUPABASE_SERVICE_ROLE_KEY` nem `x-service-role-key` como auth HTTP
- `ATTRIBUTION_RUN_SECRET` permanece como Bearer dedicado; Basic Auth e `tenantId` obrigatório foram preservados
- Validação segura em produção: sem auth → `401`; Bearer inválido → `401`; Bearer `ATTRIBUTION_RUN_SECRET` sem `tenantId` → `400` (`401 / 401 / 400`)
- `run_attribution_pipeline` não foi alterado; uso legítimo de `SUPABASE_SERVICE_ROLE_KEY` como admin interno foi preservado
- Frente encerrada com validação segura em produção; não deve ser reaberta sem nova falha real
- Este encerramento resolve C1 apenas; não resolve C3, I2, I6, RLS, callers externos fora do repo nem demais lacunas da auditoria de conexões

---

## 6. Aprovado com Ressalvas

### 6.1 SALES_SOURCES_FOUNDATION + PRODUCTION_RUNTIME

Status geral: **APROVADO COM RESSALVAS**

```
smoke:sales-sources-api:  PASS=15  FAIL=0  SKIPPED_ENV=0  BLOCKERS=0  WARNINGS=0
```

Aprovado:
- Preview validado; Production validado
- Migration aplicada; índice duplicado removido
- `SALES_SOURCE_SECRET_PEPPER` ativo
- API de sales sources funcionando
- Webhook com source token funcionando
- Tracking spine preservado
- Source token: valid/invalid/inactive/revoked/tenant-mismatch testados

Ressalvas conhecidas (não bloquear tudo por isso):
- `attribution_explanation` read smoke pode seguir em WARNING por 401 — se `tracking_spine=PASS`, não é bloqueador global
- Shopify env ausente é ressalva somente quando smoke universal completo não foi rerodado com env
- Auditoria de conexões/acessos permanece separada: tracking spine funcional/smoke aprovado não significa segurança de acessos/conexões sem ressalvas.

### 6.2 CONNECT_ADS_VALIDATE_CONNECTION

Status: **APROVADO COM RESSALVAS**

Aprovado:
- Endpoint `/api/webhooks/sale/validate` existe em produção
- payload válido retorna 200
- `tenant_id` vindo do cliente é ignorado
- token inválido → 401; tracking_id ausente → 400; tracking_id inexistente → 404
- tenant mismatch → 403; source inactive/revoked → 403
- `tracking_events` delta = 0; `orders` delta = 0
- Botão "Validar conexão" não envia venda real
- Sem write canônico; sem poluição de Radar

Ressalva: endpoint valida sem escrever — comportamento correto e intencional.

### 6.3 N8N REAL SALE — Venda via n8n

Status: **APROVADO COM RESSALVAS**

```
smoke:webhook-sale:          PASS=22  FAIL=0  SKIPPED_ENV=5  WARNINGS=5
smoke:webhook-sale-validate: PASS=11  FAIL=0  NOT_EXECUTED=0
tracking_spine=PASS
attribution_explanation=WARNING
```

Ressalvas conhecidas:
- `tracking_events.metadata.sale_value` ficou `0` na venda n8n específica (mapping de valor)
- `attribution_results` não apareceu para a venda n8n (investigar se frente for reaberta)
- WARNING de attribution_explanation já observado antes desta frente — não é regressão nova

---

## 7. Pendências Reais

Estas são ações que ainda precisam de atenção quando relevante:

1. **attribution_explanation 401** — investigar causa raiz se a frente for reaberta ou se impactar produto
2. **smoke:webhook-sale com envs Shopify completas** — reexecutar quando env de staging Shopify estiver configurada
3. **lint de worktrees temporários** — higienizar se `.claude/worktrees` contaminar lint local
4. **UX de /connect-ads** — melhorar sem retratá-la como ponto de entrada principal da jornada
5. **Ativação pós-dashboard** — fortalecer o caminho após o usuário pagar e entrar no radar
6. **Investimento manual no Radar** — garantir que `ad_metrics_daily` de spend manual apareça corretamente em `/dashboard/radar`
7. **sale_value no payload n8n** — corrigir mapeamento de `sale_value` em `tracking_events.metadata` para vendas via n8n
8. **Auditoria de conexões e acessos aprovada com ressalvas** — C1 encerrado na Attribution Run Auth Fase B; C2, C3, I2 e I6 seguem exigindo prompts separados antes de qualquer correção

---

## 8. Frentes Encerradas — NÃO REABRIR SEM EVIDÊNCIA

| Frente | Condição para reabrir |
|---|---|
| Stripe billing / paywall flow | Nova falha real no fluxo de checkout ou subscription |
| Webhook universal (sale) | Nova falha real no smoke ou produção |
| Core tracking spine | Regressão confirmada com dados reais |
| Sales source token foundation | Falha real em autenticação ou persistência |
| Validate connection | Mudança de contrato ou falha real |
| Attribution Run Auth Fase B | Nova falha real em auth HTTP de `/api/attribution/run` |
| Manual spend writer | Novo requisito de campo ou falha de escrita |
| Ads dry-run read-only (Meta/Google) | Conta Meta com tráfego real + cliente beta conectado + necessidade explícita de spend no Radar |
| Google Ads sync | Developer Token liberado + necessidade explícita |
| Reescrita ampla de blueprint antigo | — |
| Refactor em tracking / billing / gates | — |
| Disconnect Meta/Google | Se já confirmado, não reabrir |

**Condições para reabrir Ads Platform Inventory:**
- Conta Meta com tráfego real
- Cliente beta conectado
- Google Developer Token liberado
- Necessidade explícita de spend no Radar
- Aprovação explícita de writer controlado

---

## 9. Próximo Foco Recomendado

Sair de infraestrutura consolidada. Voltar para **produto/ativação**:

```
/dashboard
→ /dashboard/tracking-links/new  (criar primeira origem)
→ /preview                        (primeira prova de valor)
→ /paywall                        (monetização)
→ /dashboard/radar                (decisão)
```

Prioridades de produto:
1. Fortalecer ativação: usuário autenticado cria primeiro link, vê primeira leitura no preview
2. Garantir que Radar mostre investimento manual canônico
3. Melhorar UX de `/connect-ads` como apoio opcional
4. Fortalecer a experiência pós-pagamento (o que o usuário vê e faz após entrar no radar)

---

## 10. Scripts e Validações Citadas

```bash
# Tracking
npm run smoke:tracking-spine
npm run gate:tracking-spine:local
npm run gate:tracking-spine:homolog
npm run gate:tracking-attribution:canonical

# Webhook de venda
npm run smoke:webhook-sale
npm run smoke:webhook-sale-validate

# Sales sources
npm run smoke:sales-sources-api
npm run smoke:verify-sales-source-token

# Receipt
npm run smoke:receipt-minimal
npm run smoke:receipt-radar-e2e

# Preview flow
npm run smoke:preview-flow
npm run audit:preview-flow

# Pre-deploy gates (obrigatórios antes de deploy)
npm run predeploy:preview
npm run predeploy:prod

# Deploy
npm run deploy:preview
npm run deploy:prod
```

---

## 11. Riscos Remanescentes

| Risco | Severidade | Ação |
|---|---|---|
| `attribution_explanation` retornando 401 no smoke | Baixa — não é bloqueador se tracking_spine=PASS | Investigar quando frente for reaberta |
| `sale_value=0` em venda n8n | Média — mapping de valor incorreto | Corrigir quando n8n for priorizado |
| `attribution_results` ausente para venda n8n | Média | Investigar com dados reais quando frente for reaberta |
| `state_feature_inconsistency` em cenários limite | Baixa — hardening aplicado, ruído reduzido | Monitorar em produção |
| `norm.conversation_state` com `FOR ALL authenticated` | Baixa — legado de compatibilidade | Avaliar impacto antes de restringir |
| Shopify env ausente no smoke | Nenhuma em produção | Configurar em staging quando necessário |
| Lint de `.claude/worktrees` contaminando CI | Baixa | Higienizar se aparecer |

---

## 12. Referências de Documentação Existente

| Documento | Conteúdo |
|---|---|
| `docs/product-constitution.md` | Tese, jornada oficial, centros do produto |
| `docs/mvp-canonical-contracts.md` | Matriz de tabelas canônicas, regras de ouro |
| `docs/tracking-spine-gate.md` | Comandos do gate de regressão |
| `docs/TRACKING_POLICY.md` | Política de tracking |
| `docs/canonical-tracking-attribution-contract.md` | Contrato de tracking e atribuição |
| `docs/attribution-revenue-canonical-contract.md` | Contrato de receita canônica |
| `docs/webhook-sale-contract.md` | Contrato do webhook universal |
| `docs/webhook-sale-shopify-smoke-pass-2026-05-06.md` | Evidência smoke Shopify PASS |
| `docs/sales-sources-runtime-contract.md` | Contrato runtime de sales sources |
| `docs/ads-platform-ingestion-contract.md` | Contrato de ingestão auxiliar Meta/Google |
| `docs/preview-flow-golden-path.md` | Golden path do preview flow |
| `docs/origem-ads-defensive-opflow-skill.md` | Skill defensiva de opflow |
| `docs/data_moat_v6_prompt5_report.md` | Relatório final hardening Data Moat v6 |
| `docs/integrations/n8n/N8N_REAL_SALE_QA_REPORT.md` | QA venda real via n8n |
| `CLAUDE.md` | Instruções canônicas para Claude Code |
| `AGENTS.md` | Contrato operacional dos agentes |

---

*Checkpoint gerado em 2026-05-26. Próxima revisão: quando nova frente for aberta ou novo smoke relevante for executado.*
