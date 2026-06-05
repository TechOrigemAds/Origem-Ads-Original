# Discovery — Efeitos Reais do /api/receipt, Decision Jobs e Cleanup Keys — Origem Assistant E4D-7

## 1. Estado

E4D-7 é discovery documental. E4D-7 não implementa nada.

Este registro foi produzido sem `/api/receipt`, sem `/api/sale`, sem `/api/webhooks/sale`, sem order, sem `tracking_events`, sem `decision_jobs`, sem Core v0 runtime, sem `conversation_events`, sem cleanup, sem smoke com order, sem Supabase, sem SQL, sem Meta, sem endpoint real e sem produção limitada.

## 2. Base validada

E4D-6G aprovou `dry-run-local` fake local zero writes. O fake local não prova banco real. O próximo risco real é o writer `/api/receipt`, que precisa ser entendido antes de qualquer smoke real.

## 3. Mapa do fluxo `/api/receipt`

Com base em `app/api/receipt/route.ts`, uma chamada bem-sucedida a `/api/receipt`:

1. exige auth por `requireTenantContext(request)` e usa `tenantId` do contexto server-side;
2. lê `tracking_id`, `revenue`, `currency`, `external_order_id`, `product_name` e `notes` do body;
3. resolve a referência como `short_ref` `OA-*` ou como `tracking_id`;
4. consulta `tracking_sessions` filtrando por `tenant_id = tenantId` e por `short_ref` ou `tracking_id`;
5. bloqueia sessão ausente ou expirada;
6. calcula `uniqueExternalId` como `external_order_id` informado ou fallback `receipt:{trackingId}:{uuid}`;
7. insere uma linha em `tracking_events`;
8. chama `writeCanonicalOrder` para inserir `orders`;
9. chama `supabase.rpc("enqueue_decision_job", { p_tenant_id: tenantId })`;
10. retorna `ok: true`, `receipt: true`, `tracking_id`, `order_key` e `idempotency_key`.

Sim: `/api/receipt` cria efeitos reais mesmo em teste quando a chamada chega ao caminho de sucesso. O fallback sem `external_order_id` usa UUID e não é aceitável para smoke controlado por não ser determinístico.

## 4. Mapa de `tracking_events`

`tracking_events` é criado em `app/api/receipt/route.ts` por `supabase.from("tracking_events").insert(...)`.

Campos relevantes inseridos:

- `tenant_id`: vindo do contexto autenticado;
- `ad_id`: vindo da `tracking_session`;
- `tracking_id`: vindo da `tracking_session`;
- `event_type`: `"sale"`;
- `revenue`;
- `metadata.external_order_id`;
- `metadata.outcome_source`: `"manual_receipt"`;
- `metadata.input_reference`;
- `external_id`: `external_order_id` ou `uniqueExternalId`;
- `unique_external_id`: `uniqueExternalId`;
- `provider`: `"receipt"`;
- `raw_payload`;
- `normalization_status`: `"pending"`.

Duplicidade: se o insert retornar `23505`, a rota responde `duplicate: true` sem criar nova entrada. A correlação segura futura depende de `tenant_id + tracking_id + unique_external_id + provider = receipt + event_type = sale + prefixo de smoke`.

Cleanup futuro de `tracking_events` é possível apenas com combinação de filtros. `tenant_id` sozinho não basta. Timestamp sozinho não basta. Prefixo sozinho não basta.

## 5. Mapa de `orders`

`orders` é criado em `lib/orders/writeCanonicalOrder.ts` por `supabase.from("orders").insert(payload)`.

Papel de `writeCanonicalOrder`:

- recebe `tenantId`, `trackingId`, `revenue` e `uniqueExternalId`;
- define `trackingOrderKey = trk:{trackingId}`;
- define `orderKey = uniqueExternalId || trackingOrderKey`;
- tenta até três formatos de payload para tolerar drift de colunas;
- insere `tenant_id`, `tracking_id`, `order_id`, `revenue`, `created_at`, `timestamp`, `updated_at`;
- no primeiro payload também insere `external_order_id: trk:{trackingId}` e `order_value`;
- no segundo payload remove `external_order_id`;
- no terceiro payload remove `order_value`;
- trata erro `23505` como sucesso idempotente.

Chaves de correlação:

- `tenant_id`;
- `tracking_id`;
- `order_id = uniqueExternalId` quando `external_order_id` foi informado na chamada;
- `external_order_id = trk:{trackingId}` apenas se o primeiro formato de payload for aceito;
- `id` da própria linha, depois de consultada.

Para smoke controlado, `external_order_id` determinístico com prefixo deve chegar como `uniqueExternalId`, pois a limpeza de `orders` mais confiável observada nos smokes existentes consulta `orders.order_id = external_order_id_do_smoke`. Mesmo assim, `orders` é revenue canônico: cleanup exige filtro composto e snapshot antes/depois.

## 6. Mapa de `enqueue_decision_job` / `decision_jobs`

`enqueue_decision_job` é chamado em `app/api/receipt/route.ts` logo após `writeCanonicalOrder`, com apenas:

```ts
supabase.rpc("enqueue_decision_job", { p_tenant_id: tenantId })
```

Também há chamadas equivalentes em `app/api/webhooks/sale/route.ts`.

Tabela persistida encontrada:

- `public.decision_jobs` é criada em migration inicial;
- depois é movida para `internal.decision_jobs`;
- acesso público/anon/authenticated é revogado;
- `service_role` recebe acesso;
- funções RPC públicas com `security definer` operam sobre a tabela.

Campos encontrados em migrations:

- `id`;
- `tenant_id`;
- `status`;
- `created_at`;
- `updated_at`;
- `attempts`;
- `started_at`;
- `finished_at`;
- `last_error`.

O RPC atual enfileira por `tenant_id`, com `status = pending`, e em versão posterior usa `on conflict (tenant_id) where status in ('pending', 'processing') do update set updated_at = excluded.updated_at`.

Não foi encontrado `tracking_id`, `order_id`, `external_order_id` ou `unique_external_id` em `internal.decision_jobs` nem nos parâmetros de `enqueue_decision_job`. Portanto, a fila é parcialmente correlacionável por tenant/status/tempo, mas não correlacionável com segurança a um receipt específico.

Classificação: `não correlacionável com segurança`.

Blocker: `E4_BLOCKED_DECISION_JOBS_CORRELATION_UNCLEAR`.

Worker/downstream encontrado: `lib/decision-worker.ts` chama `get_pending_decision_jobs`, executa `run_decision_pipeline` e depois `mark_decision_job_done`. O comentário do arquivo registra que o pipeline de decisão é global, apesar da fila por tenant. Há risco de processamento antes do cleanup e de efeitos indiretos em attribution/radar/decisão sem vínculo limpo com o receipt individual.

## 7. Matriz de artefatos afetados

| Artefato | Criado por | Persistente? | Chaves de correlação | Cleanup seguro hoje? | Risco |
| -------- | ---------- | ------------ | -------------------- | -------------------: | ----- |
| `tracking_events` | `/api/receipt` | Sim | `tenant_id`, `tracking_id`, `unique_external_id`, `provider`, `event_type` | Parcial, com filtros compostos | Duplicidade/cleanup errado se usar tenant ou tempo isolado |
| `orders` | `writeCanonicalOrder` | Sim | `tenant_id`, `tracking_id`, `order_id`, possivelmente `external_order_id` | Parcial, com filtros compostos e snapshot | Revenue canônico; cleanup indevido é crítico |
| `decision_jobs` / `internal.decision_jobs` | `enqueue_decision_job` | Sim | `tenant_id`, `status`, `created_at`, `updated_at`, `id` | Não | Sem `tracking_id`, `order_id` ou `external_order_id` |
| `tracking_sessions` | Pré-fixture ou `/r/[slug]`, não `/api/receipt` | Sim | `tenant_id`, `tracking_id`, `short_ref`, `tracking_link_id` | Apenas se fixture smoke for isolada | Pode ser dado pré-existente necessário ao receipt |
| `tracking_links` | Pré-fixture, não `/api/receipt` | Sim | `tenant_id`, slug/prefixo, id | Apenas se fixture smoke for isolada | Pode pertencer a fluxo real se não for test-only |
| `click_events` | `/r/[slug]`, não `/api/receipt` | Sim | `tenant_id`, `tracking_id`/link quando disponível | Parcial | Pode existir antes do receipt e não deve ser apagado por tenant |
| `attribution_results` | Pipelines/downstream, não insert direto do receipt | Sim | `tenant_id`, `tracking_id`, possivelmente order/click conforme pipeline | Não comprovado | Pode ser gerado por worker antes do cleanup |
| `radar` / serving | Views/materializações/consumo de attribution/orders | Indireto | Depende de `orders`/`attribution_results` | Não aplicável sem mapa próprio | Pode refletir dados antes do cleanup |
| Worker/downstream | `lib/decision-worker.ts` e RPCs de pipeline | Sim/indireto | Job apenas por tenant; pipeline global | Não | Processamento assíncrono e efeitos fora do receipt individual |

