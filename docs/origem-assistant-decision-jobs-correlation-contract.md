# Contrato — Correlação Explícita em Decision Jobs/RPC — Origem Assistant E4D-7C

## 1. Estado

E4D-7C é contrato documental. E4D-7C não implementa nada.

Este contrato foi produzido sem migration, sem schema change, sem SQL, sem Supabase, sem `/api/receipt`, sem order, sem `tracking_events`, sem `decision_jobs`, sem worker runtime, sem cleanup, sem smoke real e sem produção.

## 2. Base E4D-7B

E4D-7B decidiu `E4D7B_DECISION_JOBS_CONTAINMENT_REQUIRES_SCHEMA_OR_RPC_CONTRACT`.

Achado base:

- `internal.decision_jobs` atual é tenant-level;
- `enqueue_decision_job` recebe apenas `p_tenant_id`;
- a fila atual não possui `tracking_id`, `order_id`, `external_order_id`, `unique_external_id`, `source_event_id` ou `correlation_id`;
- o índice ativo atual é por `tenant_id` quando `status in ('pending', 'processing')`;
- uma segunda chamada para o mesmo tenant pode reutilizar o job ativo por `on conflict (tenant_id)`;
- worker/downstream pode processar pipeline por tenant/global sem vínculo com receipt específico;
- preflight e smoke real seguem bloqueados.

A próxima adaptação precisa ser contratada em schema/RPC antes de qualquer migration, alteração de worker ou mudança em `/api/receipt`.

## 3. Campo de correlação contratado

Campo futuro recomendado:

`source_event_id text null`

Justificativa:

- representa a origem do evento que enfileirou o job, sem promover a fila a fonte canônica de revenue, attribution ou radar;
- pode carregar o mesmo valor determinístico de `external_order_id` usado pelo receipt/smoke;
- já dialoga melhor com nomenclatura de evento-fonte encontrada em estruturas downstream do repo do que um `correlation_id` genérico;
- permite cleanup/checker por `tenant_id + source_event_id` sem depender de timestamp;
- permanece compatível com jobs antigos nulos.

Contrato do valor:

- deve ser determinístico;
- para smoke WhatsApp, deve derivar do `external_order_id` determinístico;
- deve aceitar prefixo `origem_smoke_whatsapp_receipt_`;
- não pode usar UUID novo por chamada;
- não pode usar timestamp de processamento;
- não pode usar texto livre, `messages[].from`, `tenant_id` público ou dado de cliente como autoridade;
- jobs antigos com `source_event_id null` continuam válidos, mas não ficam correlacionáveis ao smoke.

`correlation_id` permanece nome possível para observabilidade externa futura, mas não é o campo primário contratado para `internal.decision_jobs` nesta etapa.

## 4. Contrato futuro de schema

Mudança futura mínima, sem executar agora:

- adicionar coluna nullable em `internal.decision_jobs`;
- nome contratado: `source_event_id`;
- tipo contratado: `text`;
- nulabilidade: `null` permitido para compatibilidade com jobs antigos e chamadas legadas;
- comentário futuro deve registrar que o campo é chave de auditoria/cleanup/checker, não fonte de verdade de revenue ou attribution.

Índices futuros sugeridos, ainda contratuais:

- índice de lookup por `(tenant_id, source_event_id)` com filtro `source_event_id is not null`;
- índice parcial ativo por `(tenant_id, source_event_id)` quando `source_event_id is not null and status in ('pending', 'processing')`, se a implementação futura permitir job ativo por evento;
- preservação do comportamento legado para chamadas sem correlação por índice ativo tenant-level apenas quando `source_event_id is null and status in ('pending', 'processing')`.

Ponto que E4D-7D deve fechar antes de migration:

- decidir se o índice único ativo atual `idx_decision_jobs_active_tenant` será substituído por dois índices parciais compatíveis ou se será mantido com semântica tenant-level;
- se for mantido sem ajuste, `source_event_id` ajudará auditoria, mas ainda pode colapsar múltiplos receipts do mesmo tenant no mesmo job ativo;
- essa decisão precisa de contrato de migration/RPC próprio, sem aplicação automática.

Não há SQL final obrigatório neste documento.

## 5. Contrato futuro da RPC

Mudança futura recomendada:

`enqueue_decision_job(p_tenant_id uuid, p_source_event_id text default null)`

Regras:

- chamadas antigas com apenas `p_tenant_id` continuam válidas;
- `p_source_event_id default null` preserva comportamento legado;
- se `p_source_event_id` vier `null`, a RPC enfileira/reutiliza job tenant-level legado;
- se `p_source_event_id` vier preenchido, a RPC grava o valor em `internal.decision_jobs.source_event_id`;
- `p_source_event_id` não altera semântica de tenant e não substitui `p_tenant_id`;
- valor com whitespace de borda, vazio ou não determinístico deve ser bloqueado em runtime futuro antes da chamada;
- a RPC futura deve continuar `security definer` com grants explícitos compatíveis com o modelo atual;
- nenhuma chamada pública deve poder controlar `tenant_id`.

