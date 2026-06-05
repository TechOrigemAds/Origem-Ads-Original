# Contrato — Migration/RPC para Correlação em Decision Jobs — Origem Assistant E4D-7D

## 1. Estado

E4D-7D é contrato documental. E4D-7D não implementa nada.

Este contrato foi produzido sem migration, sem schema change, sem SQL, sem Supabase, sem alteração de RPC, sem alteração de worker, sem `/api/receipt`, sem order, sem `tracking_events`, sem `decision_jobs`, sem cleanup, sem smoke real e sem produção.

## 2. Base E4D-7C

E4D-7C aprovou `E4D7C_DECISION_JOBS_CORRELATION_CONTRACT_APPROVED_NO_MIGRATION`.

Base contratada:

- campo futuro escolhido: `source_event_id text null`;
- valor deve derivar do `external_order_id` determinístico;
- chamadas antigas `enqueue_decision_job(p_tenant_id)` precisam continuar válidas;
- worker atual não deve quebrar;
- `source_event_id` serve para auditoria, checker e cleanup, não para decisão de negócio;
- preflight e smoke real continuam bloqueados.

## 3. Estado atual de `decision_jobs`

Tabela:

- criada originalmente como `public.decision_jobs`;
- movida depois para `internal.decision_jobs`;
- acesso público, anon e authenticated revogado;
- service role recebeu acesso;
- RPCs `security definer` operam sobre a tabela.

Campos atuais encontrados nas migrations:

- `id uuid`;
- `tenant_id uuid`;
- `status text`;
- `created_at timestamptz`;
- `updated_at timestamptz`;
- `attempts integer`;
- `started_at timestamptz`;
- `finished_at timestamptz`;
- `last_error text`.

Status usados:

- `pending`;
- `processing`;
- `done`;
- `failed`.

RPC atual:

- assinatura atual final encontrada: `enqueue_decision_job(p_tenant_id uuid)`;
- insere `tenant_id`, `status = pending`, `created_at`, `updated_at`;
- usa `on conflict (tenant_id) where status in ('pending', 'processing') do update set updated_at = excluded.updated_at`;
- chamadas encontradas em `/api/receipt` e `/api/webhooks/sale` enviam apenas `p_tenant_id`.

Índice único/parcial atual:

- `idx_decision_jobs_active_tenant`;
- chave: `(tenant_id)`;
- filtro: `status in ('pending', 'processing')`;
- comportamento: 1 job ativo por tenant.

Conclusão: sim, o índice atual é por tenant ativo. Se `source_event_id` for adicionado sem ajustar a estratégia de unicidade/conflito, múltiplos receipts do mesmo tenant ainda podem ser colapsados em um único job ativo, o que reduz a utilidade para smoke/checker/cleanup.

## 4. Decisão sobre granularidade

Estratégia escolhida: Opção B.

Permitir 1 job ativo por `tenant_id + source_event_id` quando `source_event_id` existir, mantendo comportamento legado por tenant quando `source_event_id` for null.

Comparação:

| Opção | Descrição | Compatibilidade | Auditabilidade | Risco ao worker | Risco operacional | Decisão |
| ----- | --------- | --------------- | -------------- | --------------- | ----------------- | ------- |
| A | Manter 1 job ativo por tenant e usar `source_event_id` só como auditoria | Alta | Parcial | Baixo | Colapsa múltiplos receipts e enfraquece cleanup por evento | Rejeitada para smoke controlado |
| B | 1 job ativo por `tenant_id + source_event_id` quando preenchido; legado tenant-level quando null | Alta, se índices/RPC preservarem null | Boa | Baixo | Pode enfileirar mais jobs em cenários correlacionados, mas é idempotente por chave | Escolhida |
| C | Outra estratégia, como desativar enqueue ou criar fila separada | Incerta | Variável | Médio/alto | Mais ampla que o mínimo necessário | Não escolhida |

Justificativa:

- preserva chamadas antigas e jobs antigos null;
- evita quebrar o worker, que pode continuar lendo por status/tenant/id;
- torna o smoke/checker capaz de localizar o job por evento;
- evita delete amplo por tenant;
- reduz dependência de timestamp;
- mantém idempotência por `tenant_id + source_event_id`;
- é mais útil para cleanup do que manter só 1 job ativo por tenant.

