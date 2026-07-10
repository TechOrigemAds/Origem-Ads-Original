# WhatsApp Sale Candidate Runtime Data Availability Plan

## 1. Titulo

W2B-2F - WhatsApp Sale Candidate Runtime Data Availability Plan.

## 2. Status e fase

- Status: Discovery documental / plano de disponibilidade de dados.
- Fase OpFlow: Discovery / Plano de Disponibilidade de Dados.
- Classificacao: SENSIVEL.
- Escopo: somente documentar como os dados necessarios para `buildWhatsappSaleCandidateDryRunInput(...)` poderiam ficar disponiveis em uma futura integracao no-write.
- Resultado: nenhum runtime alterado, nenhum teste alterado, nenhum banco tocado.

## 3. Escopo

Arquivo criado: `docs/whatsapp-sale-candidate-runtime-data-availability-plan.md`.

Arquivos runtime modificados: nenhum.

Arquivos de teste modificados: nenhum.

`package.json` modificado: nao.

## 4. Fontes lidas

| Fonte | Funcoes/tipos relevantes | Motivo |
|---|---|---|
| `app/api/webhooks/whatsapp/route.ts` | `POST`, `getPhoneNumberId`, `getBusinessAccountId`, `getFirstMessageId`, `getFirstMessageText`, `getInboundMessages`, `resolveWhatsappTenant`, `persistWhatsappInboundEvent`, `buildWhatsappReceiptCandidate`, `evaluateWhatsappReceiptWriteGate`, `parseMerchantReply`, `buildWhatsappReceiptPayload`, `writeReceiptCore` | Mapear ordem real, disponibilidade de dados, write gate e side effects. |
| `lib/origem-assistant/resolveWhatsappTenant.ts` | `resolveWhatsappTenant` | Provar origem backend de `tenantId`, `mappingId`, `salesSourceId`. |
| `lib/origem-assistant/persistWhatsappInboundEvent.ts` | `PersistWhatsappInboundEventResult`, `persistWhatsappInboundEvent` | Confirmar retorno de deduplicacao e lacuna de preservacao na rota. |
| `lib/origem-assistant/parseMerchantReply.ts` | `ParsedMerchantReply`, `parseMerchantReply` | Confirmar parser puro e campos retornados. |
| `lib/origem-assistant/buildWhatsappSaleCandidateDryRunInput.ts` | `buildWhatsappSaleCandidateDryRunInput`, tipos runtime-like | Confirmar contrato do mapper W2B-2E. |
| `lib/origem-assistant/buildWhatsappSaleCandidateDryRun.ts` | `WhatsappSaleCandidateDryRunInput`, flags no-write | Confirmar input esperado e contrato no-write. |
| `lib/origem-assistant/buildWhatsappSaleCandidateDecision.ts` | decision object | Confirmar campos consumidos e flags sempre false. |
| `lib/origem-assistant/buildWhatsappReceiptCandidate.ts` | `buildWhatsappReceiptCandidate` | Mapear candidate atual antes do gate. |
| `lib/origem-assistant/buildWhatsappReceiptPayload.ts` | `buildWhatsappReceiptPayload` | Mapear adapter que antecede receipt core. |
| `lib/origem-assistant/whatsappReceiptWriteGate.ts` | `evaluateWhatsappReceiptWriteGate` | Confirmar dependencia de env do write gate. |
| `scripts/test-whatsapp-sale-candidate-dry-run.ts` | checks `dry_run_input_mapper_*` | Confirmar smoke do mapper. |
| `scripts/test-whatsapp-sale-candidate-decision.ts` | boundary guard | Confirmar guard cobre helper novo. |
| `docs/whatsapp-sale-candidate-dry-run-integration-discovery.md` | W2B-2D | Confirmar conclusao: nao integrar direto no webhook. |
| `docs/whatsapp-sale-candidate-dry-run-contract.md` | W2B-2C | Confirmar contrato dry-run. |
| `docs/whatsapp-sale-candidate-no-write-contract.md` | W2A/W2B no-write | Confirmar restricoes de candidate. |
| `package.json` | scripts de smoke | Confirmar comandos existentes. |

## 5. Fluxo atual relevante

Ordem real confirmada por codigo em `app/api/webhooks/whatsapp/route.ts`:

