# Gate Final - Checker Plan-Only Fixture/Cleanup - Origem Assistant E4D-9BG

## 1. Estado

E4D-9BG e gate documental. Esta etapa registra o fechamento tecnico do checker `fixture-checker-plan` sem executar smoke, endpoint, SQL, Supabase remoto, cleanup ou qualquer write real.

Este documento foi criado:

- sem `/api/receipt`;
- sem `/api/sale`;
- sem `/api/webhooks/sale`;
- sem `/r/[slug]`;
- sem endpoint real;
- sem Supabase remoto;
- sem SQL;
- sem criar dados;
- sem cleanup;
- sem worker;
- sem migration;
- sem alteracao de runtime;
- sem alteracao de `.env.local`;
- sem liberar smoke real.

## 2. Base herdada

E4D-9A aprovou o contrato operacional:

`E4D9A_FIXTURE_CHECKER_CLEANUP_CONTRACT_APPROVED_NO_EXECUTION`

E4D-9B implementou o checker local em:

- `scripts/run-whatsapp-receipt-controlled-smoke.ts`;
- `scripts/test-whatsapp-receipt-controlled-smoke-plan.ts`.

Base ja registrada pelas etapas anteriores:

- `internal.decision_jobs.source_event_id` existe e e nullable;
- a RPC `public.enqueue_decision_job(p_tenant_id uuid, p_source_event_id text default null)` existe;
- `/api/receipt` passa `p_source_event_id` quando existe `external_order_id` deterministico;
- o fallback UUID legado nao vira `source_event_id`;
- `source_event_id` e chave de auditoria/checker/cleanup, nao fonte canonica de revenue, attribution ou radar.

Smoke real continua bloqueado.

## 3. Checker implementado

O modo implementado e:

`fixture-checker-plan`

Contrato registrado:

- plan-only;
- JSON sanitizado;
- sem rede;
- sem banco;
- sem endpoint;
- sem Supabase client;
- sem service role;
- sem SQL;
- sem cleanup real;
- sem write real.

O output preserva:

- `writePathAuthorized: false`;
- `receiptCallPlanned: false`;
- `supabasePlanned: false`;
- `cleanupPlanned: false`;
- `executeControlledBlocked: true`;
- `notProofOfRealDatabase: true`.

Em caso invalido, o checker retorna bloqueio com `reasonCode`/`blockCode` estavel, sem stack trace e sem segredo.

## 4. Identificadores

Prefixo obrigatorio:

`origem_smoke_whatsapp_receipt_`

Formato deterministico de `externalOrderId`:

`origem_smoke_whatsapp_receipt_whatsapp:{phone_number_id}:{business_account_id_or_none}:{message_id_or_provider_event_id}:{tracking_id_or_short_ref}`

Contrato:

- `expectedSourceEventId === externalOrderId`;
- `message_id` tem preferencia sobre `provider_event_id`;
- `tracking_id` tem preferencia sobre `short_ref`;
- `business_account_id` pode ser `none`;
- sem UUID novo;
- sem timestamp de processamento;
- sem texto livre;
- sem `messages[].from`;
- sem tenant publico.

## 5. Planos emitidos

O checker emite plano, nao execucao.

### Pre-check plan

Planeja confirmar:

- tenant de teste;
- auth de teste vinculada ao tenant;
- tracking link/session;
- sales source `whatsapp_assistant`;
- mapping WhatsApp;
- ausencia previa de `orders`;
- ausencia previa de `tracking_events`;
- ausencia previa de `internal.decision_jobs`;
- ausencia de residuos por prefixo;
- garantia de que cliente real nao sera tocado.

### Post-check plan

Planeja validar:

- order esperada ou idempotencia equivalente;
- tracking event esperado;
- decision job com `source_event_id`;
- replay sem duplicar order;
- mismatch cross-tenant bloqueado;
- ausencia de artefatos fora do tenant/prefixo.

### Cleanup plan

Planeja filtros seguros para:

- `orders`;
- `tracking_events`;
- `internal.decision_jobs`;
- `tracking_sessions`;
- `tracking_links`;
- `whatsapp_phone_number_mappings`;
- `sales_sources`.

Proibicoes preservadas:

- sem `TRUNCATE`;
- sem delete por tenant isolado;
- sem delete por timestamp isolado;
- sem cascade;
- sem producao;
- sem dado de cliente real;
- parar se qualquer filtro for incerto.

## 6. Bloqueios preservados

Continuam bloqueados:

- `environment=production`;
- flags perigosas de write, endpoint, Supabase, service role, DB URL ou cleanup;
- `execute-controlled`;
- chamada real a endpoint;
- Supabase remoto;
- SQL;
- cleanup real;
- worker manual;
- smoke real;
- cliente real;
- uso de UUID/timestamp como `source_event_id`.

O checker pode planejar artefatos por nome (`orders`, `tracking_events`, `internal.decision_jobs`), mas nao executa DML nem cleanup.

## 7. Evidencias de validacao

Validações reportadas em E4D-9B:

- `npx tsx scripts/test-whatsapp-receipt-controlled-smoke-plan.ts` PASS 63 checks;
- `npx tsx scripts/test-whatsapp-receipt-write-gate.ts` PASS 25/25;
- `npx tsx scripts/test-whatsapp-inbound-receipt-candidate-dry-run.ts` PASS 14/14;
- `npx tsx scripts/test-whatsapp-receipt-candidate.ts` PASS 21/21;
- `npx tsx scripts/test-whatsapp-tenant-resolver.ts` PASS 10/10;
- `npx tsx scripts/test-whatsapp-webhook-verification.ts` PASS 10/10;
- `npm run lint` PASS com 3 warnings preexistentes;
- `npm run build` PASS;
- `git diff --check` PASS.

Buscas locais deste gate confirmaram:

- sem `fetch(`;
- sem `createClient`;
- sem `@supabase/supabase-js`;
- sem `SUPABASE`/`SERVICE_ROLE`/`service_role`;
- sem endpoint real nos scripts E4D-9B;
- sem DML real nos scripts E4D-9B.

Nao houve smoke real.

## 8. Limitacoes

O checker nao prova banco real.

O checker nao prova existencia real de:

- tenant de teste;
- auth/bearer/session de teste;
- tracking link/session;
- sales source;
- mapping WhatsApp;
- order;
- tracking event;
- decision job.

O checker nao executa cleanup, nao valida `/api/receipt` em runtime e nao prova dashboard/radar/attribution.

O primeiro write real continua exigindo prompt proprio, com ambiente, fixture, pre-check, post-check, cleanup/rollback e criterios de parada.

## 9. Decisao

`E4D9BG_FIXTURE_CHECKER_PLAN_GATE_APPROVED_NO_ENDPOINT_NO_WRITES`

Racional: o checker `fixture-checker-plan` existe como planejador local zero-write, calcula identificador deterministico, emite planos de pre-check/post-check/cleanup, preserva bloqueios de endpoint/Supabase/SQL/cleanup real e nao libera `execute-controlled`.

## 10. Proxima etapa unica

`E4D-10A - preflight de fixture real de teste no banco, sem /api/receipt`
