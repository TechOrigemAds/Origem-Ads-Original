# WhatsApp Sale Candidate Persistence Discovery

Estado: W2C-1 Discovery / Mapeamento Estrito.
Classificacao: SENSIVEL.

Esta fase nao implementa persistencia, nao cria schema, nao altera runtime, nao cria writer e nao toca webhook. O objetivo e decidir o menor caminho seguro para uma futura persistencia de `WhatsappSaleCandidateDecision` produzido pelo shadow runtime, preservando que candidate nao e receipt, order, attribution, revenue nem Radar.

## 1. Resumo da decisao

Recomendacao principal: CRIAR TABELA DEDICADA.

Razao tecnica: o decision/dry-run object ja possui semantica propria (`candidate_created`, `candidate_duplicate`, `candidate_rejected`, `candidate_blocked`, `candidate_review_required`) e flags explicitas no-write. Reutilizar estruturas existentes mistura raw inbound, fila operacional, log ou sale event com lifecycle de candidate. Uma tabela dedicada permite contrato proprio de tenant, idempotencia, review/auditoria e PII minima sem contaminar `tracking_events`, `orders`, `attribution_results` ou Radar.

Razao de produto: candidate e hipotese operacional para auditoria/review futura. Ele precisa ser consultavel sem parecer venda confirmada e sem liberar revenue, attribution ou dashboard. Um storage dedicado torna visivel que o dado e candidato e preserva o funil oficial ate `writeReceiptCore` somente quando houver promocao futura explicitamente autorizada.

Proxima fase recomendada: W2C-2 -- Sale Candidate Persistence Contract + Minimal Schema.

Escopo maximo futuro: 1 migration + 1 contrato/tipo/documento + 1 smoke de schema, somente se indispensavel. Ainda sem webhook runtime write, receipt write, order write, attribution, Radar ou UI.

## 2. Pre-check executado

Comando:

```bash
git status --short
```

Achado: sem output. Worktree inicial limpo.

Comando:

```bash
git log --oneline -7
```

Achado:

```text
2733da0 test(whatsapp): add sale candidate shadow http smoke
d0b5d11 docs(whatsapp): map sale candidate shadow http smoke
8cd3157 feat(whatsapp): pass duplicate signal to sale candidate shadow safely
6e94221 docs(whatsapp): map sale candidate persist result association
7378cc9 fix(whatsapp): keep sale candidate shadow message association coherent
fe6605f feat(whatsapp): run sale candidate dry-run shadow in webhook
513d79d refactor(whatsapp): compute parser signal before receipt write gate
```

Impacto: W2B-2M esta commitada e a fase pode executar discovery docs-only.

## 3. Fontes mapeadas

Runtime e helpers:

- `app/api/webhooks/whatsapp/route.ts`: valida HMAC, rejeita tenant publico, resolve tenant por mapping, persiste inbound opcional, roda shadow dry-run em memoria, avalia write gate e so chama `writeReceiptCore` quando gate esta on e parser tem venda elegivel.
- `lib/origem-assistant/buildWhatsappSaleCandidateDecision.ts`: define estados, reason codes, evidence level, safe evidence, idempotency key e flags no-write.
- `lib/origem-assistant/buildWhatsappSaleCandidateDryRun.ts`: adapta o decision para `mode: "dry_run"` com `acceptedForWrite: false` e `touched*` false.
- `lib/origem-assistant/buildWhatsappSaleCandidateDryRunInput.ts`: transporta contexto tenant, inbound message, parsed signal, duplicate signal e safety.
- `lib/origem-assistant/persistWhatsappInboundEvent.ts`: escreve apenas `whatsapp_inbound_events` quando `WHATSAPP_INBOUND_WRITE_ENABLED === "true"` e trata duplicate `23505`.
- `lib/origem-assistant/resolveWhatsappTenant.ts`: resolve `tenantId`, `mappingId` e `salesSourceId` por `whatsapp_phone_number_mappings` + `sales_sources`.
- `lib/receipt/writeReceiptCore.ts`: caminho canonico futuro de promocao para venda real, escrevendo `tracking_events`, `orders` via `writeCanonicalOrder` e `enqueue_decision_job`.

Migrations e objetos:

- `supabase/migrations/20260602155606_create_whatsapp_phone_number_mappings.sql`: mapping WhatsApp tenant-scoped, unique active `phone_number_id`, trigger de consistencia com `sales_sources`, RLS force e service role.
- `supabase/migrations/20260614020500_create_whatsapp_inbound_events.sql`: raw inbound WhatsApp, FKs para tenant/source/mapping, unique `(phone_number_id, provider_message_id)`, trigger de consistencia, RLS force e service role.
- `supabase/migrations/20260304051000_origem_ads_tracking_v2_adaptation.sql`: `tracking_events` event stream com `event_type` incluindo `sale`, `public.decision_jobs` inicial.
- `supabase/migrations/20260304073000_origem_ads_stability_event_driven_hardening.sql`: `integration_logs`, unique sale event em `tracking_events`, normalizacao `tracking_events -> sales`, `run_decision_pipeline`.
- `supabase/migrations/20260605182004_decision_jobs_source_event_id.sql`: `internal.decision_jobs.source_event_id`, unique de jobs ativos por tenant/source event e RPC `enqueue_decision_job`.
- `supabase/migrations/20260311180000_data_moat_v6_review_queue_prompt4.sql`: `serve.review_queue` existe, mas e Data Moat/review geral, nao integrado ao fluxo WhatsApp candidate.
- `supabase/migrations/20260306120000_create_tracking_spine_minima.sql`, `20260306122000_create_attribution_results.sql`, `20260323170000_serving_layer_radar_contract_alignment.sql` e posteriores: `orders`, `attribution_results` e `ad_profit_radar` permanecem cadeia canonica/serving, nao storage de candidate.

Tipos Supabase gerados: nao encontrados por `rg --files supabase | rg "types|database|generated"`.

## 4. Shape atual do decision/dry-run object

Campos e classificacao:

| Dado | Evidencia | Classificacao | Persistencia futura |
|---|---|---|---|
| `state` | `buildWhatsappSaleCandidateDecision.ts:4-8` | necessario para lifecycle | OBRIGATORIO como `candidate_status` |
| `reasonCode` | `buildWhatsappSaleCandidateDecision.ts:18-32` | necessario para auditoria | OBRIGATORIO |
| `evidenceLevel` | `buildWhatsappSaleCandidateDecision.ts:10-15` | necessario para auditoria/review | OBRIGATORIO |
| `tenantId` | `safeEvidence`; resolver server-side | necessario para tenant/RLS | OBRIGATORIO |
| `mappingId` | `safeEvidence`; resolver server-side | necessario para tenant/idempotencia | OBRIGATORIO |
| `salesSourceId` | `safeEvidence`; resolver server-side | necessario para auditoria/source | OBRIGATORIO |
| `phoneNumberId` | webhook/resolver/inbound | necessario para auditoria, PII tecnica | OPCIONAL no candidate se `mapping_id` suficiente; evitar como chave primaria futura |
| `businessAccountId` | mapping/webhook | auditoria/source | OPCIONAL |
| `providerMessageId` | decision/inbound | necessario para idempotencia | OBRIGATORIO |
| `messageId` | alias/fallback para provider id | derivavel/compat | DERIVAVEL ou opcional apenas se distinto |
| `messageType` | inbound | auditoria | OPCIONAL |
| `shortRef` | parser signal | review/promocao futura | OPCIONAL |
| `trackingId` | parser signal | review/promocao futura | OPCIONAL, mas validacao tenant deve ocorrer antes de qualquer promocao |
| `amount` | parser signal | review futura | OPCIONAL; nao e revenue confirmado |
| `currency` | parser signal, BRL only | review futura | OPCIONAL |
| `parserStatus` | decision/dry-run | auditoria | OBRIGATORIO ou DERIVAVEL de reason; recomendado OBRIGATORIO se persistir parser signal |
| `parserAction` | decision/dry-run | auditoria | OPCIONAL |
| `parserReason` | decision/dry-run | auditoria | OPCIONAL |
| `payloadDigest` | safe evidence accepts safe digest; inbound schema has column | auditoria/idempotency conflict se disponivel | OPCIONAL |
| `fromPhoneHash` | safe evidence accepts safe digest; inbound schema has column | PII sensivel mitigada | OPCIONAL, evitar ate runtime comprovar populacao |
| `receivedAt` | inbound/message | auditoria | OPCIONAL |
| `messageTextExcerpt` | decision builds 32-char excerpt | PII sensivel | EVITAR; opcional somente com limite aprovado |
| `messageTextHash` | decision hashes text | auditoria sem texto | OPCIONAL |
| `idempotencyKey` | `tenantId:mappingId:providerMessageId` | necessario para idempotencia | OBRIGATORIO ou DERIVAVEL por unique expression |
| no-write flags | `saleConfirmed=false`, `canWrite* = false`; dry-run `touched* = false` | contrato de isolamento | DERIVAVEL/constante; nao precisa duplicar como colunas exceto em smoke |
| raw payload / full conversation / full phone | forbidden keys in decision and inbound helper | PII/proibido | PROIBIDO persistir no candidate |