```text
POST
-> app secret, content-type, body size
-> HMAC `x-hub-signature-256`
-> JSON parse
-> `hasTenantKey(payload)`
-> `isValidStructure(payload)`
-> `getPhoneNumberId(payload)`
-> `createClient(...)`
-> `resolveWhatsappTenant(...)`
-> for each `getInboundMessages(payload)`:
   -> `persistWhatsappInboundEvent(...)`
   -> resultado usado apenas para warning local
-> `buildWhatsappReceiptCandidate(...)`
-> `evaluateWhatsappReceiptWriteGate()`
-> if `receiptWriteGate.enabled`:
   -> `parseMerchantReply(msgText)`
   -> `buildWhatsappReceiptPayload(...)`
   -> `writeReceiptCore(...)`
-> response JSON
```

Conclusoes:

- `tenantId`, `mappingId` e `salesSourceId`: CONFIRMADO POR CODIGO apos `resolveWhatsappTenant(...)`.
- `phoneNumberId`: CONFIRMADO POR CODIGO antes do resolver por `getPhoneNumberId(payload)`.
- `businessAccountId`: CONFIRMADO POR CODIGO por `getBusinessAccountId(payload)`; `resolveWhatsappTenant` valida mismatch quando mapping possui `business_account_id`.
- `providerMessageId`, `messageType`, `messageText`: CONFIRMADO POR CODIGO por `getInboundMessages(payload)`.
- `messageId`: CONFIRMADO POR CODIGO por `getFirstMessageId(payload)` para primeira mensagem.
- `persistResult`: CONFIRMADO POR CODIGO como variavel local dentro do loop; NAO ENCONTRADO como dado preservado fora do loop.
- `parseMerchantReply(...)`: CONFIRMADO POR CODIGO depois de `evaluateWhatsappReceiptWriteGate()` e dentro de `if (receiptWriteGate.enabled)`.
- Side effects: `resolveWhatsappTenant` le banco; `persistWhatsappInboundEvent` pode escrever inbound quando `WHATSAPP_INBOUND_WRITE_ENABLED === "true"`; `writeReceiptCore` escreve `tracking_events`, chama `writeCanonicalOrder` e `enqueue_decision_job`.

## 6. Onde cada dado existe hoje

- Antes do write gate: tenant context resolvido, `phoneNumberId`, `businessAccountId`, inbound messages, `messageId`/`messageText` da primeira mensagem, receipt candidate atual e `persistResult` local por mensagem.
- Depois do write gate: parser result (`status`, `action`, `reason`, `shortRef`, `amount`, `currency`, `rawText`, `itemIndex`, `externalOrderId`) e receipt payload.
- Nao encontrado no webhook atual: `payloadDigest`, `fromPhoneHash`, `receivedAt`, `trackingId` antes do receipt core, objeto unico contendo `persistResult + parser result + tenantContext`.
- Bloqueador atual para shadow mode: parser result e persistResult nao ficam disponiveis juntos fora do branch do write gate.

## 7. Matriz de disponibilidade de dados

