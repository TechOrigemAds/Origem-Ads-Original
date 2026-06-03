# Registro — E4D-1G Kill Switch Runtime Gate — WhatsApp Receipt Writes

## 1. Estado

E4D-1G e gate final documental da implementacao E4D-1.

Explicitamente:

- sem `/api/receipt`;
- sem `/api/sale`;
- sem `/api/webhooks/sale`;
- sem order;
- sem `tracking_events`;
- sem Core v0 runtime;
- sem `conversation_events`;
- sem cleanup;
- sem smoke com order;
- sem Meta real;
- sem Supabase.

## 2. Base validada

- E4-KILL contratou a flag `ORIGEM_ASSISTANT_WHATSAPP_RECEIPT_WRITES_ENABLED`;
- E4D-1 implementou helper server-side;
- E4D-1 integrou gate na rota WhatsApp;
- E4D-1 manteve `saleConfirmed: false`;
- E4D-1 manteve `warning: "no_writes_no_receipt_no_core"`;
- E4D-1 nao abriu write path.

## 3. Comportamento da flag

- env ausente = off;
- env vazia = off;
- `"false"` = off;
- `"TRUE"` = off;
- `"1"` = off;
- qualquer valor diferente de `"true"` = off;
- `"true"` = `enabled_but_no_write_path_authorized`;
- ON sozinho nao libera write.

## 4. Evidencia de zero writes

- ausencia de `/api/receipt` na rota/helper;
- ausencia de `/api/sale`;
- ausencia de `/api/webhooks/sale`;
- ausencia de `writeCanonicalOrder`;
- ausencia de `insert`/`upsert`/`delete`;
- ausencia de `orders`/`tracking_events`/`conversation_events` como runtime write;
- unico `.update(` encontrado: `createHmac(...).update(rawBody...)`, falso positivo seguro de HMAC.

## 5. Resultado das validacoes

- `scripts/test-whatsapp-receipt-write-gate.ts`: PASS
- `scripts/test-whatsapp-inbound-receipt-candidate-dry-run.ts`: PASS
- `scripts/test-whatsapp-receipt-candidate.ts`: PASS
- `scripts/test-whatsapp-tenant-resolver.ts`: PASS
- `scripts/test-whatsapp-webhook-verification.ts`: PASS
- `scripts/test-whatsapp-inbound-real-dry-run.ts`: PASS
- `npm run lint`: PASS, com warnings preexistentes fora do escopo
- `npm run build`: PASS
- buscas `rg` de seguranca: PASS
- `git diff --check`: PASS

## 6. O que continua bloqueado

Continuam bloqueados:

- `/api/receipt`;
- order;
- `tracking_events`;
- `conversation_events`;
- Core v0 runtime;
- attribution real;
- radar update real;
- smoke com order;
- cleanup operacional;
- producao limitada;
- E4D real com write.

## 7. Blockers remanescentes

- `E4_BLOCKED_RECEIPT_WRITE_PATH_NOT_AUTHORIZED`
- `E4_BLOCKED_SMOKE_PLAN_NOT_APPROVED`
- `E4_BLOCKED_CLEANUP_SCRIPT_NOT_IMPLEMENTED`
- `E4_BLOCKED_DECISION_JOBS_CLEANUP_UNCLEAR`
- `E4_BLOCKED_TEST_TENANT_NOT_FINAL`
- `E4_BLOCKED_WHATSAPP_TEST_MAPPING_NOT_DEFINED`
- `E4_BLOCKED_RECEIPT_SMOKE_CREATES_REAL_ORDER`

## 8. Decisao E4D-1G

`E4D1G_KILL_SWITCH_RUNTIME_GATE_APPROVED_ZERO_WRITES`

## 9. Proxima etapa unica

`E4D-2 — plano documental do smoke controlado /api/receipt, ainda sem execucao`

A proxima etapa:

- nao deve executar `/api/receipt`;
- nao deve criar order;
- nao deve criar `tracking_events`;
- deve apenas planejar o smoke controlado;
- deve amarrar tenant/auth/mapping/cleanup/idempotencia/cross-tenant/kill switch.