Nao inventar campos de score, AI confidence, review UI, worker state ou Radar metadata nesta fase.

## 5. Tenant authority

Fonte server-side exata:

1. `app/api/webhooks/whatsapp/route.ts` extrai `metadata.phone_number_id` e `entry[0].id` como `businessAccountId`.
2. A rota rejeita qualquer chave publica `tenant_id`, `tenantid` ou `x-tenant-id` em qualquer nivel antes de resolver tenant.
3. `resolveWhatsappTenant(...)` le `whatsapp_phone_number_mappings` por `phone_number_id`, `status = "active"`, exige no maximo uma mapping ativa e valida `business_account_id` quando o mapping tem valor.
4. O mesmo helper le `sales_sources`, exige `status = "active"`, `provider = "whatsapp_assistant"` e `salesSource.tenant_id === mapping.tenant_id`.
5. A migration de mapping adiciona FK de `tenant_id` e `sales_source_id` e trigger `whatsapp_phone_number_mappings_assert_sales_source_tenant`.
6. A migration de inbound adiciona FKs para tenant/source/mapping e trigger `whatsapp_inbound_events_assert_mapping_source_consistency`, checando tenant, source, mapping, phone number, business account, provider e status.

`tenant_id` publico nao pode definir candidate. Se uma futura persistencia aceitar `tenant_id` vindo de payload, body, query, header publico ou candidate enviado pelo cliente, a arquitetura deve ser REPROVADA.

Constraints/FKs futuras recomendadas conceitualmente para tabela dedicada:

- `tenant_id` FK para `public.tenants(id)`.
- `mapping_id` FK para `public.whatsapp_phone_number_mappings(id)`.
- `sales_source_id` FK para `public.sales_sources(id)`.
- trigger ou constraint equivalente a inbound para garantir `mapping_id`, `tenant_id`, `sales_source_id`, `phone_number_id` e `business_account_id` coerentes quando esses campos existirem.
- RLS enable + force; insert publico proibido; service role write; leitura autenticada futura somente por tenant e somente se houver review scope aprovado.

## 6. Chave idempotente recomendada

Chave recomendada unica:

```text
tenant_id + mapping_id + provider_message_id
```

Evidencia:

- Decision runtime ja deriva `idempotencyKey` como `${tenantId}:${mappingId}:${providerMessageId}` quando os tres existem.
- `scripts/test-whatsapp-sale-candidate-decision.ts` valida explicitamente `idempotency_key_is_tenant_mapping_provider_message` e que a chave nao inclui `phoneNumberId` nem texto da mensagem.
- `persistWhatsappInboundEvent` exige `providerMessageId` e trata ausencia como `whatsapp_inbound_provider_message_id_missing`.
- `whatsapp_inbound_events` usa unique `(phone_number_id, provider_message_id)`, provando replay key por mensagem Meta no inbound, mas sem explicitar tenant/mapping na chave candidate.
- `whatsapp_phone_number_mappings` tem unique active `phone_number_id`, mas essa unicidade e estado atual de mapping, nao substitui uma chave auditavel por tenant/mapping para candidate historico.

Perguntas obrigatorias:

- `provider_message_id` e obrigatorio no runtime atual? Para persist inbound, sim: helper retorna skipped se ausente; no decision, ausencia gera `candidate_rejected` com `candidate_missing_provider_message_id`.
- O que acontece quando estiver ausente? Candidate pode existir em memoria como rejected sem idempotencyKey, mas persistencia futura nao deve criar candidate sem `provider_message_id`; se for necessario registrar rejected sem provider id, deve ser fase separada e sem chave de promocao.
- Meta pode reenviar o mesmo evento? O inbound ja trata duplicate `23505`, o que indica contrato de replay por provider message.
- Retry HTTP repete o mesmo provider message? Inferido pelo contrato de duplicate existente: mesma mensagem reprocessada deve bater na mesma chave.
- Duas mensagens da mesma conversa possuem IDs diferentes? O webhook itera `messages[]` e extrai `message.id` por mensagem; a chave deve ser por mensagem, nao por conversa.
- Payload multi-message contem um provider message ID por mensagem? `getInboundMessages` empilha apenas mensagens com `message.id` e `message.type` nao vazios.
- Existe risco de colisao entre tenants? Sim se usar apenas provider id ou phone id isolado; `tenant_id + mapping_id + provider_message_id` reduz o risco e torna a auditoria explicita.
- Mapping faz parte da identidade necessaria? Sim, porque tenant/source/phone sao resolvidos por mapping server-side e mapping e o escopo operacional do WhatsApp.
- Ja existe unique constraint relacionada? Sim no inbound por `(phone_number_id, provider_message_id)`, mas nao existe unique de candidate.

