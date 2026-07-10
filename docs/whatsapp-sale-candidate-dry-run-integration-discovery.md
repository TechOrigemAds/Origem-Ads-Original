# WhatsApp Sale Candidate Dry-Run Integration Discovery

## 1. Titulo

W2B-2D - WhatsApp Sale Candidate Dry-Run Integration Discovery.

## 2. Status e fase

- Status: Discovery documental read-only sobre runtime.
- Fase OpFlow: Discovery / Mapeamento Estrito.
- Classificacao: SENSIVEL.
- Conclusao: CONFIRMADO POR CODIGO que o dry-run ainda nao esta integrado ao webhook runtime.
- Limite: este documento nao implementa integracao, nao altera webhook, nao cria persistencia, nao cria endpoint, nao cria migration e nao cria write path.

## 3. Escopo

Escopo executado: ler codigo e docs existentes, mapear o fluxo real e escolher um ponto futuro preferido ou bloqueador.

Arquivo criado: `docs/whatsapp-sale-candidate-dry-run-integration-discovery.md`.

Arquivos runtime modificados: nenhum.

## 4. Fontes lidas

| Fonte | Funcoes/simbolos relevantes | Motivo da leitura |
|---|---|---|
| `app/api/webhooks/whatsapp/route.ts` | `GET`, `POST`, `hasTenantKey`, `isValidStructure`, `getPhoneNumberId`, `getBusinessAccountId`, `getInboundMessages`, `isValidSignature` | Entry point real, validacoes, ordem do fluxo, side effects e eventual chamada de receipt core. |
| `app/api/whatsapp/mappings/route.ts` | `GET`, `POST`, `requireTenantContext` | Confirmar contrato de mapping autenticado e rejeicao de tenant vindo do body. |
| `lib/origem-assistant/resolveWhatsappTenant.ts` | `resolveWhatsappTenant` | Provar tenant/mapping/sales source resolvidos no backend. |
| `lib/origem-assistant/persistWhatsappInboundEvent.ts` | `persistWhatsappInboundEvent`, `WHATSAPP_INBOUND_WRITE_FLAG` | Mapear persistencia inbound, dados gravados e deduplicacao por erro `23505`. |
| `lib/origem-assistant/parseMerchantReply.ts` | `parseMerchantReply` | Mapear parser status/action/reason/shortRef/amount/currency. |
| `lib/origem-assistant/buildWhatsappReceiptCandidate.ts` | `buildWhatsappReceiptCandidate` | Mapear candidate de receipt atual e limites de input. |
| `lib/origem-assistant/buildWhatsappReceiptPayload.ts` | `buildWhatsappReceiptPayload` | Mapear payload usado antes do receipt core. |
| `lib/origem-assistant/whatsappReceiptWriteGate.ts` | `evaluateWhatsappReceiptWriteGate` | Mapear gate de write real. |
| `lib/origem-assistant/buildWhatsappSaleCandidateDecision.ts` | `buildWhatsappSaleCandidateDecision` | Confirmar contrato no-write do decision object e tenant/public payload guards. |
| `lib/origem-assistant/buildWhatsappSaleCandidateDryRun.ts` | `buildWhatsappSaleCandidateDryRun` | Confirmar input/output do adapter dry-run e flags congeladas. |
| `lib/receipt/writeReceiptCore.ts` | `writeReceiptCore` | Mapear write real em `tracking_events`, `orders` e `enqueue_decision_job`. |
| `lib/orders/writeCanonicalOrder.ts` | `writeCanonicalOrder` | Confirmar write canonico em `orders`. |
| `scripts/test-whatsapp-sale-candidate-decision.ts` | boundary checks | Confirmar smoke de no-write e anti-write paths. |
| `scripts/test-whatsapp-sale-candidate-dry-run.ts` | dry-run checks | Confirmar contrato W2B-2C. |
| `docs/whatsapp-sale-evidence-contract.md` | caminho canonico e estados | Confirmar contrato documental anterior. |
| `docs/whatsapp-model-b-build-readiness.md` | lacunas e readiness | Confirmar lacunas de candidate/runtime. |
| `docs/whatsapp-sale-candidate-no-write-contract.md` | no-write contract | Confirmar limites de candidate. |
| `docs/whatsapp-sale-candidate-dry-run-contract.md` | dry-run contract | Confirmar flags e proibicoes W2B-2C. |
| `package.json` | scripts de smoke | Confirmar comandos disponiveis. |

## 5. Fluxo real encontrado

Fluxo confirmado por codigo:

