# Contrato — Adapter WhatsApp → Receipt Write — WA-FULL-3A

## 1. Estado

WA-FULL-3A e contrato documental.
WA-FULL-3A nao implementa adapter, nao altera runtime, nao ativa gate, nao cria smoke com write.

Declaracoes explicitas:

* sem `/api/receipt` chamado pelo webhook;
* sem `/api/sale`;
* sem `/api/webhooks/sale`;
* sem order;
* sem tracking write;
* sem attribution;
* sem decision job;
* sem radar;
* sem billing;
* sem paywall;
* sem gate ativado;
* sem migration;
* sem schema alterado;
* sem codigo em `app/` ou `lib/` alterado.

## 2. Contexto

Base consolidada:

* WA-FULL-1D: webhook persiste `whatsapp_inbound_events`; mapping real; HMAC; tenant spoofing bloqueado.
* WA-FULL-2A: gate `ORIGEM_ASSISTANT_WHATSAPP_RECEIPT_WRITES_ENABLED` localizado; gate on retorna `whatsapp_receipt_writes_enabled_but_no_write_path_authorized`.
* WA-FULL-2B: `/api/receipt` escreve `tracking_events` + `orders`; chama `enqueue_decision_job`; pode gerar `attribution_results` indiretamente; sem cleanup.
* WA-FULL-2C: `buildWhatsappReceiptCandidate` produz candidate valido quando `shortRef`/`trackingId` e `amount` sao passados explicitamente; `externalOrderIdCandidate` e determinístico; sem adapter existente; `/api/receipt` exige Bearer JWT incompativel com contexto de webhook.

Lacuna central: nao existe funcao que transforme `WhatsappReceiptCandidate` em entrada segura para o receipt core.

## 3. O que o adapter nao e

O adapter descrito aqui:

* nao e fonte canonica de revenue;
* nao substitui `/api/receipt` como endpoint de usuario;
* nao aceita `tenant_id` vindo do payload WhatsApp;
* nao cria order sem gate on, candidate valido, cleanup aprovado e smoke dedicado;
* nao bypassa auth via JWT falso, token copiado ou header injetado;
* nao cria fonte paralela de tracking, order, attribution ou radar;
* nao interpreta texto livre como venda confirmada;
* nao usa `messages[].from`, `display_phone_number` ou nome de contato como autoridade;
* nao e implementado neste documento.

## 4. Tipos conceituais

### 4.1 WhatsappReceiptCandidate (ja implementado)

Produzido por `buildWhatsappReceiptCandidate` em `lib/origem-assistant/buildWhatsappReceiptCandidate.ts`.

Campos relevantes para o adapter:

```
tenantId              — resolvido server-side pelo mapping, nunca do payload
mappingId             — identificador do mapping interno
salesSourceId         — fonte de venda associada ao mapping
phoneNumberId         — identificador do numero WhatsApp, usado na chave de idempotencia
shortRef?             — referencia curta OA-XXXXX validada pelo helper
trackingId?           — UUID de tracking validado pelo helper
amount?               — valor numerico > 0, parsado de fonte estruturada
currency?             — "BRL" quando presente
externalOrderIdCandidate? — "whatsapp:<phoneNumberId>:<messageId>" — determinístico
messageId?            — ID da mensagem Meta, componente da chave de idempotencia
rawConfidence         — "none" | "weak" | "structured"
saleConfirmed         — sempre false no candidate
```

### 4.2 ReceiptWriteInput (a definir na implementacao)

Entrada para o core de write de receipt, construida a partir do candidate. Nunca derivada do payload publico.

Campos obrigatorios:

```
tenantId          — do mapping, ja resolvido, nunca do payload
trackingRef       — shortRef ou "trk:<trackingId>"; nunca inventado
revenue           — candidate.amount, validado > 0
currency          — "BRL"
externalOrderId   — candidate.externalOrderIdCandidate; obrigatorio quando presente
source            — "whatsapp_assistant" (constante controlada, nao derivada do payload)
```

