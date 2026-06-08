# Preflight - Primeiro Smoke Controlado /api/receipt - Origem Assistant E4D-9

## 1. Estado

E4D-9 e preflight documental para decidir prontidao operacional. Esta etapa nao executa smoke.

Este registro foi produzido:

- sem `/api/receipt`;
- sem `/api/sale`;
- sem `/api/webhooks/sale`;
- sem `/r/[slug]`;
- sem endpoint real;
- sem criar order;
- sem criar `tracking_events`;
- sem criar `decision_jobs`;
- sem executar worker;
- sem cleanup;
- sem SQL;
- sem Supabase remoto;
- sem migration;
- sem alteracao de codigo;
- sem alteracao de schema;
- sem alteracao de `.env.local`;
- sem commit automatico.

## 2. Base ja pronta

Base de schema/RPC registrada em E4D-8G:

- as quatro migrations pendentes foram aplicadas em producao/provavel producao `Origem Ads MVP` (`kyct...gilp`);
- `internal.decision_jobs.source_event_id` existe, e `text` e nullable;
- indices de lookup/ativo por `source_event_id` foram confirmados manualmente;
- `public.enqueue_decision_job(p_tenant_id uuid, p_source_event_id text default null)` existe;
- chamadas antigas com apenas `p_tenant_id` permanecem compativeis;
- backup do apply foi logico/manual, com `schema.sql` e `data.sql` fora do repo; `roles.sql` falhou/ficou zerado.

Base runtime registrada em E4D-8:

- commit `b2bf984 feat(origem-assistant): correlate receipt decision jobs`;
- `/api/receipt` passa `p_source_event_id` para `enqueue_decision_job`;
- origem de `p_source_event_id`: `uniqueExternalId` somente quando existe `externalOrderIdRaw`;
- fallback legado `receipt:{trackingId}:{uuid}` fica `null` para `source_event_id`;
- `source_event_id` e chave de auditoria/checker/cleanup, nao fonte canonica de revenue, attribution ou radar.

Base de script/local:

- `scripts/run-whatsapp-receipt-controlled-smoke.ts` existe com modos `plan-only`, `dry-run-local` e `execute-controlled`;
- `plan-only` e default e mantem `writePathAuthorized`, `receiptCallPlanned`, `supabasePlanned` e `cleanupPlanned` como `false`;
- `dry-run-local` usa fakes locais em memoria e declara `notProofOfRealDatabase`;
- `execute-controlled` existe como valor de modo, mas bloqueia com `whatsapp_controlled_smoke_mode_blocked`;
- scripts antigos de receipt real existem, mas chamam endpoint/Supabase e nao sao autorizados neste preflight.

## 3. Matriz de requisitos

| Requisito | Status | Evidencia | Risco | Proxima acao |
| --- | --- | --- | --- | --- |
| Ambiente autorizado | Bloqueado | E4D-2 proibe producao; `.env.local` aponta para producao/provavel producao em historico da frente | Write real em cliente/ambiente errado | Definir ambiente nao producao ou excecao operacional propria |
| Tenant de teste inequivoco | Bloqueado | `docs/origem-assistant-whatsapp-test-tenant-auth-cleanup-discovery.md` nao encontrou tenant canonico da frente | Tenant real pode ser afetado | Contratar fixture de tenant de smoke |
| Auth/bearer/session de teste | Parcial | Smokes antigos criam usuario e sessao, mas nao ha auth canonica aprovada para esta frente | Bearer errado resolve tenant errado | Contratar fixture de auth e prova de `requireTenantContext` |
| Tracking link/session de teste | Parcial | `/r/[slug]` cria `tracking_sessions` e tenta `click_events`; scripts antigos conseguem criar fixture | Criacao de artefatos reais antes do receipt | Definir se fixture sera preexistente ou criada com cleanup proprio |
| Mapping WhatsApp de teste | Bloqueado | Discovery anterior nao encontrou mapping real de teste contratado | Mapping real de cliente pode ser usado por engano | Contratar mapping `whatsapp_phone_number_mappings` de smoke |
| Sales source de teste | Bloqueado | Plano exige `sales_source` `whatsapp_assistant`; nao ha fonte canonica aprovada para este smoke | Fonte real/inativa/cross-tenant | Contratar sales source de smoke e checks de provider/status |
| `external_order_id` deterministico | Pronto para plano | Script calcula prefixo `origem_smoke_whatsapp_receipt_` sem UUID/timestamp | Sem fixture real ainda nao prova banco | Usar o formato contratado no prompt futuro |
| `/api/receipt` envia `p_source_event_id` | Pronto estatico | `app/api/receipt/route.ts` envia `p_source_event_id: decisionJobSourceEventId` | Ainda sem prova runtime real | Validar em smoke futuro somente apos gates |
| `decision_jobs` correlacionavel | Parcial | Schema/RPC agora aceita `source_event_id`; E4D-8G confirma post-check manual | Ainda sem job real de smoke criado/provado | Definir post-check por `tenant_id + source_event_id` |
| Cleanup/rollback executavel | Bloqueado | E4D-0C e contrato; nao ha script/execucao de cleanup aprovado | Residuo em `orders`, `tracking_events`, `decision_jobs` | Criar contrato/checker/cleanup executavel antes do smoke |
| Post-check de `orders` | Parcial | Chaves conhecidas: `tenant_id + tracking_id + order_id/external_order_id` com prefixo | Query/checker nao implementado neste fluxo | Contratar post-check read-only antes/depois |
| Post-check de `tracking_events` | Parcial | Chaves conhecidas: `tenant_id + tracking_id + unique_external_id + provider=receipt` | Query/checker nao implementado neste fluxo | Contratar post-check read-only antes/depois |
| Post-check de `decision_jobs` | Parcial | Nova chave: `tenant_id + source_event_id` | Worker pode processar antes do checker | Contratar politica de worker e checker |
| Criterio de parada | Parcial | Contratos listam blockers e deletes proibidos | Ainda nao ha script operacional aplicando stop conditions | Definir stop conditions no prompt de execucao |
| `execute-controlled` | Bloqueado | Script retorna `whatsapp_controlled_smoke_mode_blocked` | Nao ha modo real autorizado | Implementar/liberar em etapa propria, se gates fecharem |
| Backup/risco aceitos | Parcial | Backup logico/manual existe, mas `roles.sql` falhou e nao ha backup gerenciado | Restore manual e sem roles | Exigir ciencia operacional no prompt futuro |