```text
entrada webhook POST
-> app secret/env + content-type + body size
-> HMAC `x-hub-signature-256`
-> JSON parse
-> rejeicao de tenant key publico
-> validacao estrutural WhatsApp
-> extracao de phoneNumberId
-> criacao do client Supabase service-role
-> resolveWhatsappTenant(phoneNumberId, businessAccountId)
-> loop getInboundMessages(payload)
-> persistWhatsappInboundEvent(...)
-> buildWhatsappReceiptCandidate(...)
-> evaluateWhatsappReceiptWriteGate()
-> se gate enabled: parseMerchantReply(first message text)
-> se parsed sale amount > 0 shortRef e messageId: buildWhatsappReceiptPayload(...)
-> se payload ok: writeReceiptCore(...)
-> writeReceiptCore escreve tracking_events, chama writeCanonicalOrder e enqueue_decision_job
-> resposta HTTP 200 com resumo seguro
```

| Etapa | Arquivo/funcao | Entrada relevante | Saida relevante | Side effect | Confianca |
|---|---|---|---|---|---|
| Entrypoint POST | `app/api/webhooks/whatsapp/route.ts` / `POST` | `NextRequest` | `NextResponse` | Pode ler body e env | CONFIRMADO POR CODIGO |
| Validacao de configuracao | `POST`, `getAppSecret` | `WHATSAPP_APP_SECRET` | 503 se ausente | Nenhum banco | CONFIRMADO POR CODIGO |
| Content-type/body/signature | `POST`, `isValidSignature` | headers, raw body | 415/413/401 ou continua | Nenhum banco | CONFIRMADO POR CODIGO |
| JSON e tenant public key guard | `POST`, `hasTenantKey` | payload bruto parseado | 400 `tenant_key_not_allowed` se `tenant_id`, `tenantid` ou `x-tenant-id` aparecer | Nenhum banco | CONFIRMADO POR CODIGO |
| Estrutura WhatsApp | `isValidStructure` | payload | 400 se estrutura invalida | Nenhum banco | CONFIRMADO POR CODIGO |
| Phone number id | `getPhoneNumberId` | `metadata.phone_number_id` | `phoneNumberId` | Nenhum banco | CONFIRMADO POR CODIGO |
| Supabase client | `POST` | env URL e service role key | `supabase` | Prepara acesso backend | CONFIRMADO POR CODIGO |
| Tenant/mapping/source | `resolveWhatsappTenant` | `phoneNumberId`, `businessAccountId` | `tenantId`, `mappingId`, `salesSourceId` | Le `whatsapp_phone_number_mappings` e `sales_sources` | CONFIRMADO POR CODIGO |
| Mensagens inbound | `getInboundMessages` | `messages[]` | `providerMessageId`, `messageType`, `messageText?` | Nenhum banco | CONFIRMADO POR CODIGO |
| Persistencia/dedup inbound | `persistWhatsappInboundEvent` | tenant/mapping/source/message | `inserted`, `duplicate`, `skipped`, `error` | Escreve `whatsapp_inbound_events` somente se `WHATSAPP_INBOUND_WRITE_ENABLED === "true"`; trata `23505` como duplicate | CONFIRMADO POR CODIGO |
| Receipt candidate atual | `buildWhatsappReceiptCandidate` | tenant/mapping/source/phone/business/message id/text | `candidate` ou code | Nenhum banco | CONFIRMADO POR CODIGO |
| Write gate | `evaluateWhatsappReceiptWriteGate` | env `ORIGEM_ASSISTANT_WHATSAPP_RECEIPT_WRITES_ENABLED` | enabled/code | Nenhum banco | CONFIRMADO POR CODIGO |
| Parser | `parseMerchantReply` | primeira mensagem de texto | `status`, `action`, `reason`, `shortRef`, `amount`, `currency` | Nenhum banco | CONFIRMADO POR CODIGO |
| Receipt payload | `buildWhatsappReceiptPayload` | tenant/phone/messageId/shortRef/amount/currency/text | `receiptPayload` | Nenhum banco | CONFIRMADO POR CODIGO |
| Receipt core | `writeReceiptCore` | tenant/trackingRef/revenue/externalOrderId | ok/duplicate/error | Le `tracking_sessions`, escreve `tracking_events`, chama order core e RPC | CONFIRMADO POR CODIGO |
| Order core | `writeCanonicalOrder` | tenant/trackingId/revenue/id | `orderKey` | Escreve `orders`, trata `23505` como idempotente | CONFIRMADO POR CODIGO |

## 6. Tabela de side effects