## 7. Estruturas existentes avaliadas

### A. `whatsapp_inbound_events`

Semantica: raw inbound/audit minimo de mensagem WhatsApp, nao lifecycle de candidate.

Evidencia: migration cria colunas `tenant_id`, `sales_source_id`, `mapping_id`, `phone_number_id`, `provider_message_id`, `from_phone_hash`, `message_type`, `message_text`, `payload_digest`, timestamps, unique `(phone_number_id, provider_message_id)`, trigger de consistencia, RLS force e acesso service role.

Resposta:

- Contem `provider_message_id`: sim.
- Possui idempotencia: sim, por `(phone_number_id, provider_message_id)`.
- Contem mapping/tenant: sim.
- E append-only? Nao comprovado por constraint; grant service role inclui update/delete.
- Possui PII? Sim, `message_text` pode conter conversa integral; `from_phone_hash` e hash, mas runtime atual nao comprova populacao.
- Retencao atual: RETENCAO NAO COMPROVADA.
- Adicionar candidate ali quebraria separacao semantica? Sim, misturaria raw inbound com lifecycle/decision.
- Adicionar metadata derivada criaria acoplamento indevido? Sim, parser/candidate ficaria acoplado ao raw log de entrada.
- Pode ser referencia do candidate? Sim. `inbound_event_id` deve ser referencia opcional/preferida quando inserted; em duplicate sem id retornado, a proxima fase precisa decidir lookup ou ausencia.

Decisao: nao reutilizar como storage de candidate; usar como referencia.

### B. `tracking_events`

Semantica: event stream de tracking/pixel/analises e tambem sale event no caminho de receipt/order.

Evidencia: migration restringe `event_type` a `click`, `view`, `lead`, `sale`, `page_view`, `checkout_view`, `add_to_cart`; `writeReceiptCore` insere `event_type: "sale"` com revenue; `normalize_pending_sale_events` consome `tracking_events` sale e escreve `sales`; docs canonicos classificam `tracking_events` como legado/congelar ou parte do caminho de sale.

Resposta:

- Candidate nao confirmado poderia entrar ali? Nao com seguranca.
- Poderia parecer venda real? Sim, especialmente se `event_type="sale"` ou metadata/revenue estiverem presentes.
- Algum writer/decision job deriva de `tracking_events`? Sim, normalizacao de sale events e pipeline downstream.
- Poderia contaminar analytics, receipt/order ou gerar falso sinal downstream? Sim.

Decisao: REJEITAR `tracking_events` como storage de candidate.

### C. `internal.decision_jobs`

Semantica: fila operacional tenant-level/source-event para rodar pipeline de decisao/normalizacao, nao source of truth.

Evidencia: migrations movem `decision_jobs` para schema `internal`, grants service role, criam RPC `enqueue_decision_job`, unique de jobs ativos por tenant/source event; `writeReceiptCore` chama `enqueue_decision_job` depois de `tracking_events` + `orders`.

Resposta:

- E fila operacional? Sim.
- E source of truth? Nao.
- Exige receipt/order existente? A RPC aceita tenant/source event, mas uso canonico atual ocorre depois de receipt/order.
- Candidate poderia existir ali sem mudar semantica? Nao: transformaria candidate em job/trigger operacional.
- Inserir candidate poderia disparar processamento? Sim, pelo worker/pipeline de decision jobs.
- Retries da fila sao compativeis? Compatibilidade com queue nao significa lifecycle de candidate.
- Lifecycle de candidate pertence a fila? Nao.

Decisao: nao reutilizar.

### D. `integration_logs`

Semantica: log estruturado de integracao/observabilidade.

Evidencia: migration cria `provider`, `level`, `message`, `payload`, `created_at`, RLS force e grant `select, insert` para service role; rotas de control-room leem/prune logs.

Resposta:

- Log e fonte de verdade? Nao.
- Possui lifecycle de candidate? Nao.
- Possui idempotencia? Nao encontrada.
- Pode ser atualizado? Grant service role e `select, insert`; nao ha lifecycle update aprovado.
- Retencao compativel? Nao comprovada; docs de audit mencionam prune ate 3650 dias para logs, mas nao contrato de candidate.
- Serve para review? Nao como storage canonico; no maximo observabilidade.

Decisao: nao reutilizar.

### E. Candidate/review existente

Objeto equivalente candidate: nao encontrado. Foram encontrados estados runtime em memoria e docs que dizem nao haver `sale_candidates`.

