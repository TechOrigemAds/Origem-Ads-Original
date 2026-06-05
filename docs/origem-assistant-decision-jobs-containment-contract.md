# Contrato — Contenção de Decision Jobs antes de Smoke Real — Origem Assistant E4D-7B

## 1. Estado

E4D-7B é discovery/contrato documental. E4D-7B não implementa nada.

Este registro foi produzido sem `/api/receipt`, sem `/api/sale`, sem `/api/webhooks/sale`, sem order, sem `tracking_events`, sem `decision_jobs`, sem Core v0 runtime, sem cleanup, sem Supabase, sem SQL, sem endpoint real e sem produção limitada.

## 2. Base E4D-7

E4D-7 concluiu que `decision_jobs` não é correlacionável com segurança ao smoke. A tabela `internal.decision_jobs` e a RPC `enqueue_decision_job` não carregam `tracking_id`, `order_id`, `external_order_id` ou `unique_external_id`.

O efeito real de `/api/receipt` permanece bloqueador porque, após `tracking_events` e `orders`, a rota chama `enqueue_decision_job({ p_tenant_id: tenantId })`. Smoke real segue bloqueado.

## 3. Mapa técnico de `enqueue_decision_job`

Chamadas encontradas:

- `app/api/receipt/route.ts`: chama `supabase.rpc("enqueue_decision_job", { p_tenant_id: tenantId })`;
- `app/api/webhooks/sale/route.ts`: chama a mesma RPC por helper local `enqueueDecisionJob`;
- docs e smokes referenciam o efeito, mas E4D-7B não executou nenhum smoke.

Tabela afetada:

- criada inicialmente como `public.decision_jobs`;
- movida para `internal.decision_jobs`;
- acesso público, anon e authenticated revogado;
- service role recebe acesso;
- RPCs públicas com `security definer` operam sobre a tabela.

Versão inicial da RPC:

- recebe apenas `p_tenant_id uuid`;
- insere `tenant_id`, `status = pending`, `created_at`.

Versão posterior com batching:

- adiciona `attempts`, `started_at`, `finished_at`, `updated_at`, `last_error`;
- status permitidos: `pending`, `processing`, `done`, `failed`;
- cria índice único parcial `idx_decision_jobs_active_tenant` em `tenant_id` quando `status in ('pending', 'processing')`;
- `enqueue_decision_job(p_tenant_id)` faz insert de job pending ou reutiliza o job ativo do tenant via `on conflict (tenant_id) where status in ('pending', 'processing') do update set updated_at = excluded.updated_at`.

Granularidade: a fila é por tenant ativo, não por evento, tracking, order ou external id. Uma segunda chamada para o mesmo tenant com job `pending` ou `processing` tende a reutilizar/atualizar o job ativo em vez de criar uma linha distinguível para o novo receipt.

Campos gravados em `internal.decision_jobs`:

- `id`;
- `tenant_id`;
- `status`;
- `created_at`;
- `updated_at`;
- `attempts`;
- `started_at`;
- `finished_at`;
- `last_error`.

Campos ausentes para correlação segura:

- `tracking_id`;
- `order_id`;
- `external_order_id`;
- `unique_external_id`;
- `correlation_id`;
- `source_event_id`;
- `provider_event_id`.

`created_at` ajuda apenas como pista fraca. `tenant_id` isolado ajuda apenas como escopo amplo. Nenhum dos dois é filtro seguro para smoke.

## 4. Mapa técnico do worker/downstream

Downstream legado encontrado:

- `lib/decision-worker.ts` chama `get_pending_decision_jobs`, percorre jobs e executa `run_decision_pipeline`;
- após sucesso, chama `mark_decision_job_done`;
- o comentário do worker afirma que o pipeline de decisão é global, embora a fila seja por tenant.

Pipeline legado:

- `run_decision_pipeline()` executa `refresh_ad_features_daily(...)`;
- depois executa `process_ad_decisions()`;
- migrations de `process_ad_decisions()` mostram escrita em `public.ad_decisions` e `public.ad_decisions_cache`, além de limpeza/atualização por regras próprias.

Worker JS encontrado:

- `package.json` expõe `worker:decision`;
- `workers/decision-worker.js` usa `serve.enqueue_decisions_v1` e `serve.run_decision_worker_tick_v1`;
- esse caminho é Data Moat/serve e usa `serve.decision_queue`, `serve.decision_log`, `raw.action_events`, `feat.decision_outcomes` e `feat.counterfactual_dataset`;
- ele não é a mesma tabela `internal.decision_jobs`, mas aumenta o risco operacional de workers/downstream ativos em ambiente de smoke.

Processamento imediato:

- se worker/cron estiver ativo, um job pode ser lido logo após o enqueue;
- o cron `origem-ads-decision-pipeline-5m` também pode executar `run_decision_pipeline`;
- o processamento não carrega receipt específico;
- efeitos podem aparecer em decisões, cache, features, attribution/radar/serving por agregação do tenant.

Conclusão: o worker/downstream pode processar o tenant inteiro ou pipelines globais, não um evento específico de receipt.