| Etapa | Arquivo/funcao | Le banco? | Escreve banco? | Chama API externa? | Pode gerar receipt? | Pode gerar order? | Pode afetar attribution? | Pode afetar Radar? | Observacao |
|---|---|---:|---:|---:|---:|---:|---:|---:|---|
| Validacoes iniciais | `app/api/webhooks/whatsapp/route.ts` / `POST` | Nao | Nao | Nao | Nao | Nao | Nao | Nao | HMAC, JSON, estrutura e tenant-key guard. |
| Tenant resolver | `resolveWhatsappTenant` | Sim | Nao | Nao | Nao | Nao | Nao | Nao | Le mapping ativo por `phone_number_id` e `sales_sources`. |
| Persist inbound | `persistWhatsappInboundEvent` | Nao | Condicional | Nao | Nao | Nao | Nao | Nao | Escreve `whatsapp_inbound_events` se flag de inbound estiver true; duplicate por `23505`. |
| Receipt candidate | `buildWhatsappReceiptCandidate` | Nao | Nao | Nao | Nao | Nao | Nao | Nao | Helper em memoria, `saleConfirmed: false`. |
| Write gate | `evaluateWhatsappReceiptWriteGate` | Nao | Nao | Nao | Condicionalmente habilita caminho real | Nao direto | Nao direto | Nao direto | Apenas le env. |
| Parser | `parseMerchantReply` | Nao | Nao | Nao | Nao | Nao | Nao | Nao | Funcao pura. |
| Receipt payload | `buildWhatsappReceiptPayload` | Nao | Nao | Nao | Prepara payload | Nao | Nao | Nao | Funcao pura. |
| Receipt core | `writeReceiptCore` | Sim | Sim | Nao | Sim | Sim, via order core | Sim, via `enqueue_decision_job` downstream | Indiretamente, se attribution/serving consumir depois | Le `tracking_sessions`, escreve `tracking_events`, chama `writeCanonicalOrder`, RPC `enqueue_decision_job`. |
| Order core | `writeCanonicalOrder` | Nao | Sim | Nao | Nao | Sim | Nao direto | Indireto por serving canonico | Escreve `orders`. |
| Sale candidate dry-run atual | `buildWhatsappSaleCandidateDryRun` | Nao | Nao | Nao | Nao | Nao | Nao | Nao | Ainda fora do runtime; flags touched* false. |

## 7. Dados disponiveis por etapa

| Etapa | Dados disponiveis | Dados ausentes ou nao confiaveis |
|---|---|---|
| Apos JSON/estrutura | Payload parseado, object, entry/change/value, mensagens/statuses brutos | `tenantId`, `mappingId`, `salesSourceId`; tenant publico e proibido como autoridade. |
| Apos `getPhoneNumberId` | `phoneNumberId` | `tenantId`, `mappingId`, `salesSourceId`; `businessAccountId` ainda so payload Meta, nao validado contra mapping. |
| Apos `resolveWhatsappTenant` | `tenantId`, `mappingId`, `salesSourceId`, `phoneNumberId`, `businessAccountId` validado quando mapping possui `business_account_id` | Mensagens ainda nao persistidas/deduplicadas; parser fields ausentes. |
| Dentro do loop inbound antes de persistir | `providerMessageId`, `messageType`, `messageText?`, tenant context, `businessAccountId` | `isDuplicate` ainda desconhecido; `payloadDigest`, `fromPhoneHash`, `receivedAt` nao sao populados pelo webhook atual. |
| Apos `persistWhatsappInboundEvent` | Status por mensagem: `inserted`, `duplicate`, `skipped` ou `error`; `inboundEventId` se inserido | O webhook atual nao preserva esse resultado fora do loop; nao ha objeto acumulado para dry-run. |
| Apos `buildWhatsappReceiptCandidate` atual | Candidate ou error code baseado nos campos passados | A rota atual nao passa `shortRef`, `trackingId`, `amount` ou `currency` do parser para esse helper. |
| Apos `parseMerchantReply` | `parserStatus`, `parserAction`, `parserReason`, `shortRef`, `amount`, `currency`, `rawText` para primeira mensagem | `trackingId` nao e produzido pelo parser; `payloadDigest`, `fromPhoneHash`, `receivedAt` continuam nao populados no webhook atual. |
| Antes de `writeReceiptCore` | tenant context, `phoneNumberId`, `businessAccountId`, `messageId`, `shortRef`, `amount`, `currency`, receipt payload | Qualquer write a partir daqui pode gerar tracking event/order/job se core for chamado. |

Resposta especifica da pergunta 6:

- `tenantId`: CONFIRMADO POR CODIGO apos `resolveWhatsappTenant`.
- `mappingId`: CONFIRMADO POR CODIGO apos `resolveWhatsappTenant`.
- `salesSourceId`: CONFIRMADO POR CODIGO apos `resolveWhatsappTenant`.
- `phoneNumberId`: CONFIRMADO POR CODIGO antes do resolver.
- `businessAccountId`: CONFIRMADO POR CODIGO como extraido do payload; validado apenas quando mapping tem `business_account_id`.
- `providerMessageId`: CONFIRMADO POR CODIGO em `getInboundMessages`.
- `messageType`: CONFIRMADO POR CODIGO em `getInboundMessages`.
- `messageText normalizado`: PARCIALMENTE CONFIRMADO; `parseMerchantReply` normaliza whitespace internamente, mas retorna `rawText`; nao ha objeto runtime que exponha `normalizedText`.
- `payloadDigest`: NAO ENCONTRADO no webhook atual; helper aceita, rota nao popula.
- `fromPhoneHash`: NAO ENCONTRADO no webhook atual; helper aceita, rota nao popula.
- `receivedAt`: NAO ENCONTRADO no webhook atual; helper aceita, rota nao popula.
- `parserStatus`: CONFIRMADO POR CODIGO apos `parseMerchantReply`.
- `parserAction`: CONFIRMADO POR CODIGO apos `parseMerchantReply`.
- `parserReason`: CONFIRMADO POR CODIGO apos `parseMerchantReply`, quando aplicavel.
- `shortRef`: CONFIRMADO POR CODIGO apos `parseMerchantReply`, quando presente no texto.
- `trackingId`: NAO ENCONTRADO antes do receipt core; parser nao produz `trackingId`.
- `amount`: CONFIRMADO POR CODIGO apos `parseMerchantReply`, quando venda parseada.
- `currency`: CONFIRMADO POR CODIGO apos `parseMerchantReply` para BRL, quando aplicavel.
- `isDuplicate`: CONFIRMADO POR CODIGO somente como resultado de `persistWhatsappInboundEvent`, mas a rota atual nao acumula esse resultado para uso posterior.

Primeira etapa em que quase todos os dados existentes hoje podem coexistir: depois do parser da primeira mensagem e depois do loop de persistencia inbound, antes de qualquer uso de `buildWhatsappReceiptPayload`/`writeReceiptCore`. Ainda faltam `payloadDigest`, `fromPhoneHash`, `receivedAt` e `trackingId` no runtime atual. Classificacao: CONFIRMADO POR CODIGO para presencas; NAO ENCONTRADO para ausencias.

## 8. Pontos de encaixe candidatos

### Alternativa 1 - Antes da persistencia inbound

- Arquivo/funcao: `app/api/webhooks/whatsapp/route.ts` / `POST`, depois de `resolveWhatsappTenant` e antes do loop `persistWhatsappInboundEvent`.
- Dados disponiveis: tenant context resolvido, `phoneNumberId`, `businessAccountId`, mensagens extraiveis se `getInboundMessages(payload)` for chamado.
- Dados ausentes: `isDuplicate`, `parserStatus`, `parserAction`, `parserReason`, `shortRef`, `amount`, `currency`, `payloadDigest`, `fromPhoneHash`, `receivedAt`, `trackingId`.
- Possibilidade de funcao pura: sim, mas exigiria transformacao incompleta e teria baixa evidencia.
- Side effects ja ocorridos: leitura de mapping/sales source; nenhuma persistencia inbound.
- Risco de duplicidade: alto, porque deduplicacao inbound ainda nao ocorreu.
- Risco de tenant incorreto: baixo se somente depois de `resolveWhatsappTenant`; bloqueador se antes dele.
- Risco de PII: medio, porque `messageText` bruto ainda e o unico sinal textual.
- Risco de afetar resposta HTTP: medio, se excecao ou custo forem introduzidos no caminho critico.
- Risco de alterar receipt flow: baixo se resultado for descartado, mas fragil.
- Risco de abrir write path: baixo apenas se dry-run permanecer puro.
- Compatibilidade W2B-2C: parcial; faltariam sinais de parser e duplicate.
- Reclassificacao: DESCARTADO.
- Motivo: sem deduplicacao preservada e sem parser.

### Alternativa 2 - Depois da persistencia/deduplicacao e antes do write gate