Campos opcionais/auditoria:

```
notes             — tag controlada, ex.: "WhatsApp Inbound Receipt"
messageId         — para audit trail; nao e autoridade de tenant
phoneNumberId     — para audit trail; nao e autoridade de tenant
```

Campos proibidos no ReceiptWriteInput:

```
tenant_id         — nunca campo do body; vem do contexto autenticado
x-tenant-id       — nunca injetado a partir do payload WhatsApp
messages[].from   — proibido como qualquer autoridade
display_phone_number — proibido
```

### 4.3 ReceiptWriteResult (a definir na implementacao)

```
status: "written" | "duplicate" | "skipped" | "error"
idempotencyKey?   — chave usada; presente quando status = "written" ou "duplicate"
orderKey?         — chave de order criada; presente quando status = "written"
reason?           — codigo de erro seguro quando status = "error" ou "skipped"
```

### 4.4 ReceiptWriteSkipped

Retorno quando o gate esta off, o candidate e invalido, tracking nao existe ou qualquer guard falha.
Nao e erro fatal do webhook — o webhook retorna 200 com codigo de skip/gate para o Meta.

## 5. Mapeamento de campos

| Campo do WhatsappReceiptCandidate | Campo do ReceiptWriteInput | Regra |
|---|---|---|
| `candidate.shortRef` | `trackingRef` | direto, se presente |
| `candidate.trackingId` | `trackingRef` como `"trk:<uuid>"` | prefixo `trk:` obrigatorio |
| `candidate.amount` | `revenue` | obrigatorio, validado > 0 |
| `candidate.currency` | `currency` | default `"BRL"` se ausente |
| `candidate.externalOrderIdCandidate` | `externalOrderId` | obrigatorio quando presente; nunca substituir por UUID novo |
| `candidate.messageId` | campo de auditoria | nao e `tracking_id`, nao e tenant |
| `candidate.phoneNumberId` | campo de auditoria | nao e tenant, nao e `tracking_id` |
| `candidate.tenantId` | `tenantId` interno | vem do mapping server-side |

Prioridade para `trackingRef`: `shortRef` tem prioridade sobre `trackingId`. Se ambos presentes e inconsistentes, rejeitar.

## 6. Regras de tenant

* `tenantId` do `ReceiptWriteInput` SEMPRE vem de `candidate.tenantId`, que SEMPRE e resolvido por `resolveWhatsappTenant` a partir do mapping interno.
* Nenhum campo do payload Meta pode definir, sobrescrever ou filtrar o tenant.
* O header `x-tenant-id` nao pode ser derivado de nenhum campo do payload WhatsApp.
* Cross-tenant guard obrigatorio: o lookup de `tracking_sessions` DEVE filtrar por `tenant_id` resolvido do mapping antes de aceitar `trackingRef`.
* Mismatch entre tenant do mapping e tenant da tracking session DEVE bloquear o write, nao silenciar.
* Blocker ativo: `E4_BLOCKED_CROSS_TENANT_GUARD_REQUIRED` (a ser fechado em implementacao propria).

## 7. Regras de idempotencia

* A chave de idempotencia do receipt WhatsApp e `candidate.externalOrderIdCandidate`.
* Formato determinístico: `"whatsapp:<phoneNumberId>:<messageId>"`.
* Se `messageId` estiver ausente e `providerEventId` presente, usar `"whatsapp:<phoneNumberId>:<providerEventId>"`.
* Se ambos ausentes, o candidate NAO deve gerar write — retornar `ReceiptWriteSkipped` com `reason: "missing_idempotency_key"`.
* Nunca substituir `externalOrderIdCandidate` por UUID gerado em runtime quando o messageId existe.
* Duplicata detectada por constraint `23505` em `tracking_events (tenant_id, unique_external_id)` deve retornar `status: "duplicate"` — nao e erro.
* Blocker ativo: `E4_BLOCKED_IDEMPOTENCY_CONTRACT_REQUIRED` (referenciado em E3C, ainda aberto).