## 8. Filtros mínimos de cleanup futuro

Regras gerais:

- `tenant_id` sozinho não basta;
- timestamp sozinho não basta;
- prefixo sozinho não basta;
- cleanup seguro exige combinação de filtros;
- `orders` exige máximo cuidado por ser revenue canônico;
- qualquer `decision_jobs` sem correlação segura bloqueia smoke real.

Filtros mínimos por artefato:

- `tracking_events`: `tenant_id + tracking_id + unique_external_id + provider = receipt + event_type = sale + prefixo origem_smoke_whatsapp_receipt_`.
- `orders`: `tenant_id + tracking_id + order_id = external_order_id determinístico + prefixo origem_smoke_whatsapp_receipt_`, com snapshot por `id` antes/depois.
- `decision_jobs`: não há filtro seguro atual para receipt específico; tenant/status/tempo não basta.
- `tracking_sessions`: somente se criada como fixture de smoke, por `tenant_id + tracking_id + short_ref/tracking_link_id + prefixo/fixture`.
- `tracking_links`: somente se criada como fixture de smoke, por `tenant_id + slug/prefixo + id`.
- `click_events`: somente se criados na fixture, por vínculo explícito com `tracking_id`/link e snapshot.
- `attribution_results`: bloqueado até identificar correlação por `tenant_id + tracking_id + order/click` e provar ausência/presença em pre/post-check.
- `radar`/serving/downstream: bloqueado até decidir como impedir ou auditar atualização derivada.

## 9. Relação com `external_order_id`

`external_order_id` determinístico é obrigatório. Prefixo obrigatório: `origem_smoke_whatsapp_receipt_`.

Não pode usar UUID por chamada, timestamp de processamento, texto livre, `messages[].from` ou `tenant_id` público.

`external_order_id` ajuda a correlacionar `tracking_events.unique_external_id` e `orders.order_id` quando informado no payload. Ele não resolve tudo: `enqueue_decision_job` recebe apenas `tenantId`, e `internal.decision_jobs` não preserva `tracking_id`, `order_id`, `external_order_id` ou `unique_external_id`.

Assim, `external_order_id` só libera smoke futuro se todos os artefatos downstream forem rastreáveis, bloqueáveis ou isolados por contrato executável.

## 10. Critério de permissão/bloqueio para smoke real futuro

Smoke real futuro continua bloqueado se qualquer item abaixo for verdadeiro:

- `decision_jobs` não tem correlação segura;
- cleanup de `orders` não tem filtro seguro;
- cleanup de `tracking_events` não tem filtro seguro;
- worker/downstream pode processar sem contenção;
- não há pre-check;
- não há post-check;
- não há cleanup/checker executável;
- não há ambiente não produção definido;
- não há fixture final;
- não há kill switch ON controlado.

Após este discovery, o smoke real continua bloqueado por `decision_jobs` não correlacionável com segurança e por risco de worker/downstream antes do cleanup.

## 11. Decisão E4D-7

`E4D7_RECEIPT_SIDE_EFFECTS_DISCOVERY_APPROVED_WITH_BLOCKERS`

Blockers:

- `E4_BLOCKED_DECISION_JOBS_CORRELATION_UNCLEAR`;
- `E4_BLOCKED_DECISION_WORKER_DOWNSTREAM_UNCONTAINED`;
- `E4_BLOCKED_CLEANUP_CHECKER_NOT_IMPLEMENTED`;
- `E4_BLOCKED_RECEIPT_SMOKE_REAL_STILL_BLOCKED`.

## 12. Próxima etapa única

`E4D-7B — discovery/contrato específico de decision_jobs antes de preflight`

E4D-7B deve mapear ou contratar, ainda sem writes, como `decision_jobs` poderá ser correlacionado, contido, pausado ou excluído com segurança antes de qualquer preflight ou smoke real.