- Arquivo/funcao: `app/api/webhooks/whatsapp/route.ts` / `POST`, apos o loop `persistWhatsappInboundEvent` e antes de qualquer branch dependente de `evaluateWhatsappReceiptWriteGate`.
- Dados disponiveis: tenant context, `phoneNumberId`, `businessAccountId`, `providerMessageId`, `messageType`, `messageText`, resultado de insert/duplicate/skipped por mensagem se a rota futura armazenar esses resultados.
- Dados ausentes: parser fields (`parserStatus`, `parserAction`, `parserReason`, `shortRef`, `amount`, `currency`), `trackingId`, `payloadDigest`, `fromPhoneHash`, `receivedAt`.
- Possibilidade de funcao pura: sim, mas precisaria primeiro consolidar o resultado de persistencia por mensagem em um objeto seguro.
- Side effects ja ocorridos: leitura de mapping/source; persistencia inbound condicional se flag `WHATSAPP_INBOUND_WRITE_ENABLED === "true"`.
- Risco de duplicidade: medio/baixo se usar resultado `duplicate`; hoje o resultado nao e acumulado.
- Risco de tenant incorreto: baixo, pois tenant ja foi resolvido backend-side.
- Risco de PII: medio, porque parser ainda nao classificou e texto bruto deve ser sanitizado.
- Risco de afetar resposta HTTP: medio.
- Risco de alterar receipt flow: medio, porque a fase futura teria que disponibilizar parser result fora do branch atual sem duplicar ou desalinhar o parser usado pelo receipt flow.
- Risco de abrir write path: baixo se dry-run puro; risco operacional se misturar com persistencia inbound.
- Compatibilidade W2B-2C: ponto futuro potencial, mas incompleto hoje.
- Reclassificacao: PONTO FUTURO POTENCIAL.
- Condicoes para existir em fase propria: preservar `persistResult` da mensagem relevante; disponibilizar resultado do parser puro; nao duplicar nem desalinhar o parser usado pelo receipt flow; nao alterar resposta HTTP.

### Alternativa 3 - Depois do parser atual

- Arquivo/funcao: `app/api/webhooks/whatsapp/route.ts` / `POST`, dentro do branch atual em que `receiptWriteGate.enabled` e verdadeiro, `msgText` foi obtido e `parseMerchantReply(msgText)` ja retornou.
- Dados disponiveis: tenant context, `phoneNumberId`, `businessAccountId`, `messageId`, `messageText`, parser status/action/reason/shortRef/amount/currency.
- Dados ausentes: `trackingId`, `payloadDigest`, `fromPhoneHash`, `receivedAt`; `isDuplicate` so fica disponivel se a rota futura preservar o resultado de `persistWhatsappInboundEvent` por `providerMessageId`.
- Possibilidade de funcao pura: sim. Uma funcao pura futura pode transformar `{ tenantResult, phoneNumberId, businessAccountId, message, parsed, persistResult }` em `WhatsappSaleCandidateDryRunInput`.
- Side effects ja ocorridos: leitura de mapping/source; persistencia inbound condicional; candidate de receipt atual em memoria.
- Risco de duplicidade: baixo/medio, dependendo de preservar `persistResult.status === "duplicate"`.
- Risco de tenant incorreto: baixo, se usar apenas `tenantResult`.
- Risco de PII: controlavel, pois adapter ja sanitiza `messageText`, mas futura integracao deve evitar logs de texto integral.
- Risco de afetar resposta HTTP: medio, porque qualquer chamada nesse ponto fica acoplada ao branch de write habilitado.
- Risco de alterar receipt flow: alto para shadow mode permanente, porque o parser atual so roda depois da aprovacao do receipt write gate.
- Risco de abrir write path: baixo se contrato W2B-2C for preservado e boundary guard continuar passando.
- Compatibilidade W2B-2C: inadequado para shadow mode permanente, pois o objetivo no-write nao pode depender da ativacao do caminho de write.
- Reclassificacao: DESCARTADO PARA SHADOW MODE.
- Uso permitido: pode servir apenas para inspecao durante smoke controlado com gate ligado, nao como shadow mode permanente.

## 9. Comparacao entre alternativas

| Alternativa | Mais cedo? | Mais segura? | Principais faltas | Side effects previos | Decisao |
|---|---:|---:|---|---|---|
| Antes da persistencia inbound | Sim, se depois de tenant resolution | Nao | Duplicate e parser fields | Leitura mapping/source | Descartado |
| Depois da persistencia e antes do write gate | Nao | Potencial em fase propria | Parser result fora do branch de write; persistResult preservado | Persistencia inbound condicional | Ponto futuro potencial |
| Depois do parser atual | Nao | Nao para shadow mode | Esta dentro do branch autorizado pelo receipt write gate | Persistencia inbound condicional e gate de write aprovado | Descartado para shadow mode |

O ponto mais cedo e o ponto mais seguro sao diferentes. CONFIRMADO POR CODIGO.

O ponto mais cedo seguro contra tenant publico e depois de `resolveWhatsappTenant`; antes disso `tenantId` nao existe como contexto confiavel. O ponto mais seguro para shadow mode ainda nao existe no fluxo atual, porque o parser e executado somente dentro do branch aprovado por `evaluateWhatsappReceiptWriteGate`.

## 10. Ponto preferido ou bloqueador

RECOMENDACAO UNICA: ainda nao integrar o dry-run diretamente no webhook em W2B-2E.

Motivo: o fluxo atual nao possui um ponto que reuna simultaneamente tenant backend resolvido, resultado de deduplicacao preservado, parser executado, execucao independente do receipt write gate e zero alteracao de controle de fluxo.