Mitigação obrigatória para o risco de jobs demais:

- `p_source_event_id` só deve ser usado por fluxos com chave determinística;
- mesma chave não pode criar jobs ativos infinitos;
- o contrato futuro deve limitar essa granularidade aos casos correlacionados, mantendo legado para `null`.

## 5. Contrato futuro de schema

Desenho futuro, sem aplicar:

- adicionar coluna `source_event_id text null` em `internal.decision_jobs`;
- documentar a coluna como chave de origem para auditoria/checker/cleanup;
- não tornar a coluna `not null`;
- não usar `source_event_id` como fonte canônica de revenue, attribution ou radar.

Regras para jobs com `source_event_id null`:

- continuam sendo jobs legados tenant-level;
- continuam aceitos pelo worker atual;
- preservam 1 job ativo por tenant para chamadas antigas;
- não são correlacionáveis com segurança a smoke específico.

Regras para jobs com `source_event_id not null`:

- devem permitir no máximo 1 job ativo por `tenant_id + source_event_id`;
- devem permitir lookup por `tenant_id + source_event_id`;
- devem preservar histórico `done/failed` para auditoria e cleanup por ID;
- não devem colapsar eventos diferentes do mesmo tenant no mesmo job ativo.

Estratégia contratual de índices, em pseudocode não executável:

```sql
-- pseudocode contratual, não executar nesta etapa
add column source_event_id text null;

create index ... on internal.decision_jobs (tenant_id, source_event_id)
where source_event_id is not null;

create unique index ... on internal.decision_jobs (tenant_id)
where source_event_id is null
  and status in ('pending', 'processing');

create unique index ... on internal.decision_jobs (tenant_id, source_event_id)
where source_event_id is not null
  and status in ('pending', 'processing');
```

Estratégia para não quebrar o índice legado:

- a migration futura deve tratar `idx_decision_jobs_active_tenant` explicitamente;
- se o índice atual permanecer sem filtro `source_event_id is null`, ele continuará impedindo múltiplos jobs ativos correlacionados do mesmo tenant;
- portanto, a migration futura deve substituir ou complementar a unicidade atual com dois caminhos parciais: legado null por tenant e correlacionado por tenant + source;
- E4D-7E deve definir rollback/remediation para recriar o índice legado se necessário.

Não há SQL definitivo neste documento.

## 6. Contrato futuro da RPC `enqueue_decision_job`

Assinatura contratual:

`enqueue_decision_job(p_tenant_id uuid, p_source_event_id text default null)`

Regras:

- chamadas antigas continuam funcionando;
- `p_source_event_id null` usa comportamento legado por tenant ativo;
- `p_source_event_id` preenchido grava correlação em `source_event_id`;
- a RPC não pode aceitar tenant público como autoridade;
- a RPC não pode inventar UUID, timestamp ou texto livre para `source_event_id`;
- a RPC não pode transformar `source_event_id` em fonte canônica de revenue, attribution ou radar;
- deve ser idempotente para mesmo `tenant_id + source_event_id`;
- deve preservar segurança e processamento de jobs antigos.

Comportamento contratual:

- com `p_source_event_id null`: inserir job `pending` ou reutilizar job ativo do tenant legado;
- com `p_source_event_id not null`: inserir job `pending` ou reutilizar job ativo do mesmo `tenant_id + source_event_id`;
- com `p_source_event_id` vazio/whitespace: bloquear em runtime futuro antes da chamada, ou normalizar para null somente se contrato futuro autorizar explicitamente;
- em conflito correlacionado: atualizar `updated_at`, sem criar duplicidade ativa infinita;
- grants/revokes devem preservar acesso por `service_role` e não abrir acesso público.

Chamadas antigas `enqueue_decision_job(p_tenant_id)` precisam continuar válidas. Se Postgres exigir cuidado de assinatura durante `create or replace`, E4D-7E deve definir a forma exata de migration sem quebrar callers atuais.

## 7. Compatibilidade com worker/downstream

O worker não precisa mudar agora neste contrato.

