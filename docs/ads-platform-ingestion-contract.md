# Contrato Operacional de Ingestão Auxiliar Ads (Meta/Google)

## 1) Objetivo do contrato

Definir um contrato operacional mínimo, conservador e sem alteração de schema para ingestão auxiliar de inventário e métricas de mídia usando tabelas existentes (`ads`, `ad_metrics_daily`, `sync_logs`, `sync_locks`), preservando a espinha canônica do Origem Ads.

## 2) Fronteira canônica

- Origem Ads controla: tracking, venda, atribuição e decisão.
  - Fluxo canônico: `tracking_links -> tracking_sessions/click_events -> orders -> attribution_results -> radar`.
- Meta/Google controlam apenas: inventário, status de conta/campanha e sinais de mídia.
  - Escopo auxiliar: spend, impressões, cliques, conversões reportadas pela plataforma, IDs externos e timestamps de ingestão.

### 2.1 Princípio multicanal de receita confirmada

- Esta fronteira **não** significa ignorar vendas fora do WhatsApp.
- Toda receita confirmada deve poder alimentar decisão, independentemente do canal: WhatsApp, checkout, e-commerce, CRM, ERP, venda manual ou webhook confiável.

### 2.2 Fonte transacional confirmada (canônica)

- Pedido/pagamento/evento recebido diretamente de: Shopify, WooCommerce, Stripe, ERP, CRM, webhook próprio, API `/api/sale` ou registro manual autenticado.
- Deve entrar no caminho canônico: `orders -> attribution_results -> radar/decision engine`.

### 2.3 Fonte reportada pela plataforma (auxiliar)

- Inclui: Meta Purchase value, Google conversion value, conversão modelada e eventos recebidos por pixel/CAPI/tag/offline conversion na plataforma Ads.
- Pode ser usada como sinal auxiliar de mídia.
- Não substitui pedido confirmado no Origem Ads.

## 3) Tabelas existentes reutilizadas

- `ads`: inventário interno de anúncios por tenant (com uso runtime já existente).
- `ad_metrics_daily`: série diária auxiliar de mídia por anúncio/data.
- `sync_logs`: trilha operacional de execução de sync (início/fim/erro/partial).
- `sync_locks`: lock por tenant/plataforma para evitar concorrência.
- `ad_spend_daily`: fallback legado somente leitura/compatibilidade (não primário).

## 4) Campos que plataformas podem escrever

### 4.1 `ads`

- Permitidos, com cautela:
  - `platform`
  - `name`, somente em registros claramente criados por sync e com prova de origem auditável.
  - `destination_url`, somente na criação futura de registro controlado por sync; nunca sobrescrever registros existentes.

Enquanto não existir campo de origem auditável, Meta/Google não devem atualizar `ads.name` nem `ads.destination_url` em registros existentes.

### 4.2 `ad_metrics_daily`

- Permitidos:
  - Chave de linha: `tenant_id`, `ad_id`, `date`
  - Contexto de mídia: `platform`, `campaign_id`, `external_ad_id`
  - Sinais de mídia: `spend`, `impressions`, `clicks`, `conversions`
  - Controle técnico: `ingested_at`, `updated_at`

### 4.3 `sync_logs`

- Permitidos:
  - `tenant_id`, `platform`, `account_id`
  - `started_at`, `finished_at`, `duration_ms`
  - `status` (`running|success|partial|error`)
  - `records_imported`
  - `error_message` sanitizada
  - `metadata` sanitizada

### 4.4 `sync_locks`

- Permitidos:
  - `tenant_id`, `platform`, `locked_at`

## 5) Campos que plataformas não podem escrever

### 5.1 Proibidos em `ads`

- `id`
- `tenant_id`

### 5.2 Proibidos em `ad_metrics_daily`

- `revenue`
- `sales_count`

### 5.3 Proibidos no domínio canônico

- Qualquer escrita em: `tracking_links`, `tracking_sessions`, `click_events`, `orders`, `attribution_results`, `radar`.
- Qualquer lógica que trate conversão de plataforma como venda canônica.

### 5.4 Regra atual sem migration para valor reportado

- Enquanto não existir campo separado e aprovado para `platform_reported_revenue`/`platform_reported_conversion_value`, Meta/Google não gravam valor reportado em `ad_metrics_daily.revenue`.
- Não improvisar valor reportado em `metadata` sem contrato explícito.
- Não armazenar payload bruto de plataforma em `metadata` sem contrato explícito.

## 6) Regra de idempotência/upsert recomendada

- `ad_metrics_daily`:
  - Upsert idempotente por `tenant_id + ad_id + date`.
  - Quando houver `external_ad_id`, manter consistência com `tenant_id + platform + external_ad_id + date`.
- `ads`:
  - Nunca substituir ID interno por ID externo.
  - IDs externos devem ficar em campos externos de contexto, como `external_ad_id` em métricas.

## 7) Regra de `sync_logs` / `sync_locks`

- Antes de iniciar sync por tenant/plataforma:
  - Criar lock em `sync_locks` para (`tenant_id`, `platform`).
- Durante o sync:
  - Registrar linha `running` em `sync_logs` com `started_at`.
- Ao finalizar:
  - Atualizar `sync_logs` para `success|partial|error` com `finished_at`, `duration_ms`, `records_imported` e erro sanitizado quando aplicável.
  - Liberar lock correspondente em `sync_locks`.
- Não executar sync concorrente para o mesmo (`tenant_id`, `platform`).

## 8) Regras especiais obrigatórias

- Não sobrescrever `ad_metrics_daily.revenue` nem `ad_metrics_daily.sales_count`.
- Tratar `ad_metrics_daily.conversions` como conversões reportadas de mídia/plataforma, nunca como venda canônica.
- `conversions` não equivale a `orders` e não alimenta `sales_count` automaticamente.
- Não sobrescrever `ads.name` por padrão.
  - Só atualizar `ads.name` em registros claramente criados por sync, com prova de origem auditável.
  - Se a prova de origem não existir: não atualizar `ads.name`.
- Não sobrescrever `ads.destination_url` em registros existentes.
- Não gravar token, refresh token, segredo, payload bruto sensível nem credenciais em `sync_logs.error_message` ou `sync_logs.metadata`.

## 9) Política de dupla contagem e promoção de valor

- Uma venda confirmada não pode ser somada cegamente a `conversion_value`/reporting de Meta/Google.
- Valores reportados só podem ser promovidos a receita confirmada se houver deduplicação e prova com identificador confiável (`order_id`, `transaction_id`, `event_id`, `provider_order_id` ou equivalente).
- Na ausência dessa prova, manter como sinal auxiliar.

## 10) Regra de apresentação futura

- Receita confirmada deve ser rotulada como **receita confirmada**.
- Receita/valor reportado por Meta/Google deve ser rotulada como **reportado pela plataforma**.
- Nunca apresentar valor reportado como venda confirmada.

## 11) Primeira implementação futura recomendada

- Fase 1: Meta primeiro (fonte externa já operacional para leitura de contas).
- Fase 2: Google somente após aprovação do Developer Token (conta de produção).
- Enquanto o token Google estiver em nível "Conta de teste", manter Google fora da execução de ingestão real.

## 12) Fora de escopo explícito

- Criação de schema/tabela nova.
- Alteração de migrations.
- Implementação de sync neste momento.
- Mudança em tracking, atribuição, radar, preview, paywall, dashboard.
- Uso de `ad_platform_exports` como executor de ingestão.
- Qualquer alteração de regra canônica de venda/atribuição.
- SQL, refactor amplo ou implementação de código de ingestão nesta etapa.