O parser atual e executado somente depois da aprovacao do receipt write gate. Portanto, inserir o dry-run depois do parser faria o shadow mode depender da ativacao do caminho de write, o que viola o objetivo no-write. CONFIRMADO POR CODIGO em `app/api/webhooks/whatsapp/route.ts`, onde `parseMerchantReply(msgText)` fica dentro do `if (receiptWriteGate.enabled)`.

A proxima fase segura deve criar somente um mapper puro para transformar dados runtime-like em `WhatsappSaleCandidateDryRunInput`, com testes executaveis, sem alterar `app/api/webhooks/whatsapp/route.ts`.

Uma integracao runtime posterior devera primeiro resolver, em fase propria, como disponibilizar parser result e persistResult fora do branch de write, sem duplicar parsing, sem alterar idempotencia e sem mudar a resposta HTTP.

Como manter o contrato W2B-2C na proxima fase:

- No-write: o mapper puro deve apenas montar input para `buildWhatsappSaleCandidateDryRun`.
- Sem alteracao da resposta HTTP: nao tocar webhook.
- Sem alteracao da idempotencia: usar `persistResult` runtime-like em fixture/teste, sem criar dedup runtime novo.
- Sem alteracao do receipt flow: nao tocar `evaluateWhatsappReceiptWriteGate`, `buildWhatsappReceiptPayload` ou `writeReceiptCore`.
- Sem order/attribution/Radar/AUTO_RECEIPT: nao importar nem chamar `writeReceiptCore`, `writeCanonicalOrder`, `enqueue_decision_job`, Radar ou attribution.
- Flags congeladas: preservar `acceptedForWrite=false`, `touchedPersistence=false`, `touchedOrder=false`, `touchedAttribution=false`, `touchedRadar=false`, `touchedReceiptCore=false`, `saleConfirmed=false`, `canWriteOrder=false`, `canWriteAttribution=false`, `canEnterRadar=false`, `canAutoReceipt=false`.

Bloqueadores antes de implementar:

- NAO ENCONTRADO: objeto runtime normalizado que ja corresponda diretamente ao input do adapter.
- NAO ENCONTRADO: `payloadDigest`, `fromPhoneHash`, `receivedAt` populados pelo webhook atual.
- NAO ENCONTRADO: `trackingId` antes do receipt core.
- CONFIRMADO POR CODIGO: `isDuplicate` existe no resultado do helper, mas a rota atual nao o preserva para uso apos o loop.
- BLOQUEADOR PARA INTEGRACAO WEBHOOK EM W2B-2E: parser result e persistResult nao estao disponiveis juntos fora do branch de write gate sem alterar controle de fluxo.

## 11. Contrato de tenant

- `tenantId` nao pode vir do payload publico. CONFIRMADO POR CODIGO em `hasTenantKey` no webhook e em guards do decision/dry-run contract.
- Headers publicos nao sao autoridade de tenant. INFERENCIA CONSERVADORA a partir do contrato canonico e da ausencia de leitura de header tenant no webhook; o fluxo usa `phone_number_id` + backend resolver.
- `tenantContext` so pode ser construido depois da resolucao backend. CONFIRMADO POR CODIGO: `resolveWhatsappTenant` retorna `tenantId`, `mappingId` e `salesSourceId`.
- `prohibitedPayloadKeys` e sinal de seguranca. CONFIRMADO POR CODIGO no dry-run, que passa `prohibitedPayloadKeys` como campo de seguranca.
- `prohibitedPayloadKeys` nunca pode sobrescrever contexto confiavel. CONFIRMADO POR CODIGO nos smokes do dry-run e no adapter, que nao cria propriedades dinamicas por key.
- O dry-run nao pode ser chamado com tenant nao resolvido como se fosse valido. CONFIRMADO POR CODIGO no decision object: ausencia de tenant/mapping/source/phone bloqueia como `candidate_missing_tenant_scope`.

Funcao atual que resolve tenant/mapping: `resolveWhatsappTenant` em `lib/origem-assistant/resolveWhatsappTenant.ts`.

Evidencia: a funcao le `whatsapp_phone_number_mappings` por `phone_number_id` ativo, valida unicidade, valida `business_account_id` quando configurado, le `sales_sources`, exige provider `whatsapp_assistant`, status ativo e mesmo `tenant_id`, e retorna `tenantId`, `mappingId`, `salesSourceId`.

## 12. Contrato de PII