## 8. Regras de autorizacao

* O webhook WhatsApp usa service role key — nao possui Bearer JWT de usuario autenticado.
* `/api/receipt` exige `requireTenantContext` com Bearer JWT — portanto, o webhook NAO DEVE chamar `/api/receipt` via HTTP.
* O write path autorizado para o webhook e uma funcao interna (nao um endpoint HTTP) que:
  * recebe `ReceiptWriteInput` com `tenantId` ja resolvido;
  * executa diretamente a logica de insert em `tracking_events` e `orders`;
  * usa o Supabase admin client com service role;
  * nao passa por camada de auth HTTP;
  * e explicitamente autorizada por gate proprio.
* Essa funcao interna ainda nao existe — sua criacao e objeto de etapa futura propria.
* Alternativa documentada mas nao aprovada: extrair `writeReceiptCore` de `app/api/receipt/route.ts` como funcao shared. Qualquer extracao exige prompt proprio, contrato proprio e smoke dedicado.

## 9. Regras de gate

Gate atual: `ORIGEM_ASSISTANT_WHATSAPP_RECEIPT_WRITES_ENABLED`.

Write WhatsApp so pode ocorrer quando TODOS os seguintes forem verdadeiros simultaneamente:

1. `ORIGEM_ASSISTANT_WHATSAPP_RECEIPT_WRITES_ENABLED === "true"` no ambiente servidor.
2. Candidate valido: `buildWhatsappReceiptCandidate` retornou `ok: true`.
3. Adapter implementado: funcao interna de write existe e foi aprovada em prompt proprio.
4. Idempotencia garantida: `externalOrderIdCandidate` presente.
5. Cross-tenant guard ativo: lookup de `tracking_sessions` filtrado por tenant do mapping.
6. Smoke controlado aprovado: smoke com cleanup em tenant isolado passou.
7. Cleanup definido e testado.

Gate on sozinho sem os demais criterios NAO autoriza write.
O codigo atual retorna `whatsapp_receipt_writes_enabled_but_no_write_path_authorized` quando o gate esta on — esse comportamento e correto e deve ser preservado ate que todos os criterios acima sejam atendidos.

## 10. Side effects proibidos antes dos criterios serem atendidos

* Criar `tracking_events` sem cleanup definido.
* Criar `orders` sem smoke controlado aprovado.
* Chamar `enqueue_decision_job` sem controle de cleanup de `decision_jobs`.
* Gerar `attribution_results` sem rastreabilidade de origem WhatsApp.
* Tocar radar, billing, paywall ou dashboard.
* Criar tracking write duplicado sem constraint de idempotencia ativa.

## 11. Estrategia de implementacao segura (ordem obrigatoria)

1. Implementar cross-tenant guard para lookup de `tracking_sessions` por tenant do mapping.
2. Definir e testar cleanup seguro para tenant isolado de smoke.
3. Implementar funcao interna `writeWhatsappReceipt(input: ReceiptWriteInput)` (nao endpoint).
4. Smoke controlado em tenant isolado: write + cleanup + idempotencia.
5. Conectar adapter ao webhook sob gate `ORIGEM_ASSISTANT_WHATSAPP_RECEIPT_WRITES_ENABLED`.
6. Smoke no Preview.
7. So entao considerar producao limitada com gate proprio.

Cada item e objeto de prompt proprio, contrato proprio e aprovacao explicita.

## 12. Criterios de aprovacao futura para implementacao

* Cross-tenant guard implementado e testado.
* Cleanup script implementado e testado em tenant isolado.
* `writeWhatsappReceipt` nao chama `/api/receipt` via HTTP.
* `writeWhatsappReceipt` nao aceita `tenant_id` do payload.
* `externalOrderIdCandidate` e chave obrigatoria para write.
* Duplicate retorna sucesso idempotente, nao erro.
* `saleConfirmed` nunca aparece como `true` no candidate.
* Gate on sozinho nao dispara write sem candidate valido.
* Smoke com write e cleanup em tenant isolado passou.
* `git diff --check` limpo.
* Nenhum arquivo fora do escopo alterado.