Review queue encontrada: `serve.review_queue` em Data Moat migrations, com `status in ('open','resolved')`, `dedupe_key`, enqueue/resolve e RLS. Uso atual ligado a Data Moat/review geral, nao ao fluxo WhatsApp candidate. Reutilizar exigiria acoplar candidate WhatsApp a uma fila operacional distinta e nao comprova writer/reader WhatsApp.

Decisao: nao reutilizar como candidate storage. Pode informar desenhos futuros de review, mas nao e a recomendacao para persistir candidate.

## 8. Tabela dedicada: contrato conceitual minimo

Nome conceitual: `public.whatsapp_sale_candidates`.

Nao e schema. Nao criar nesta fase.

| Campo | Classificacao | Justificativa |
|---|---|---|
| `id` | OBRIGATORIO | identidade tecnica/auditoria |
| `tenant_id` | OBRIGATORIO | RLS, tenant authority server-side |
| `mapping_id` | OBRIGATORIO | escopo WhatsApp resolvido server-side e idempotencia |
| `sales_source_id` | OBRIGATORIO | source auditavel e consistencia com mapping |
| `provider_message_id` | OBRIGATORIO | replay/idempotencia por mensagem |
| `inbound_event_id` | OPCIONAL | referencia ao raw inbound quando insert retornou id; evita duplicar raw/texto |
| `candidate_status` | OBRIGATORIO | lifecycle do candidate |
| `decision_code` | OBRIGATORIO | reason code auditavel |
| `evidence_level` | OBRIGATORIO | separa weak/structured/blocked sem revenue |
| `parser_signal` | OPCIONAL | pode ser normalizado em colunas ou json controlado; nao raw payload |
| `duplicate_signal` | OPCIONAL | necessario se duplicate for lifecycle persistido |
| `idempotency_key` | DERIVAVEL ou OBRIGATORIO | pode ser coluna gerada/text ou unique composto; evitar texto com PII |
| `source` | OBRIGATORIO | `whatsapp_shadow` ou equivalente aprovado, para nao confundir com receipt/order |
| `created_at` | OBRIGATORIO | auditoria |
| `updated_at` | OPCIONAL | necessario se houver lifecycle update |
| `reviewed_at` | OPCIONAL | somente se review entrar em fase futura |
| `resolved_at` | OPCIONAL | somente se lifecycle resolver/dismiss entrar |
| `phone_number_id` | OPCIONAL | tecnico, pode ser derivado do mapping; persistir so se necessario para trigger/diagnostico |
| `business_account_id` | OPCIONAL | auditoria de source quando disponivel |
| `message_text` | PROIBIDO | duplicaria conversa/PII; usar inbound ref/hash/excerpt aprovado |
| `raw_payload` | PROIBIDO | PII/segredo e helper ja proibe payload bruto |
| `full_phone` | PROIBIDO | PII; usar hash se comprovado |
| `order_id`, `attribution_result_id`, `radar_*`, `revenue_confirmed` | PROIBIDO | contaminam receita/attribution/Radar |

## 9. Lifecycle minimo

Estados existentes no decision object:

- `candidate_created`: necessario na persistencia. Significa hipotese estruturada no-write, nao venda.
- `candidate_duplicate`: necessario se replay da mesma chave for registrado/auditado. Nao cria nova venda.
- `candidate_rejected`: necessario para auditoria de parser/amount/currency/provider id invalido.
- `candidate_blocked`: necessario para seguranca, tenant publico, campo proibido ou tentativa de write.
- `candidate_review_required`: necessario para ambiguo/weak sem write.

Estados hipoteticos:

- `created`: equivalente conceitual de `candidate_created`; nao criar alias paralelo se usar enums existentes.
- `duplicate`: equivalente conceitual de `candidate_duplicate`; nao criar alias paralelo.
- `rejected`: equivalente conceitual de `candidate_rejected`; nao criar alias paralelo.
- `blocked`: equivalente conceitual de `candidate_blocked`; nao criar alias paralelo.
- `review_required`: equivalente conceitual de `candidate_review_required`; nao criar alias paralelo.
- `confirmed`: NAO introduzir no candidate nesta fase. Ambiguo: pode parecer revenue. Se existir no futuro, deve significar somente "review confirmou elegibilidade para promocao", com nome menos ambiguuo como `promotion_authorized`, e ainda sem revenue ate `writeReceiptCore`.
- `dismissed`: futuro, depende de review humano.
- `expired`: futuro, depende de politica de janela/retencao ainda nao comprovada.

Transicoes permitidas conceituais:

- insert inicial idempotente para `candidate_created`, `candidate_rejected`, `candidate_blocked`, `candidate_review_required` ou `candidate_duplicate`.
- replay da mesma chave nao cria novo candidate; pode preservar primeiro registro e registrar duplicate count apenas se aprovado.
- `candidate_review_required -> dismissed` futuro, somente por reviewer autorizado.
- `candidate_review_required -> promotion_authorized` futuro, somente por operacao explicita e sem escrever order no mesmo passo.

Transicoes proibidas:

- candidate direto para `orders`.
- candidate direto para `attribution_results`.
- candidate direto para Radar.
- candidate `confirmed` como revenue.
- duplicate criando segunda promocao.
- qualquer transicao que troque tenant/mapping/source depois de criado.

Preservacao de historico: preferir append audit ou timestamps de resolucao; nao sobrescrever evidencia original de parser/idempotencia.

## 10. PII e retencao

PII mapeada:

- telefone completo: nao precisa estar no candidate; PROIBIDO por default.
- `message_text`: ja pode existir em `whatsapp_inbound_events`, mas duplicar no candidate deve ser evitado.
- raw payload: PROIBIDO; decision/inbound helpers bloqueiam `raw_payload`/`payload`.
- normalized text: nao comprovado como necessario; evitar.
- conversation id: nao encontrado neste fluxo.
- `provider_message_id`: permitido; identificador tecnico necessario para idempotencia.
- hash: permitido quando ja derivado com digest seguro.
- `inbound_event_id`: permitido/preferido para referencia.

Permitido:

- `provider_message_id`, `mapping_id`, `sales_source_id`, `tenant_id`, `inbound_event_id`, `payload_digest`, `message_text_hash`, `from_phone_hash` quando comprovado e sem PII reversivel.

Evitar:

- `phone_number_id` se `mapping_id` bastar; `business_account_id` se nao for necessario; `messageTextExcerpt` sem limite/justificativa; `amount` como se fosse revenue.

Proibido:

- telefone completo, raw payload, conversa integral, token/secret, revenue confirmado, order/attribution/Radar payload.

Nao comprovado:

- politica de retencao para candidate.
- prazo para rejected/blocked/duplicate.
- necessidade de guardar texto normalizado.
- populacao runtime atual de `from_phone_hash` e `payload_digest` pelo webhook.

RETENCAO NAO COMPROVADA. Evidencia ausente: nao ha contrato de retencao especifico para `whatsapp_sale_candidates`; logs e inbound nao definem prazo aplicavel a candidate. Impacto: nao bloqueia a escolha arquitetural de tabela dedicada, mas bloqueia qualquer recomendacao de prazo ou cleanup automatico na proxima fase.

## 11. RLS e acesso conceitual

Se tabela dedicada for criada em fase futura:

- Quem escreve: service role por helper/repository estreito em fase posterior; nao publico; nao cliente.
- Quem le: service role para smokes/auditoria; leitura autenticada futura somente por tenant e review scope aprovado.
- Quem atualiza: service role; reviewer interno futuro com policy explicita se existir.
- Quem nao acessa: anon, public, payload externo, cliente sem tenant membership, qualquer request publico.
- Insert publico: proibido.
- `tenant_id` publico: proibido.
- RLS: obrigatorio.
- Force RLS: coerente com `whatsapp_inbound_events` e `whatsapp_phone_number_mappings`.

## 12. Quem escreveria o candidate

Opcoes comparadas:

| Opcao | Leitura |
|---|---|
| A. Webhook escreve candidate diretamente | Menor latencia, mas maior acoplamento do webhook e risco de partial write junto ao inbound/shadow. So aceitavel se encapsulado e aprovado em fase runtime posterior; nao recomendado como arquitetura principal. |
| B. Webhook chama helper/repository estreito | Melhor equilibrio futuro: webhook continua orquestrador, helper centraliza idempotencia, tenant guard e no-write checks. Reversivel e com menor raio que worker novo. |
| C. Worker assincrono deriva candidate do inbound persistido | Desacopla webhook, mas exige worker/queue/infra nova e contrato para mensagens quando inbound write gate esta off. Complexidade nao comprovada para proxima fase. |
| D. Candidate continua somente em memoria | Estado atual seguro, mas nao atende auditoria/review/persistencia se a decisao for avancar. |

Recomendacao futura unica de writer: Opcao B, mas somente em fase posterior a W2C-2. W2C-2 deve ainda ser schema/contrato; sem writer.

## 13. Quem leria

Consumidor necessario na proxima fase:

- smoke/checagem de schema, se indispensavel.