- Nao logar payload bruto. CONFIRMADO POR CONTRATO; rota atual nao retorna payload bruto.
- Nao logar telefone completo. CONFIRMADO PARCIALMENTE; resposta mascara `phoneNumberId`, mas `phoneNumberId` nao e telefone completo do cliente. `fromPhoneHash` nao e populado hoje.
- Nao logar token/secret. CONFIRMADO POR CONTRATO; adapter sanitiza tokens/secret no `messageText`.
- Nao logar conteudo integral da conversa. CONFIRMADO POR CONTRATO W2B-2C; runtime atual pode persistir `message_text` no inbound se flag estiver true, mas futura observabilidade dry-run nao deve copiar isso para logs.
- `messageText` usado pelo dry-run deve passar pelo sanitizador do adapter e nunca virar evidence/log integral fora do objeto controlado.

## 13. Contrato de observabilidade futura

Sem implementar agora, uma futura integracao dry-run deve observar somente:

- resultado de smoke ou log seguro de estado do dry-run;
- sem payload bruto;
- sem telefone completo;
- sem token/secret;
- sem conteudo integral da conversa;
- correlation por `tenantId` mascarado, `mappingId`, `providerMessageId`, `idempotencyKey` ou `inboundEventId` quando seguro e existente;
- nenhum log tratando candidate como venda confirmada;
- nenhuma metrica tratando candidate como revenue;
- nenhuma alimentacao de Radar.

Identificador seguro apropriado:

- `providerMessageId` e `tenantId:mappingId:providerMessageId` sao candidatos ja usados pelo decision object para idempotency key. CONFIRMADO POR CODIGO.
- `inboundEventId` so existe quando a persistencia inbound esta enabled e retorna inserted. CONFIRMADO POR CODIGO.
- Se a futura fase exigir correlation sem persistencia inbound, usar somente `tenantId` mascarado + `mappingId` + `providerMessageId`, sem payload bruto. INFERENCIA.

## 14. Arquivos de uma futura integracao

W2B-2E nao deve ser integracao no webhook. Deve ser uma fase de mapper puro no-write.

E possivel limitar W2B-2E a no maximo 3 arquivos:

1. `lib/origem-assistant/buildWhatsappSaleCandidateDryRunInput.ts` - novo mapper puro, se aprovado na fase propria.
2. `scripts/test-whatsapp-sale-candidate-dry-run.ts` - smoke do mapper + adapter, ou incorporacao dos casos ao smoke existente.
3. `scripts/test-whatsapp-sale-candidate-decision.ts` - atualizacao minima do boundary guard, se necessaria para cobrir o novo mapper.

Nao alterar agora. Qualquer novo helper exige fase propria porque este documento nao cria runtime/helper. `app/api/webhooks/whatsapp/route.ts` nao deve ser alterado em W2B-2E.

## 15. Plano de validacao futura

Comandos que a fase W2B-2E de mapper puro no-write deve executar:

```powershell
git status --short
git diff --name-only
git diff --stat
git diff --check
npm run smoke:whatsapp-sale-candidate-decision
npm run smoke:whatsapp-sale-candidate-dry-run
npm run lint
npm run build
rg -n "writeReceiptCore|writeCanonicalOrder|enqueue_decision_job|/api/receipt|/api/sale|/api/webhooks/sale|attribution_results|ad_profit_radar" lib/origem-assistant scripts
rg -n "acceptedForWrite: true|touchedPersistence: true|touchedOrder: true|touchedAttribution: true|touchedRadar: true|touchedReceiptCore: true|saleConfirmed: true|canWriteOrder: true|canWriteAttribution: true|canEnterRadar: true|canAutoReceipt: true" lib/origem-assistant scripts
rg -n "insert\(|update\(|delete\(|upsert\(|createClient|getSupabase|fetch\(" lib/origem-assistant scripts
```

Testes necessarios:

1. `tenantResult` runtime-like + inboundMessage runtime-like + parsed result runtime-like + persistResult runtime-like entram no mapper puro;
2. mapper puro produz `WhatsappSaleCandidateDryRunInput`;
3. `buildWhatsappSaleCandidateDryRun` recebe o input e produz candidate state esperado;
4. boundary guard confirma zero write path;
5. nenhum webhook alterado;
6. nenhum banco tocado;
7. nenhuma migration criada;
8. nenhum `package.json` alterado se o smoke existente puder incorporar os testes;
9. zero AUTO_RECEIPT causado pelo dry-run;
10. PII policy preservada.

Testes de integracao runtime posterior, fora de W2B-2E, deverao provar separadamente: webhook behavior unchanged, response status/body unchanged, inbound idempotency unchanged, receipt candidate unchanged, receipt write gate unchanged, zero novas rows em `orders`, zero novas rows em `attribution_results` e zero alteracao no Radar.

Nesta fase W2B-2D nao foi executado teste contra banco que exigisse escrita ou fixture.

## 16. Criterios de aprovacao futura