## 13. Criterios de reprovacao futura

* Qualquer campo de tenant derivado do payload WhatsApp.
* Bearer JWT injetado ou simulado no webhook.
* `/api/receipt` chamado via HTTP pelo webhook.
* Write sem `externalOrderIdCandidate`.
* Write sem cross-tenant guard.
* Write sem cleanup aprovado.
* `saleConfirmed: true` em qualquer candidate.
* Fonte paralela de revenue, order ou attribution.
* Gate ativado sem todos os criterios do item 9 atendidos.

## 14. Riscos remanescentes

| Risco | Severidade | Blocker relacionado |
|---|---|---|
| Funcao interna de write ainda nao existe | Alto | `E4_BLOCKED_RECEIPT_WRITE_PATH_NOT_AUTHORIZED` |
| Cleanup para smoke com write nao existe | Alto | `E4_BLOCKED_CLEANUP_SCRIPT_NOT_IMPLEMENTED` |
| `enqueue_decision_job` dispara pipeline assincrono sem controle de rollback | Alto | `E4_BLOCKED_DECISION_JOBS_CLEANUP_UNCLEAR` |
| Tenant de teste isolado para smoke nao definido | Alto | `E4_BLOCKED_TEST_TENANT_NOT_FINAL` |
| Smoke de receipt cria order real sem cleanup | Alto | `E4_BLOCKED_RECEIPT_SMOKE_CREATES_REAL_ORDER` |
| `buildWhatsappReceiptCandidate` nao extrai tracking/amount do texto livre — candidate so e valido com campos explicitos | Medio | sem blocker formal; limitacao de design da V1 |
| `rawConfidence: "structured"` para mensagens de `FREE_TEXT_ONLY_SIGNALS` sem valor estruturado pode ser contra-intuitivo | Baixo | sem blocker formal |

## 15. Relacao com blockers E4

| Blocker | Estado | O que fecha |
|---|---|---|
| `E4_BLOCKED_RECEIPT_WRITE_PATH_NOT_AUTHORIZED` | Aberto | Funcao interna `writeWhatsappReceipt` aprovada e testada |
| `E4_BLOCKED_CLEANUP_SCRIPT_NOT_IMPLEMENTED` | Aberto | Script de cleanup em tenant isolado aprovado |
| `E4_BLOCKED_DECISION_JOBS_CLEANUP_UNCLEAR` | Aberto | Politica de cancelamento/rollback de `decision_jobs` definida |
| `E4_BLOCKED_TEST_TENANT_NOT_FINAL` | Aberto | Tenant isolado de smoke definido e aprovado |
| `E4_BLOCKED_RECEIPT_SMOKE_CREATES_REAL_ORDER` | Aberto | Smoke controlado com cleanup aprovado |

## 16. Decisao WA-FULL-3A

`WA_FULL_3A_ADAPTER_CONTRACT_APPROVED_NO_IMPLEMENTATION`

Justificativa: o contrato define a lacuna com precisao suficiente para guiar a proxima implementacao sem abrir escopo antecipado. Os blockers sao conhecidos, o mapeamento e claro, a barreira de auth esta reconhecida e a ordem de implementacao e conservadora.

## 17. Proxima etapa

`WA-FULL-4A — cross-tenant guard para lookup de tracking_sessions pelo tenant do mapping WhatsApp`

A proxima etapa:

* nao deve implementar `writeWhatsappReceipt`;
* nao deve ativar gate;
* nao deve criar smoke com write real;
* deve apenas implementar e testar o guard de cross-tenant para o lookup de `tracking_sessions`;
* deve provar que mismatch bloqueia antes de qualquer write.