## 4. Respostas objetivas

1. O primeiro smoke controlado deve usar producao ou nao? Nao agora. Producao/provavel producao continua bloqueada para smoke real sem tenant/auth/fixture/cleanup inequivocos e prompt proprio.
2. Existe tenant de teste aprovado? Nao.
3. Existe auth/bearer/session de teste aprovado? Parcial: ha caminho candidato em smokes antigos, mas nao fixture aprovada desta frente.
4. Existe tracking link/session de teste aprovado? Parcial: ha caminho candidato, mas cria dados reais e nao esta fechado como fixture.
5. Existe mapping WhatsApp de teste aprovado? Nao.
6. Existe sales_source de teste aprovado? Nao.
7. Existe `external_order_id` deterministico aprovado? Sim para plano/script, com prefixo `origem_smoke_whatsapp_receipt_`; ainda sem prova runtime real.
8. Existe cleanup/rollback operacional executavel? Nao.
9. `decision_jobs` agora e correlacionavel por `source_event_id`? Sim para chamadas com `external_order_id` deterministico, mas ainda sem prova de smoke real.
10. Existe post-check seguro para `orders`, `tracking_events` e `decision_jobs`? Parcial: filtros estao contratados, checker executavel ainda nao.
11. Existe criterio para parar se algo falhar? Parcial: criterios documentais existem; falta incorporacao operacional em prompt/script.
12. O script `execute-controlled` existe ou ainda esta bloqueado? Existe como modo, mas esta bloqueado.
13. O `dry-run-local` prova algo suficiente ou so simula? So simula; ele prova guards/fakes locais e nao prova banco real.
14. Qual e o minimo seguro para o proximo passo? Fechar contrato/fixture operacional de tenant, auth, tracking, mapping, sales source, checker e cleanup sem chamar `/api/receipt`.
15. O smoke real pode ser autorizado agora ou ainda nao? Ainda nao.

## 5. Decisao sobre smoke real

`BLOCKED_PENDING_TEST_TENANT_AUTH_CLEANUP_AND_EXECUTE_CONTROLLED_SCRIPT`

Racional:

- a integracao `source_event_id` removeu o blocker principal de correlacao da fila;
- porem a frente ainda nao tem tenant/auth/mapping/sales_source de teste aprovados;
- cleanup/rollback e checker continuam documentais, nao executaveis;
- `execute-controlled` permanece bloqueado por design;
- primeiro write real em `/api/receipt` ainda poderia criar `orders`, `tracking_events`, `decision_jobs`, `tracking_sessions`, `tracking_links` e `click_events` sem plano operacional fechado.

## 6. Proxima etapa unica

`E4D-9A - contrato de fixture tenant/auth/mapping/sales_source + checker/cleanup executavel, sem /api/receipt`

E4D-9A deve permanecer sem endpoint e sem writes, mas deve fechar:

- ambiente autorizado;
- tenant de smoke;
- usuario/auth de smoke;
- tracking link/session ou fixture preexistente;
- mapping WhatsApp de smoke;
- sales source de smoke;
- queries de pre-check e post-check;
- politica de worker/downstream;
- cleanup/rollback executavel ou decisao explicita de residuo controlado;
- criterios de parada antes de liberar qualquer prompt de execucao.

## 7. Bloqueios explicitos

Continuam bloqueados:

- producao sem tenant de teste inequivoco;
- cliente real;
- tenant real de cliente;
- mapping real de cliente;
- sales source real de cliente;
- cleanup incerto;
- delete por tenant isolado;
- delete por timestamp isolado;
- endpoint real sem prompt proprio;
- `/api/receipt`;
- `/api/sale`;
- `/api/webhooks/sale`;
- `/r/[slug]`;
- `execute-controlled`;
- smoke real;
- uso do fallback UUID de `/api/receipt` como `source_event_id`;
- interpretar `dry-run-local` como prova de banco real.