- Mapper puro recebe somente tenant runtime-like ja resolvido por backend.
- Mapper puro recebe parser result runtime-like e persistResult runtime-like como entradas de teste, sem alterar webhook.
- Resultado do dry-run nao altera resposta HTTP porque W2B-2E nao toca webhook.
- Resultado do dry-run nao altera branch de receipt porque W2B-2E nao toca receipt flow.
- Resultado do dry-run nao altera idempotencia inbound porque W2B-2E nao toca banco nem persistencia inbound.
- Boundary guard prova ausencia de receipt core, order core, attribution, Radar, API externa e Supabase write no adapter/decision.
- Smokes `smoke:whatsapp-sale-candidate-decision` e `smoke:whatsapp-sale-candidate-dry-run` passam.
- Lint/build passam se houver alteracao de codigo.
- Diff inclui somente arquivos aprovados pela fase.

## 17. Criterios de reprovacao futura

- Chamar dry-run antes de `resolveWhatsappTenant` e tratar tenant como valido.
- Usar `tenant_id`, `tenantId`, `x-tenant-id` ou headers publicos como autoridade.
- Chamar dry-run antes da deduplicacao e declarar idempotencia preservada sem prova.
- Integrar dry-run no webhook em W2B-2E.
- Acoplar shadow mode ao branch `receiptWriteGate.enabled`.
- Duplicar parser ou desalinha-lo do parser usado pelo receipt flow.
- Chamar dry-run depois de `writeReceiptCore` ou depois de qualquer write real.
- Alterar resposta HTTP do webhook sem aprovacao explicita.
- Alterar receipt write gate, receipt core, order core, attribution ou Radar.
- Criar order, attribution, Radar, AUTO_RECEIPT ou revenue a partir de candidate.
- Persistir candidate ou criar schema/migration sem fase propria.
- Expor payload bruto, telefone completo, segredo ou conversa integral em logs/resposta.
- Relaxar smokes/gates para passar.

## 18. Riscos remanescentes

- `payloadDigest`, `fromPhoneHash` e `receivedAt` existem como entrada do helper de persistencia/dry-run, mas nao sao populados pelo webhook atual. NAO ENCONTRADO no runtime atual.
- `trackingId` nao existe antes do receipt core; somente `shortRef` pode vir do parser. CONFIRMADO POR CODIGO.
- `persistWhatsappInboundEvent` pode escrever inbound antes do ponto preferido se `WHATSAPP_INBOUND_WRITE_ENABLED === "true"`. CONFIRMADO POR CODIGO.
- A rota atual nao acumula `persistResult` por mensagem; futura integracao teria que preservar esse dado sem mudar idempotencia. CONFIRMADO POR CODIGO.
- `buildWhatsappReceiptCandidate` atual e chamado antes do parser e nao recebe `shortRef`/`amount` extraidos. CONFIRMADO POR CODIGO.
- Qualquer chamada dentro do webhook aumenta risco de alterar latencia ou resposta se excecoes nao forem contidas. INFERENCIA.

## 19. Recomendacao para W2B-2E

W2B-2E pode comecar: SIM, mas nao como integracao no webhook.

Estado final do discovery:

- Mapeamento tecnico: APROVADO.
- Recomendacao de encaixe direto no webhook: REPROVADA.
- Documento para commit: NAO ainda, ate esta correcao ser revisada.

Nome recomendado da proxima fase: W2B-2E - WHATSAPP SALE CANDIDATE RUNTIME INPUT MAPPER NO-WRITE.

Menor escopo seguro:

- 1 helper puro novo para transformar dados runtime-like em `WhatsappSaleCandidateDryRunInput`;
- 1 smoke do mapper, preferencialmente incorporado ao smoke existente se nao exigir `package.json`;
- 1 atualizacao minima do boundary guard, se necessaria;
- sem webhook;
- sem banco;
- sem migration;
- sem `package.json`, se o smoke existente puder incorporar os testes.

Fluxo a provar:

```text
tenantResult runtime-like
+ inboundMessage runtime-like
+ parsed result runtime-like
+ persistResult runtime-like
-> mapper puro
-> buildWhatsappSaleCandidateDryRun
-> candidate state
-> zero write
```

Por que isto resolve a proxima etapa: prova o contrato de transformacao sem cair na armadilha do gate atual, onde o parser so roda dentro do branch autorizado pelo receipt write gate.

Bloqueadores se W2B-2E tentar ir alem disso:

- alteracao de `app/api/webhooks/whatsapp/route.ts`;
- persistencia de candidate;
- schema/migration;
- endpoint/review queue/UI;
- AUTO_RECEIPT;
- alteracao de receipt flow;
- qualquer write path;
- disponibilizar parser result ou persistResult no runtime sem fase propria;
- mudar resposta HTTP ou idempotencia inbound.