Consumidores futuros:

- review interno.
- promocao controlada para receipt.
- auditoria.
- metricas de precisao.

Consumidores especulativos:

- UI futura.
- dashboard operacional de candidate.
- metricas de falso negativo estimado.

Nenhum consumidor deve ser implementado nesta fase.

## 14. Relacao candidate -> receipt/order

Fronteira:

```text
candidate persistence
!= receipt persistence
!= order persistence
!= attribution persistence
```

Promocao futura conceitual:

```text
candidate elegivel
-> promocao explicitamente autorizada
-> writer canonico existente
-> writeReceiptCore
-> tracking_events + orders
-> attribution_result por pipeline canonico
-> Radar por serving canonico
```

Regras:

- Reutilizar `writeReceiptCore` ou writer canonico comprovado.
- Elegibilidade separada do candidate.
- Idempotencia separada para promocao.
- Impedir promocao dupla por `candidate_id`/idempotency de receipt.
- Preservar tenant authority server-side.
- Nao inserir diretamente em `orders`.
- Nao inserir diretamente em `attribution_results`.
- Nao escrever diretamente no Radar.

## 15. Metricas futuras possiveis

| Metrica | Classificacao |
|---|---|
| `candidates_created` | depende de persistencia |
| `duplicates` | depende de persistencia/idempotencia |
| `rejected` | depende de persistencia |
| `blocked` | depende de persistencia |
| `review_required` | depende de persistencia |
| `confirmed` | depende de review humano e nome/semantica futura; nao mensuravel ainda como revenue |
| `dismissed` | depende de review humano |
| `false_positive_rate` | depende de review humano e promocao auditada |
| `estimated_false_negative_rate` | nao mensuravel ainda |
| `time_to_resolution` | depende de timestamps de review/resolution |

Nao criar telemetria nesta fase.

## 16. Comparacao das seis opcoes

Notas de 0 a 10. A nota baixa em complexidade significa menor complexidade; a decisao final nao usa media matematica.

| Opcao | Semantica | Multi-tenant | Idempotencia | Nao contamina revenue | Auditoria | Review | Complexidade | Reversibilidade | Compatibilidade | Leitura |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| 1. Reutilizar `whatsapp_inbound_events` | 4 | 8 | 7 | 7 | 6 | 4 | 8 | 5 | 7 | Forte em tenant/idempotencia por migration inbound, mas e raw inbound, possui `message_text` e nao lifecycle de candidate. |
| 2. Estender `whatsapp_inbound_events` | 3 | 8 | 7 | 6 | 7 | 5 | 6 | 4 | 6 | Adicionar decision fields acopla parser ao raw inbound e dificulta reversao sem mexer em tabela sensivel existente. |
| 3. Reutilizar `internal.decision_jobs` | 2 | 7 | 6 | 4 | 3 | 2 | 7 | 4 | 4 | E fila operacional que pode disparar pipeline; uso canonico ocorre apos receipt/order. |
| 4. Reutilizar `integration_logs` | 2 | 5 | 1 | 8 | 4 | 2 | 8 | 6 | 5 | Log nao tem lifecycle nem idempotencia; serve observabilidade, nao storage canonico. |
| 5. Criar tabela dedicada `whatsapp_sale_candidates` | 9 | 9 | 9 | 9 | 9 | 8 | 5 | 8 | 8 | Preserva semantica, chave propria e isolamento de revenue; exige migration futura pequena. |
| 6. Continuar somente em memoria | 10 | 9 | 6 | 10 | 2 | 1 | 10 | 10 | 10 | Estado atual e mais seguro, mas nao atende objetivo de persistencia/auditoria/review. |

Justificativas determinantes:

- Opcoes 1 e 2 herdam bons guards de inbound, mas misturam raw inbound com lifecycle.
- Opcao 3 herda semantica de fila e risco de processamento downstream.
- Opcao 4 e observabilidade sem idempotencia.
- Opcao 5 cria separacao semantica e permite RLS/idempotencia propria sem contaminar revenue.
- Opcao 6 e segura, mas bloqueia persistencia; nao e a recomendacao se a proxima fase for contrato/schema.

## 17. Buscas obrigatorias executadas

Comando:

```bash
rg -n "whatsapp_inbound_events|tracking_events|decision_jobs|integration_logs|sale_candidate|sale_candidates|candidate_status|review_required|provider_message_id|idempotency" app lib scripts docs supabase
```

Achado: encontrou uso de `tracking_events` em sale/pixel/exports, `integration_logs`, migrations de `tracking_events`, `decision_jobs`, `whatsapp_inbound_events`, decision/dry-run tests e docs que registram ausencia de `sale_candidates`.