| Dado requerido pelo mapper | Exemplo de campo | Existe hoje? | Ponto do fluxo onde aparece | Antes/depois do write gate | Arquivo/funcao | Confianca | Risco se inventado | Recomendacao |
|---|---|---|---|---|---|---|---|---|
| `tenantId` | `tenantResult.tenantId` | Sim | Apos `resolveWhatsappTenant` | Antes | `route.ts` / `resolveWhatsappTenant` | CONFIRMADO POR CODIGO | Cross-tenant e violacao de RLS/contrato | Usar somente backend resolver. |
| `mappingId` | `tenantResult.mappingId` | Sim | Apos `resolveWhatsappTenant` | Antes | `resolveWhatsappTenant` | CONFIRMADO POR CODIGO | Candidate sem escopo auditavel | Usar somente resolver. |
| `salesSourceId` | `tenantResult.salesSourceId` | Sim | Apos `resolveWhatsappTenant` | Antes | `resolveWhatsappTenant` | CONFIRMADO POR CODIGO | Fonte de venda incorreta | Usar somente resolver. |
| `phoneNumberId` | `phoneNumberId` | Sim | `getPhoneNumberId(payload)` | Antes | `route.ts` | CONFIRMADO POR CODIGO | Mapping errado | Preservar do payload validado e resolver. |
| `businessAccountId` | `businessAccountId` | Sim, quando payload tem `entry[0].id` | `getBusinessAccountId(payload)` | Antes | `route.ts` | CONFIRMADO POR CODIGO | WABA errado se tratado como autoridade isolada | Usar como entrada validada pelo resolver quando mapping exigir. |
| `providerMessageId` | `message.providerMessageId` | Sim | `getInboundMessages(payload)` | Antes | `route.ts` | CONFIRMADO POR CODIGO | Idempotencia falsa | Usar mensagem real. |
| `messageId` | `getFirstMessageId(payload)` | Sim para primeira mensagem | Antes de candidate/receipt | Antes | `route.ts` | CONFIRMADO POR CODIGO | Chave idempotente incorreta | Usar provider id real; nao inventar. |
| `messageType` | `message.messageType` | Sim | `getInboundMessages(payload)` | Antes | `route.ts` | CONFIRMADO POR CODIGO | Parser aplicado a tipo errado | Preservar. |
| `messageText` | `message.messageText` / `getFirstMessageText` | Sim para mensagens text | Antes | Antes | `route.ts` | CONFIRMADO POR CODIGO | PII/candidate falso | Usar sem logar conversa integral. |
| `payloadDigest` | `payloadDigest` | Helper aceita; rota nao popula | Nenhum ponto atual no webhook | N/A | `persistWhatsappInboundEvent`, mapper/dry-run types | NAO ENCONTRADO | Digest falso inutil para auditoria | Nao inventar; fase propria se necessario. |
| `fromPhoneHash` | `fromPhoneHash` | Helper aceita; rota nao popula | Nenhum ponto atual no webhook | N/A | `persistWhatsappInboundEvent`, mapper/dry-run types | NAO ENCONTRADO | PII/hash enganoso | Nao inventar; fase propria se necessario. |
| `receivedAt` | `receivedAt` | Helper aceita; rota nao popula | Nenhum ponto atual no webhook | N/A | `persistWhatsappInboundEvent`, mapper/dry-run types | NAO ENCONTRADO | Timeline falsa | Nao usar `Date.now`; fase propria se necessario. |
| `parserStatus` | `parsed.status` | Sim | `parseMerchantReply` | Depois, hoje | `route.ts`, `parseMerchantReply` | CONFIRMADO POR CODIGO | Estado falso | Tornar disponivel antes do gate em fase futura. |
| `parserAction` | `parsed.action` | Sim | `parseMerchantReply` | Depois, hoje | `parseMerchantReply` | CONFIRMADO POR CODIGO | Venda falsa | Usar output do parser, nunca inferir. |
| `parserReason` | `parsed.reason` | Sim quando aplicavel | `parseMerchantReply` | Depois, hoje | `parseMerchantReply` | CONFIRMADO POR CODIGO | Diagnostico falso | Preservar se existir. |
| `shortRef` | `parsed.shortRef` | Sim quando texto contem ref valida | `parseMerchantReply` | Depois, hoje | `parseMerchantReply` | CONFIRMADO POR CODIGO | Vinculo tracking falso | Usar apenas parser result. |
| `trackingId` | `trackingId` | Nao antes do receipt core | Nao existe no parser atual | N/A | `parseMerchantReply`, `writeReceiptCore` | NAO ENCONTRADO | Vínculo canonico falso | Nao inventar. |
| `amount` | `parsed.amount` | Sim para sale parseada | `parseMerchantReply` | Depois, hoje | `parseMerchantReply` | CONFIRMADO POR CODIGO | Revenue falso | Usar como sinal, nao venda confirmada. |
| `currency` | `parsed.currency` | Sim como `BRL` quando aplicavel | `parseMerchantReply` | Depois, hoje | `parseMerchantReply` | CONFIRMADO POR CODIGO | Moeda/revenue falso | Usar como sinal. |
| `isDuplicate` | `persistResult.status === "duplicate"` | Resultado existe; boolean do mapper nao existe na rota | Dentro do loop persist | Antes | `route.ts`, `persistWhatsappInboundEvent` | CONFIRMADO POR CODIGO para status; INFERENCIA para mapeamento boolean | Duplicidade falsa | Preservar status por mensagem relevante e mapear sem inventar false. |
| `prohibitedPayloadKeys` | `["tenant_id"]` | Existe como contrato/test signal, nao runtime list | Guards atuais rejeitam tenant key antes | Antes | `hasTenantKey`, dry-run adapter | INFERENCIA | Sobrescrever tenant confiavel | Usar apenas sinal de seguranca; nunca autoridade. |