Compatibilidade esperada:

- worker atual continua lendo jobs por status/tenant/id via RPCs existentes;
- `get_pending_decision_jobs` pode continuar retornando `id`, `tenant_id`, `status`, `created_at`;
- `source_event_id` não precisa ser lido pelo worker para processar;
- `source_event_id` é para auditoria, checker e cleanup;
- downstream não deve depender desse campo para decisão de negócio;
- qualquer alteração de worker, retorno de RPC de claim/listagem ou lógica downstream exige prompt próprio.

Risco preservado:

- mesmo com correlação, o worker pode processar pipeline tenant/global;
- smoke real ainda precisa contrato de worker/cron/downstream antes de execução;
- a migration futura não prova ausência de side effects downstream.

## 8. Contrato futuro para `/api/receipt`

`/api/receipt` só poderá passar `source_event_id` em prompt futuro separado.

Regras futuras:

- valor deve ser `uniqueExternalId` derivado do `external_order_id` determinístico;
- sem `external_order_id` determinístico, não passa `source_event_id`;
- fallback `receipt:{trackingId}:{uuid}` não serve para smoke controlado;
- mudança em `/api/receipt` exige prompt próprio;
- a chamada futura deve continuar usando `tenantId` server-side;
- `source_event_id` não autoriza `tenant_id` público e não substitui `tracking_id`.

Este contrato não chama `/api/receipt` e não libera alteração da rota.

## 9. Validações SQL futuras obrigatórias

Validações futuras, sem executar agora:

- confirmar que a coluna `internal.decision_jobs.source_event_id` existe;
- confirmar que a coluna é nullable;
- confirmar que jobs antigos com `source_event_id null` continuam válidos;
- confirmar que chamada antiga `enqueue_decision_job(p_tenant_id)` passa;
- confirmar que chamada com `p_source_event_id` grava o valor esperado;
- confirmar lookup por `tenant_id + source_event_id`;
- confirmar que mesma chave `tenant_id + source_event_id` não cria jobs ativos infinitos;
- confirmar que source diferente no mesmo tenant pode criar job ativo correlacionado distinto, se a estratégia B for aplicada;
- confirmar que índice legado null preserva 1 job ativo por tenant para chamadas antigas;
- confirmar que índices parciais existem conforme contrato;
- confirmar que worker consegue processar job antigo;
- confirmar que worker consegue ignorar `source_event_id` sem quebrar;
- confirmar grants/revokes das RPCs;
- confirmar rollback/remediation documentado para índices e RPC;
- confirmar que nenhuma validação depende de tenant real ou produção.

## 10. O que continua bloqueado

Continuam bloqueados:

- migration real;
- DDL real;
- RPC real;
- alteração de worker real;
- alteração de `/api/receipt`;
- preflight;
- smoke real;
- `execute-controlled`;
- cleanup operacional;
- produção;
- uso de `source_event_id` como fonte canônica de revenue, attribution ou radar;
- delete amplo por tenant;
- cleanup por timestamp.

Essa futura migration não libera smoke real sozinha. Ela apenas remove um blocker de correlação da fila se for implementada e validada em etapa própria.

## 11. Decisão E4D-7D

`E4D7D_DECISION_JOBS_MIGRATION_RPC_CONTRACT_APPROVED_NO_DDL`

Racional: a estratégia B é a menor mudança contratual que preserva legado, evita quebrar o worker atual e torna possível auditar/limpar jobs de smoke por `tenant_id + source_event_id`. O contrato ainda não aplica DDL, não altera RPC real e não libera execução.

## 12. Próxima etapa única

`E4D-7E — criar migration/RPC de decision_jobs correlation em arquivo novo, sem aplicar`

E4D-7E deve:

- criar migration nova, sem aplicar;
- definir SQL real e rollback/remediation;
- preservar chamadas antigas;
- preservar worker atual;
- tratar explicitamente `idx_decision_jobs_active_tenant`;
- criar os índices parciais da estratégia B;
- não rodar Supabase;
- não executar SQL;
- não chamar endpoint;
- não chamar `/api/receipt`;
- não liberar preflight;
- não liberar smoke real.