Compatibilidade de conflito a decidir em E4D-7D:

- para `source_event_id null`, manter reuso por tenant ativo;
- para `source_event_id not null`, preferir reuso por `(tenant_id, source_event_id)` ativo;
- nunca usar janela temporal como chave de conflito;
- nunca usar `tenant_id` isolado como prova de correlação do smoke.

## 6. Compatibilidade com worker/downstream

Worker atual pode continuar processando por `tenant_id` e `status`. A correlação contratada serve para auditoria, cleanup e checker do job originado por receipt/smoke.

Regras:

- `source_event_id` não muda decisão de negócio sem contrato próprio;
- `source_event_id` não vira fonte canônica de revenue, attribution ou radar;
- jobs antigos sem correlação continuam processáveis;
- `get_pending_decision_jobs` pode manter retorno legado se o worker não precisar da coluna;
- se E4D-7D decidir expor `source_event_id` em RPCs de claim/listagem, isso deve ser compatível e não obrigatório para o worker atual;
- downstream que escreve `ad_decisions`, `ad_decisions_cache`, attribution, radar ou serving não deve usar `source_event_id` como verdade de receita.

Risco preservado:

- a correlação melhora auditoria da fila, mas não prova por si só que worker/downstream está contido;
- ambiente de smoke real ainda precisa provar worker/cron ausente, pausado ou auditável antes de execução.

## 7. Contrato futuro para `/api/receipt`

Em etapa futura separada, `/api/receipt` poderia passar `source_event_id` derivado do `external_order_id` determinístico:

- calcular `uniqueExternalId` como hoje;
- se `external_order_id` determinístico existir, chamar `enqueue_decision_job` com `p_tenant_id` e `p_source_event_id = uniqueExternalId`;
- se `external_order_id` não existir e a rota usar fallback `receipt:{trackingId}:{uuid}`, não passar `source_event_id` para smoke controlado;
- para WhatsApp smoke, `external_order_id` determinístico é obrigatório;
- `/api/receipt` não deve inventar UUID/timestamp para correlação;
- alteração em `/api/receipt` exige prompt próprio e validação própria.

Essa relação futura não autoriza chamar `/api/receipt` agora.

## 8. Cleanup/checker futuro

Checker futuro deve combinar filtros:

- `tenant_id`;
- `source_event_id`;
- `external_order_id`;
- `tracking_id`;
- prefixo `origem_smoke_whatsapp_receipt_`;
- `job id` quando encontrado em pre/post-check.

Uso esperado:

- pre-check por `tenant_id + source_event_id` deve confirmar zero job ativo/residual do smoke antes da chamada real;
- post-check deve identificar o job esperado por `tenant_id + source_event_id`;
- cleanup deve mirar IDs coletados, nunca tenant amplo;
- post-cleanup deve comprovar zero resíduo por `tenant_id + source_event_id` e pelos filtros de `orders`/`tracking_events`.

Limites:

- `tenant_id` sozinho continua insuficiente;
- timestamp sozinho continua insuficiente;
- prefixo sozinho continua insuficiente;
- `source_event_id` ajuda `decision_jobs`, mas não substitui filtros em `orders` e `tracking_events`;
- cleanup operacional continua bloqueado até contrato/checker executável próprio.

## 9. O que essa adaptação NÃO libera

Mesmo com este contrato aprovado, continuam bloqueados:

- migration real;
- alteração de schema;
- alteração da RPC;
- alteração de worker;
- alteração de `/api/receipt`;
- preflight;
- chamada a `/api/receipt`;
- smoke real;
- `execute-controlled`;
- cleanup operacional;
- produção;
- qualquer uso de `source_event_id` como fonte canônica de revenue, attribution ou radar.

Essa mudança sozinha não libera smoke real. Ainda precisam existir:

- contrato de migration/RPC;
- migration criada em etapa própria, ainda antes de aplicar;
- validação local/ambiente permitido;
- integração futura em `/api/receipt`;
- preflight sem write;
- checker/cleanup executável;
- política de worker/cron/downstream;
- fixture de teste final;
- kill switch ON controlado somente em ambiente seguro;
- rollback documentado.

## 10. Decisão E4D-7C

`E4D7C_DECISION_JOBS_CORRELATION_CONTRACT_APPROVED_NO_MIGRATION`

Racional: o campo `source_event_id text null`, derivado do `external_order_id` determinístico, é o menor contrato claro para tornar `internal.decision_jobs` auditável por evento de receipt/smoke sem quebrar chamadas antigas. O contrato não executa migration, não altera RPC, não altera worker e não libera smoke real.

## 11. Próxima etapa única

`E4D-7D — contrato da migration/RPC de decision_jobs correlation, ainda sem aplicar`

E4D-7D deve:

- definir migration futura sem aplicar;
- fechar a estratégia dos índices parciais;
- preservar chamadas antigas;
- preservar worker atual;
- definir grants/RPC compatíveis;
- não chamar Supabase;
- não executar SQL;
- não chamar `/api/receipt`;
- não liberar preflight;
- não liberar smoke real.