## 8. Dependencia atual do write gate

CONFIRMADO POR CODIGO: `evaluateWhatsappReceiptWriteGate()` e chamado antes de `parseMerchantReply(...)` em `app/api/webhooks/whatsapp/route.ts`.

CONFIRMADO POR CODIGO: `parseMerchantReply(...)` roda dentro de `if (receiptWriteGate.enabled)`.

Leitura: o parser depende do write gate por posicao atual na rota, nao por dependencia interna do parser. `parseMerchantReply` e exportada como funcao pura em `lib/origem-assistant/parseMerchantReply.ts`, recebe `rawText: string`, usa helpers locais deterministas e nao le env, banco, arquivos, fetch ou Supabase.

BLOQUEADOR: enquanto essa posicao nao mudar, qualquer dry-run inserido "depois do parser atual" depende de `ORIGEM_ASSISTANT_WHATSAPP_RECEIPT_WRITES_ENABLED === "true"` e nao serve como shadow mode permanente no-write.

## 9. Analise de opcoes futuras

### Opcao A - Nao integrar ainda

- Descricao: manter mapper + dry-run tests, sem runtime.
- Arquivos futuros: nenhum ou somente docs/tests.
- Side effects: nenhum.
- Risco tenant/idempotencia/PII/write/divergencia: baixo.
- Valor tecnico: preserva contrato e evita acoplar shadow mode ao gate.
- Limitacao: nao prova dados runtime reais no webhook.
- Recomendacao: possivel com ressalvas; suficiente se W2B continuar test-only.

### Opcao B - Capturar `persistResult` sem parser

- Descricao: tornar a deduplicacao disponivel para mapper, mas sem parser result.
- Arquivos futuros: `app/api/webhooks/whatsapp/route.ts` e smoke/guard, se aprovado.
- Side effects: pode alterar apenas variaveis locais; sem write novo.
- Risco: baixo para write, medio para idempotencia se escolher mensagem errada.
- Valor: limitado; sem parser result, shadow mode real fica fraco.
- Recomendacao: descartar como fase isolada; nao entrega candidate util.

### Opcao C - Executar parser puro antes do write gate

- Descricao: chamar `parseMerchantReply(...)` antes do gate somente para produzir signal no-write.
- Parser e puro? CONFIRMADO POR CODIGO.
- Pode alterar resposta HTTP? Nao deveria, se erro inexistente/sem throw e resultado nao mudar response; precisa smoke.
- Pode alterar receipt flow? Sim, se nao reaproveitar o mesmo resultado depois.
- Duplica parsing? Sim, se o branch autorizado continuar chamando parser novamente.
- Como evitar divergencia: nao duplicar; preferir Opcao D.
- Recomendacao: possivel com ressalvas, mas nao preferida se duplicar parsing.

### Opcao D - Reordenar o fluxo para parser antes do gate e reaproveitar resultado

- Descricao: calcular `msgText` e `parsed` antes de `evaluateWhatsappReceiptWriteGate()` ou antes do branch, e usar o mesmo `parsed` tanto para dry-run futuro quanto para receipt flow autorizado.
- Arquivos futuros: no maximo `app/api/webhooks/whatsapp/route.ts`, `scripts/test-whatsapp-sale-candidate-dry-run.ts`, `scripts/test-whatsapp-sale-candidate-decision.ts`.
- Side effects: nenhum write novo se limitado a variaveis locais e mapper/dry-run no-write.
- Risco de alterar comportamento: medio; exige smoke forte de response/status e receipt flow.
- Vantagem: nao duplica parser, evita divergencia e permite shadow mode independente do write gate.
- Recomendacao: preferida para W2B-2G, apenas como microalteracao runtime no-write e com rollback simples.

### Opcao E - Extrair funcao pura de normalizacao/parser signal

- Descricao: criar futura funcao pura que transforme `ParsedMerchantReply` em `parsedSignal`.
- Avaliacao: o mapper W2B-2E ja aceita `parsedSignal`; extrair mais uma funcao pode ser redundante.
- Risco: baixo, mas abstracao prematura.
- Recomendacao: descartar por ora; adicionar somente se a transformacao crescer.

### Opcao F - Integrar depois do parser atual