Impacto: confirmou que candidate persistido ainda nao existe e que `tracking_events`/`decision_jobs` tem semantica perigosa para candidate.

Comando:

```bash
rg -n "create table|alter table|create unique index|enable row level security|force row level security|create policy|grant" supabase/migrations | rg "whatsapp|inbound|candidate|receipt|decision_jobs|tracking_events|integration_logs"
```

Achado: encontrou DDL/RLS/grants de `tracking_events`, `internal.decision_jobs`, `integration_logs`, `whatsapp_phone_number_mappings` e `whatsapp_inbound_events`; nao encontrou tabela candidate dedicada.

Impacto: base para avaliar reuso vs tabela dedicada.

Comando:

```bash
rg -n "writeReceiptCore|orders|attribution_results|ad_profit_radar|enqueue|decision_job" app/api/webhooks/whatsapp lib/origem-assistant
```

Achado: no webhook WhatsApp, `writeReceiptCore` aparece importado e chamado apenas no branch de receipt write gate; nao ha `orders`, `attribution_results` ou Radar em `lib/origem-assistant` candidate shadow.

Impacto: preserva fronteira candidate no-write e identifica writer canonico de promocao.

Comando:

```bash
rg -n "phone|message_text|raw_payload|payload|body|conversation|from_number|provider_message_id" app/api/webhooks/whatsapp lib/origem-assistant supabase/migrations
```

Achado: webhook extrai `phone_number_id`, `message.id`, texto; inbound schema tem `message_text`, `from_phone_hash`, `payload_digest`; helpers proibem raw payload/phone; conversation id nao aparece no fluxo.

Impacto: PII deve ser minimizada e candidate deve referenciar inbound em vez de duplicar conversa.

Buscas complementares:

```bash
rg -n "sale_candidates|whatsapp_sale_candidates|receipt_candidates|review_queue|review_queues|candidate_review|candidate_created|candidate_duplicate|candidate_rejected|candidate_blocked|candidate_review_required" app lib scripts docs supabase
rg -n "create table if not exists .*review|create table if not exists .*receipt|create table if not exists .*candidate|review_queue|receipts|receipt_candidates|sale_candidates|whatsapp_sale_candidates" supabase/migrations
rg --files supabase | rg "types|database|generated"
```

Achado: nao ha candidate table; existe `serve.review_queue` fora do fluxo WhatsApp; nao foram encontrados tipos Supabase gerados.

Impacto: reforca tabela dedicada e evita assumir review queue como canonicamente reutilizavel.

## 18. Validacoes obrigatorias futuras W2C-2

Se W2C-2 for aprovada:

- `git status --short`
- `git diff --name-only`
- `git diff --stat`
- `git diff --check`
- smoke de schema/contract se criado
- busca provando nenhum runtime/webhook/helper foi alterado
- busca provando nenhum insert em `orders`, `tracking_events`, `attribution_results` ou Radar foi introduzido
- lint/build somente se a fase alterar TypeScript; se migration/docs-only, justificar omissao

## 19. Riscos remanescentes

- RETENCAO NAO COMPROVADA para candidate.
- `from_phone_hash` e `payload_digest` existem em helper/schema inbound, mas populacao pelo webhook atual nao foi comprovada.
- `inboundEventId` nao existe no resultado duplicate de inbound; W2C-2 precisa decidir se candidate referencia inbound apenas quando inserted ou se faz lookup read-only posterior.
- `confirmed` e semanticamente perigoso; nao deve entrar no lifecycle ate haver nome/contrato que nao signifique revenue.
- `serve.review_queue` existe, mas nao e WhatsApp candidate; reutilizacao futura exigiria discovery proprio.

## 20. Estado final da fase

ESTADO FINAL: APROVADO.

Comprovado:

- worktree inicial estava limpo.
- W2B-2M estava commitada.
- somente documento permitido foi criado nesta fase.
- nenhuma persistencia/runtime/schema foi implementado.
- seis opcoes foram comparadas com evidencias.
- recomendacao unica definida: CRIAR TABELA DEDICADA.
- tenant authority definida como mapping server-side via `resolveWhatsappTenant`.
- chave idempotente recomendada: `tenant_id + mapping_id + provider_message_id`.
- candidate/order/attribution/Radar permaneceram semanticamente separados.
- PII e retencao foram analisadas sem inventar prazo.
- proxima fase definida: W2C-2.

Nao comprovado:

- retencao candidate.
- populacao runtime de hash/digest.
- schema final.
- smoke real de schema, porque esta fase nao cria schema.