## 5. Opções de contenção avaliadas

| Opção | Descrição | Exige schema? | Exige runtime? | Isola smoke? | Risco | Decisão |
| ----- | --------- | ------------: | --------------: | -----------: | ----- | ------- |
| usar tenant temporário exclusivo | Criar tenant só para smoke e aceitar cleanup total do tenant | Não necessariamente | Sim, contrato de fixture/cleanup | Parcial | Worker ainda pode gerar artefatos por tenant; precisa provar ausência de dados reais e cleanup total | Permitido apenas como contrato futuro isolado, não libera preflight agora |
| bloquear worker/downstream no ambiente de smoke | Garantir worker/cron ausente ou desativado antes do smoke | Não | Sim | Parcial | Precisa prova executável de ausência; não resolve job pendente se ambiente mudar | Necessário, mas insuficiente sozinho |
| executar smoke apenas em ambiente local sem worker | Rodar em local controlado sem worker/cron e sem produção | Não | Sim | Parcial | Local ainda cria job; cleanup precisa ser total e auditável | Possível apenas com contrato próprio, não libera smoke real agora |
| adicionar `correlation_id`/`source_event_id` futuro em `decision_jobs` | Persistir chave explícita do receipt/smoke na fila | Sim | Sim | Sim | Requer migration/RPC e validação | Caminho mínimo robusto recomendado |
| adicionar parâmetro opcional à RPC | `enqueue_decision_job(p_tenant_id, p_correlation_id, p_source_event_id, ...)` | Sim ou alteração RPC | Sim | Sim | Precisa compatibilidade e não pode enfraquecer chamadas atuais | Recomendado em contrato futuro |
| criar cleanup por janela temporal | Filtrar `decision_jobs` por `tenant_id + created_at/updated_at` | Não | Sim | Não | Janela temporal colide com eventos reais e reuso de job ativo | Proibido |
| deletar por tenant | Remover `decision_jobs` por `tenant_id` | Não | Sim | Não em tenant real | Apaga trabalho real do tenant; perigoso se tenant não for temporário exclusivo | Proibido para tenant real |
| ignorar `decision_jobs` | Tratar job como efeito aceitável e seguir smoke | Não | Não | Não | Deixa artefato e downstream sem auditoria | Proibido |
| permitir smoke mesmo assim | Executar `/api/receipt` sem resolver fila | Não | Não | Não | Viola E4D-7 e cleanup seguro | Proibido |

## 6. Critério de segurança mínimo

Smoke real só pode avançar se pelo menos uma condição segura for verdadeira:

A. `decision_jobs` ganha correlação explícita com `external_order_id`, `source_event_id` ou `correlation_id`; ou

B. smoke usa tenant temporário exclusivo, worker/downstream comprovadamente desativado/ausente e cleanup por tenant temporário inteiro com contrato próprio; ou

C. `/api/receipt` ganha modo futuro de não enfileirar decisão, protegido por flag server-side e proibido em produção; ou

D. outro mecanismo equivalente com prova executável e rollback.

Nenhuma condição está verdadeira agora no estado atual do repo. Portanto, preflight/smoke futuro continua bloqueado.

Resposta às perguntas de segurança:

- a fila é por tenant ativo, não por evento;
- uma segunda chamada para o mesmo tenant pode reutilizar job ativo;
- `created_at` é insuficiente;
- `tenant_id` isolado é insuficiente;
- tenant temporário exclusivo resolve parcialmente apenas se não houver worker/downstream e se o cleanup total do tenant de smoke for contratado;
- sem schema/RPC change, não há correlação segura do receipt específico;
- a mudança futura mínima robusta é contrato de `correlation_id`/`source_event_id` em `decision_jobs`/RPC ou modo server-side de não enfileirar decisão em ambiente não produção.

## 7. O que continua proibido

Continuam proibidos:

- smoke real;
- `/api/receipt`;
- `execute-controlled`;
- cleanup operacional;
- delete por tenant real;
- delete por timestamp;
- produção;
- cliente real;
- ignorar `decision_jobs`;
- liberar preflight como se a fila estivesse resolvida.

## 8. Decisão E4D-7B

`E4D7B_DECISION_JOBS_CONTAINMENT_REQUIRES_SCHEMA_OR_RPC_CONTRACT`

Racional: há caminhos teóricos com tenant temporário exclusivo e worker ausente, mas eles ainda exigem contrato próprio de fixture, prova de worker/cron ausente e cleanup total do tenant. O caminho mínimo robusto para avançar sem ambiguidade é contratar correlação explícita em `decision_jobs`/RPC ou um modo server-side de não enfileirar decisão, antes de qualquer preflight ou smoke real.

## 9. Próxima etapa única

`E4D-7C — contrato de correlation_id/source_event_id em decision_jobs/RPC, sem migration ainda`

E4D-7C deve permanecer documental, sem migration, sem SQL, sem Supabase, sem endpoint e sem `/api/receipt`. O contrato deve definir compatibilidade da RPC, chaves de correlação, limites de ambiente, rollback e critérios de limpeza antes de qualquer implementação.