- Descricao: inserir dry-run depois de `parseMerchantReply` no ponto atual.
- Por que descartado: depende de `receiptWriteGate.enabled`.
- Pode servir para smoke controlado? Sim, com gate ligado, apenas inspecao.
- Por que nao recomendado: nao e shadow mode permanente no-write e cria falsa seguranca.
- Recomendacao: bloquear para runtime shadow mode.

## 10. Recomendacao unica para W2B-2G

Recomendacao: fazer uma microalteracao runtime no webhook para disponibilizar parser result antes do gate, sem integrar writes e sem mudar response HTTP.

Nome da proxima fase: W2B-2G - WhatsApp Sale Candidate Parser Signal Pre-Gate No-Write.

Objetivo: tornar `parsed` e `persistResult` disponiveis juntos para uma futura chamada no-write, sem depender de `ORIGEM_ASSISTANT_WHATSAPP_RECEIPT_WRITES_ENABLED=true`.

Arquivos permitidos sugeridos:

1. `app/api/webhooks/whatsapp/route.ts`
2. `scripts/test-whatsapp-sale-candidate-dry-run.ts`
3. `scripts/test-whatsapp-sale-candidate-decision.ts`

Arquivos proibidos: parser, mapper, adapter, decision object, tenant resolver, persist helper, receipt candidate, write gate, receipt core, order core, attribution, Radar, migrations, package.json.

Alteracoes exatas permitidas para W2B-2G:

- calcular `msgText` e `parsed` uma unica vez antes do branch `if (receiptWriteGate.enabled)`;
- preservar resultado de `persistWhatsappInboundEvent(...)` da mensagem relevante em variavel local sem mudar writes;
- reutilizar o mesmo `parsed` no receipt flow autorizado;
- nao chamar `buildWhatsappSaleCandidateDryRun(...)` ainda, salvo se o envelope W2B-2G explicitamente incluir shadow no-write;
- nao alterar response body/status;
- nao alterar idempotencia inbound.

Smokes obrigatorios:

- `npm run smoke:whatsapp-sale-candidate-decision`
- `npm run smoke:whatsapp-sale-candidate-dry-run`
- smoke atual de webhook WhatsApp, se existir em `package.json`
- `npm run lint`
- `npm run build`
- buscas por writes, flags true, response HTTP alterado e parser duplicado.

Por que nao abre write path: a recomendacao move/calcula parser puro e preserva variaveis locais; nao cria chamada nova a `writeReceiptCore`, `writeCanonicalOrder`, Supabase write, attribution ou Radar.

Por que nao altera response HTTP: W2B-2G deve provar por diff e smoke que o objeto de resposta permanece igual.

Por que nao muda idempotencia: `persistWhatsappInboundEvent` continua sendo chamado no mesmo ponto; apenas seu resultado e preservado localmente.

Por que nao depende do receipt write gate ligado: o parser passa a ser calculado antes do branch do gate, e o receipt flow usa o mesmo resultado somente se o gate permitir.

Critérios de reprovação especificos:

- duplicar parsing sem reaproveitar o mesmo resultado;
- alterar status/body do webhook;
- mover ou alterar `persistWhatsappInboundEvent`;
- chamar dry-run depois do gate e declarar shadow mode;
- adicionar write path;
- usar tenant publico como autoridade;
- inventar `payloadDigest`, `fromPhoneHash`, `receivedAt` ou `trackingId`.

## 11. Contrato de tenant

- `tenantId` nunca vem do payload publico. CONFIRMADO POR CODIGO: `hasTenantKey(payload)` rejeita `tenant_id`, `tenantid` e `x-tenant-id` antes do resolver.
- `tenantContext` so pode nascer apos resolucao backend. CONFIRMADO POR CODIGO: `resolveWhatsappTenant(...)` retorna `tenantId`, `mappingId`, `salesSourceId`.
- Headers publicos nao sao autoridade de tenant. INFERENCIA CONSERVADORA: a rota nao le header de tenant para resolver contexto.
- `prohibitedPayloadKeys` e sinal de seguranca, nunca fonte de propriedades dinamicas.
- `prohibitedPayloadKeys` nunca sobrescreve contexto confiavel.
- Shadow mode futuro nao pode rodar com tenant nao resolvido como valido.

Funcao atual de tenant: `resolveWhatsappTenant` em `lib/origem-assistant/resolveWhatsappTenant.ts`.

Evidencia: a funcao le `whatsapp_phone_number_mappings` por `phone_number_id`, exige mapping ativo e unico, valida `business_account_id` quando configurado, le `sales_sources`, exige provider `whatsapp_assistant`, status ativo e tenant igual ao mapping.

## 12. Contrato de PII

Proibido inventar ou logar:

- telefone completo;
- payload bruto;
- conversa integral;
- token;
- secret;
- HMAC;
- header sensivel.

Campos sensiveis/lacunas:

- `fromPhoneHash`: NAO ENCONTRADO no webhook atual; helper aceita, rota nao popula. Proibido gerar nesta fase.
- `payloadDigest`: NAO ENCONTRADO no webhook atual; helper aceita, rota nao popula. Proibido gerar nesta fase.
- `receivedAt`: NAO ENCONTRADO no webhook atual; helper aceita, rota nao popula. Proibido usar `Date.now` nesta fase.

Se qualquer um desses campos se tornar necessario para runtime, exige fase propria com contrato de PII, fonte dos dados e smoke de ausencia de vazamento.

## 13. Contrato de side effects

| Etapa | Arquivo/funcao | Le banco? | Escreve banco? | Depende de env? | Depende de write gate? | Pode alterar resposta HTTP? | Pode criar receipt? | Pode criar order? | Pode afetar attribution? | Pode afetar Radar? | Observacao |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| Validacoes iniciais | `route.ts` / `POST` | Nao | Nao | Sim, app secret | Nao | Sim, em erro | Nao | Nao | Nao | Nao | HMAC/content-type/body/JSON. |
| Tenant resolver | `resolveWhatsappTenant` | Sim | Nao | Nao | Nao | Sim, se falhar | Nao | Nao | Nao | Nao | Fonte backend de tenant. |
| Inbound persist | `persistWhatsappInboundEvent` | Nao | Condicional | Sim, `WHATSAPP_INBOUND_WRITE_ENABLED` | Nao | Hoje nao, exceto warning interno | Nao | Nao | Nao | Nao | Retorna inserted/duplicate/skipped/error. |
| Receipt candidate | `buildWhatsappReceiptCandidate` | Nao | Nao | Nao | Nao | Sim, via `receiptCandidate`/code atual | Nao | Nao | Nao | Nao | Candidate em memoria, nao sale. |
| Write gate | `evaluateWhatsappReceiptWriteGate` | Nao | Nao | Sim | Nao | Sim, `receiptWriteGateCode` atual | Habilita caminho | Nao direto | Nao direto | Nao direto | Le env. |
| Parser puro | `parseMerchantReply` | Nao | Nao | Nao | Por posicao atual, sim | Nao deveria | Nao | Nao | Nao | Nao | Funcao pura; dependencia do gate e posicional. |
| Receipt payload | `buildWhatsappReceiptPayload` | Nao | Nao | Nao | Sim, hoje | Nao direto | Prepara payload | Nao | Nao | Nao | Funcao pura. |
| Receipt core | `writeReceiptCore` | Sim | Sim | Nao | Sim, hoje | Sim, via resultado | Sim | Sim | Sim, via job | Indireto | Escreve tracking event/order e enfileira job. |
| Order core | `writeCanonicalOrder` | Nao | Sim | Nao | Indireto | Nao direto | Nao | Sim | Nao direto | Indireto | Escreve `orders`. |
| Attribution/Radar | downstream | Sim | Sim/serving | Varia | Indireto | Nao no webhook | Nao | Nao | Sim | Sim | Fora do candidate dry-run. |

## 14. Arquivos candidatos para futura fase

Limite recomendado para W2B-2G: no maximo 3 arquivos.

1. `app/api/webhooks/whatsapp/route.ts` - disponibilizar `parsed` pre-gate e preservar `persistResult` relevante em variavel local.
2. `scripts/test-whatsapp-sale-candidate-dry-run.ts` - smoke do fluxo runtime-like com parser/persistResult pre-gate simulados.
3. `scripts/test-whatsapp-sale-candidate-decision.ts` - boundary guard se o runtime passar a referenciar helper/mapper.

Se a fase precisar de mais que 3 arquivos, dividir: primeiro parser result pre-gate, depois shadow dry-run.

## 15. Plano de validacao futura

Comandos obrigatorios para W2B-2G runtime:

```powershell
git diff --check
git diff --name-only
npm run smoke:whatsapp-sale-candidate-decision
npm run smoke:whatsapp-sale-candidate-dry-run
npm run lint
npm run build
rg -n "writeReceiptCore|writeCanonicalOrder|enqueue_decision_job|insert\(|update\(|delete\(|upsert\(" app/api/webhooks/whatsapp lib/origem-assistant scripts
rg -n "saleConfirmed:\s*true|canWriteOrder:\s*true|canWriteAttribution:\s*true|canEnterRadar:\s*true|canAutoReceipt:\s*true|acceptedForWrite:\s*true|touchedPersistence:\s*true|touchedOrder:\s*true|touchedAttribution:\s*true|touchedRadar:\s*true|touchedReceiptCore:\s*true" app/api/webhooks/whatsapp lib/origem-assistant scripts
rg -n "NextResponse\.json|status:|warning:|receiptWriteGateCode|saleConfirmed|receiptWriteAttempted" app/api/webhooks/whatsapp/route.ts
rg -n "parseMerchantReply" app/api/webhooks/whatsapp/route.ts
rg -n "Date\.now|createHash|createHmac|payloadDigest|fromPhoneHash|receivedAt" app/api/webhooks/whatsapp lib/origem-assistant scripts
```

Tambem executar smoke atual de webhook WhatsApp se existir em `package.json`.

Testes conceituais necessarios:

1. webhook response unchanged;
2. receipt write gate unchanged;
3. parser result consistent;
4. no duplicate parsing drift;
5. inbound idempotency unchanged;
6. no new orders;
7. no attribution;
8. no Radar;
9. no AUTO_RECEIPT;
10. no PII leak.

## 16. Critérios de aprovacao futura

- Parser calculado antes do gate sem depender de `ORIGEM_ASSISTANT_WHATSAPP_RECEIPT_WRITES_ENABLED=true`.
- Mesmo parser result reaproveitado pelo receipt flow autorizado.
- `persistResult` preservado localmente sem alterar chamada de persistencia.
- Response status/body comprovadamente inalterados.
- Nenhum write path novo.
- Nenhum payload/hash/timestamp inventado.
- Tenant context continua vindo apenas de `resolveWhatsappTenant`.
- Smokes decision/dry-run, lint e build passam.

## 17. Critérios de reprovacao futura

- Recomendar ou implementar runtime sem provar independencia do write gate.
- Duplicar parser e permitir drift entre candidate e receipt flow.
- Alterar response HTTP.
- Alterar idempotencia inbound.
- Mover write gate para autorizar mais cedo.
- Criar order, attribution, Radar, AUTO_RECEIPT ou revenue a partir de candidate.
- Inventar `payloadDigest`, `fromPhoneHash`, `receivedAt` ou `trackingId`.
- Usar tenant publico como autoridade.
- Criar migration, endpoint, feature flag ou observabilidade runtime fora de fase propria.

## 18. Riscos remanescentes

- A recomendacao W2B-2G toca runtime; exige envelope proprio e rollback.
- `persistResult` por mensagem relevante precisa regra clara quando houver multiplas mensagens.
- Parser pre-gate pode alterar custo/latencia, ainda que seja puro.
- Response body atual inclui `receiptWriteGateCode`, `saleConfirmed`, `receiptWriteAttempted` quando aplicavel; W2B-2G deve provar que nao muda esses campos.
- `payloadDigest`, `fromPhoneHash`, `receivedAt` continuam ausentes e nao devem ser inventados.

## 19. W2B-2G pode começar?

SIM, com ressalva: somente como microfase runtime no-write para parser signal pre-gate e preservacao local de `persistResult`, sem chamar dry-run no webhook salvo autorizacao explicita no envelope W2B-2G.

Menor escopo seguro:

- `app/api/webhooks/whatsapp/route.ts`: calcular `msgText`/`parsed` uma vez antes do gate e reaproveitar no branch autorizado.
- `scripts/test-whatsapp-sale-candidate-dry-run.ts`: reforcar fixture runtime-like se necessario.
- `scripts/test-whatsapp-sale-candidate-decision.ts`: reforcar boundary guard se necessario.

Bloqueadores:

- Se nao for possivel provar response unchanged, nao avancar.
- Se houver necessidade de mais de 3 arquivos, dividir fase.
- Se o objetivo incluir persistir candidate, criar review queue, schema, endpoint, logs runtime ou metrics, nova fase e obrigatoria.
