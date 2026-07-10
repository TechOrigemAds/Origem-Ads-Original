# WhatsApp Sale Candidate PersistResult Association Discovery

## Status e fase

Status: W2B-2J Discovery / Associação de PersistResult por Mensagem.

Classificação: SENSÍVEL.

Estado final desta fase: documental. Nenhuma integração runtime, storage, migration, endpoint, feature flag, observabilidade runtime ou write path novo deve ser criado nesta etapa.

## Escopo

CONFIRMADO POR CÓDIGO: esta fase leu o webhook WhatsApp, o helper de persistência inbound, o mapper dry-run, o adapter dry-run, o parser, o resolver de tenant, os smokes do candidato e `package.json`.

CONFIRMADO POR CÓDIGO: a única alteração permitida nesta fase é este documento.

## Fontes lidas

| Fonte | Funções/tipos relevantes | Motivo |
|---|---|---|
| `app/api/webhooks/whatsapp/route.ts` | `POST`, `getInboundMessages`, `getFirstMessageId`, `getFirstMessageText`, `shadowInboundMessage`, `persistWhatsappInboundEvent`, `buildWhatsappSaleCandidateDryRunInput` | Mapear mensagem, shadow, loop de persistência, response e receipt flow |
| `lib/origem-assistant/persistWhatsappInboundEvent.ts` | `PersistWhatsappInboundEventInput`, `PersistWhatsappInboundEventResult`, `persistWhatsappInboundEvent` | Provar estrutura de `persistResult`, campos de entrada e writes existentes |
| `lib/origem-assistant/buildWhatsappSaleCandidateDryRunInput.ts` | `BuildWhatsappSaleCandidateDryRunInputParams`, `buildWhatsappSaleCandidateDryRunInput` | Provar que `persistResult.isDuplicate` vira `safety.isDuplicate` |
| `lib/origem-assistant/buildWhatsappSaleCandidateDryRun.ts` | `WhatsappSaleCandidateDryRunInput`, `buildWhatsappSaleCandidateDryRun` | Provar no-write e consumo de `safety.isDuplicate` |
| `lib/origem-assistant/parseMerchantReply.ts` | `ParsedMerchantReply`, `parseMerchantReply` | Provar campos do parser e ausência de dependência de banco nos trechos lidos |
| `lib/origem-assistant/resolveWhatsappTenant.ts` | `resolveWhatsappTenant` | Provar tenant/mapping/sales source resolvidos server-side |
| `scripts/test-whatsapp-sale-candidate-dry-run.ts` | checks de shadow e no-write | Confirmar contrato atual dos smokes |
| `scripts/test-whatsapp-sale-candidate-decision.ts` | boundary guard de decision | Confirmar fronteira no-write do helper puro |
| `docs/whatsapp-sale-candidate-runtime-data-availability-plan.md` | plano W2B-2F | Contexto da disponibilidade de dados |
| `package.json` | scripts `smoke:whatsapp-sale-candidate-*` | Confirmar validações disponíveis |

## Estado atual após W2B-2I

CONFIRMADO POR CÓDIGO: o webhook importa e chama `buildWhatsappSaleCandidateDryRunInput(...)` e `buildWhatsappSaleCandidateDryRun(...)` em `app/api/webhooks/whatsapp/route.ts`.

CONFIRMADO POR CÓDIGO: o shadow roda antes de `evaluateWhatsappReceiptWriteGate()` e fora de `if (receiptWriteGate.enabled)`.

CONFIRMADO POR CÓDIGO: o resultado é descartado com `void shadowDryRunResult`.

CONFIRMADO POR CÓDIGO: o shadow usa `shadowInboundMessage = firstInboundMessage`, `shadowMessageText = shadowInboundMessage?.messageText`, e só inclui `parsedSignal` quando `msgText === shadowMessageText`.

CONFIRMADO POR CÓDIGO: o shadow não passa `persistResult`, `isDuplicate`, `prohibitedPayloadKeys`, `payloadDigest`, `fromPhoneHash`, `receivedAt` ou `messageId`.

## Fluxo de mensagens inbound

CONFIRMADO POR CÓDIGO: `getInboundMessages(payload)` percorre `payload.entry`, depois `entry.changes`, depois `change.value.messages`.

CONFIRMADO POR CÓDIGO: cada item atual de `inboundMessages` possui:

- `providerMessageId`, vindo de `message.id`;
- `messageType`, vindo de `message.type`;
- `messageText`, apenas quando `messageType === "text"` e existe `message.text.body`.

NÃO ENCONTRADO: não existe `messageId` separado de `providerMessageId` no item retornado por `getInboundMessages(payload)`.

CONFIRMADO POR CÓDIGO: `getFirstMessageId(payload)` e `getFirstMessageText(payload)` leem `payload.entry[0].changes[0].value.messages[0]`, fora da estrutura normalizada de `inboundMessages`.

## Fluxo de persistência inbound

CONFIRMADO POR CÓDIGO: `persistWhatsappInboundEvent(...)` é chamado em `app/api/webhooks/whatsapp/route.ts` dentro de `for (const message of inboundMessages)`.

CONFIRMADO POR CÓDIGO: a chamada passa `tenantId`, `mappingId`, `salesSourceId`, `phoneNumberId`, `businessAccountId`, `providerMessageId`, `messageType` e `messageText`.

CONFIRMADO POR CÓDIGO: `persistResult` é variável local da iteração do loop; hoje ela só é usada para warning quando `!persistResult.ok` e `reason !== "whatsapp_inbound_write_disabled"`.

CONFIRMADO POR CÓDIGO: se `persistResult.reason === "whatsapp_inbound_write_disabled"`, o fluxo continua sem warning especial e sem alterar response.

CONFIRMADO POR CÓDIGO: em erro de persistência inbound diferente de `whatsapp_inbound_write_disabled`, o webhook hoje registra `console.warn(...)` e continua o fluxo. Não há early return nem response change nessa condição.

## Estrutura de persistResult

CONFIRMADO POR CÓDIGO: `PersistWhatsappInboundEventResult` é:

- `{ ok: true; status: "inserted"; inboundEventId: string }`;
- `{ ok: true; status: "duplicate" }`;
- `{ ok: false; status: "skipped"; reason: string }`;
- `{ ok: false; status: "error"; reason: string }`.

NÃO ENCONTRADO: não existe campo explícito `isDuplicate`.

CONFIRMADO POR CÓDIGO: o equivalente mais próximo para duplicidade é `persistResult.status === "duplicate"`, retornado quando a inserção falha com erro `23505`.

INFERÊNCIA: `persistResult.status === "duplicate"` pode ser convertido para `isDuplicate: true` no mapper em fase futura. Não há base segura para converter qualquer outro status em `isDuplicate: false`.

## Risco de associação por mensagem

CONFIRMADO POR CÓDIGO: o campo mais seguro para identificar a mensagem na persistência é `providerMessageId`, porque ele vem do objeto `message` da iteração, é passado para `persistWhatsappInboundEvent(...)` e é persistido como `provider_message_id`.

CONFIRMADO POR CÓDIGO: associar pelo objeto da própria iteração é ainda mais forte quando o shadow roda dentro do mesmo loop, porque `message` e `persistResult` compartilham o mesmo escopo.

INFERÊNCIA: associar por índice do loop é menos explícito que associar por `providerMessageId` ou pelo próprio objeto da iteração, embora o loop preserve ordem em memória.

CONFIRMADO POR CÓDIGO: o shadow atual usa `firstInboundMessage`. É possível associar o `persistResult` da primeira mensagem se a rota guardar explicitamente o resultado da primeira iteração ou criar mapa local por `providerMessageId`, mas isso exigiria alteração runtime futura.

BLOQUEADOR: usar simplesmente "último `persistResult` visto" ou uma variável solta fora do loop seria inseguro em payload multi-message, pois poderia associar resultado de uma mensagem diferente ao `shadowInboundMessage`.

## Matriz de associação

| Opção | Como associa mensagem | Como obtém persistResult | Suporta payload multi-message? | Risco de misturar mensagens | Risco de idempotência | Risco de response change | Risco de write novo | Risco de custo | Arquivos futuros | Recomendação |
|---|---|---|---|---|---|---|---|---|---|---|
| 1. Não usar `persistResult` ainda | Não associa | Não usa | Sim, por omissão | Baixo | Baixo | Baixo | Baixo | Baixo | Nenhum runtime | Possível, seguro, valor limitado |
| 2. Usar `persistResult` da primeira mensagem | Depende da primeira iteração corresponder a `firstInboundMessage` | Guardar primeiro resultado local | Parcial | Médio se a associação não for explícita | Baixo | Baixo | Baixo | Baixo | `route.ts`, smoke | Possível com ressalvas |
| 3. Rodar shadow dentro do loop de mensagens | Usa o próprio `message` da iteração | Usa `persistResult` da mesma iteração | Sim | Baixo | Baixo se continua no-write | Baixo se resultado descartado | Baixo | Médio em payload multi-message | `route.ts`, smoke | Preferida para associação forte, mas muda cardinalidade do shadow |
| 4. Rodar shadow somente quando há exatamente uma mensagem | `inboundMessages[0]` é a única mensagem | Guardar resultado único local | Não | Baixo | Baixo | Baixo | Baixo | Baixo | `route.ts`, smoke | Preferida para W2B-2K conservadora |
| 5. Criar estrutura local `messagePersistenceResults` por `providerMessageId` | Chaveia pelo providerMessageId | Mapa local em memória | Sim | Baixo se a chave for única | Baixo | Baixo | Baixo | Baixo-médio | `route.ts`, smoke | Possível com ressalvas; mais estrutura que o necessário agora |
| 6. Alterar `getInboundMessages` para carregar mais campos | Amplia objeto normalizado | Depende do loop atual | Sim | Baixo se campos vierem do mesmo objeto | Baixo | Baixo | Baixo | Baixo | `route.ts`, smoke | Não necessária para `persistResult` atual |
| 7. Persistir candidate em tabela nova | Storage canônico novo | Persistência nova | Sim | Depende de schema | Alto | Médio | Alto | Médio | Migration, runtime, tests | BLOQUEADO; fora de escopo |

## Análise de opções futuras

### Opção A — Manter shadow sem persistResult

CONFIRMADO POR CÓDIGO: é o estado atual. Segurança alta, porque não existe risco de misturar persistência com mensagem errada. Limitação: o candidate não recebe sinal de duplicidade. Suficiente enquanto a prioridade for apenas shadow no-write sem semântica de deduplicação.

Recomendação: possível, mas não avança a lacuna desta frente.

### Opção B — Passar persistResult da primeira mensagem

INFERÊNCIA: pode ser seguro se a rota guardar explicitamente o resultado da primeira iteração e só usar quando ele corresponder a `shadowInboundMessage.providerMessageId`. Depende de ordem estável e de comparação explícita por `providerMessageId`. Sem essa prova, há risco em payload multi-message.

Recomendação: possível com ressalvas.

### Opção C — Rodar shadow dentro do loop

CONFIRMADO POR CÓDIGO: o loop já possui `message` e `persistResult` no mesmo escopo. Isso dá a associação mais forte. Risco: o shadow passaria a rodar uma vez por mensagem, enquanto o receipt parser/receipt flow ainda usa o primeiro texto por `getFirstMessageText(payload)`. Isso pode criar divergência conceitual entre candidate shadow por mensagem e receipt flow de primeira mensagem, embora o dry-run seja no-write e descartado.

Recomendação: forte tecnicamente, mas maior mudança de cardinalidade; não é a menor W2B-2K.

### Opção D — Rodar shadow apenas quando inboundMessages.length === 1

INFERÊNCIA: esta é a menor alteração runtime segura para passar `persistResult` sem risco de multi-message. A rota poderia guardar o único `persistResult` local, confirmar que existe exatamente uma mensagem e mapear `persistResult.status === "duplicate"` para `isDuplicate: true`. Para todos os outros statuses, não passar `isDuplicate`.

Recomendação: preferida para W2B-2K.

### Opção E — Criar mapa local por providerMessageId

INFERÊNCIA: cria associação robusta sem storage: durante o loop, um `Map<string, PersistWhatsappInboundEventResult>` local poderia guardar resultados por `providerMessageId`, e depois buscar pelo `shadowInboundMessage.providerMessageId`. Risco baixo de response/idempotência se o mapa é local e descartado, mas adiciona estrutura extra antes de existir necessidade de multi-message shadow completo.

Recomendação: possível com ressalvas; considerar depois da opção D.

### Opção F — Criar storage de candidate

BLOQUEADOR: fora de escopo. Exigiria schema/migration, contrato de storage, política de PII, idempotência, observabilidade e nova fase. Não deve ser W2B-2K.

## Recomendação única para W2B-2K

Recomendação: **Passar `persistResult` somente quando `inboundMessages.length === 1`**.

Nome sugerido: W2B-2K — Shadow PersistResult Single-Message No-Write.

Objetivo: permitir que o shadow receba `isDuplicate: true` apenas quando houver uma única mensagem inbound e o `persistResult` local dessa mensagem tiver `status === "duplicate"`.

Arquivos candidatos:

- `app/api/webhooks/whatsapp/route.ts`;
- `scripts/test-whatsapp-sale-candidate-dry-run.ts`.

Alterações permitidas em fase futura:

- capturar em variável local o `persistResult` da única mensagem quando `inboundMessages.length === 1`;
- antes de montar o shadow, confirmar que `shadowInboundMessage?.providerMessageId` é igual ao provider id persistido;
- passar `persistResult: { isDuplicate: true }` somente quando `persistResult.status === "duplicate"`;
- omitir `persistResult` em qualquer outro status, inclusive `inserted`, `skipped`, `error` e write disabled;
- manter shadow fora do receipt write gate e descartar resultado com `void`.

Por que é segura: evita payload multi-message, não cria storage, não muda response, não adiciona write, não inventa `isDuplicate=false`, não toca order/attribution/Radar/AUTO_RECEIPT e limita a alteração a 2 arquivos.

Bloqueadores para escopo maior: shadow por mensagem, mapa local multi-message ou candidate storage exigem fase própria.

## Contrato de tenant

CONFIRMADO POR CÓDIGO: `tenantId`, `mappingId` e `salesSourceId` vêm de `resolveWhatsappTenant(...)`, que lê `whatsapp_phone_number_mappings` por `phone_number_id`, valida status ativo, valida `business_account_id` quando configurado, lê `sales_sources`, valida provider `whatsapp_assistant` e confirma que `salesSource.tenant_id === mapping.tenant_id`.

CONFIRMADO POR CÓDIGO: `tenant_id`, `tenantid` e `x-tenant-id` no payload público são bloqueados antes da resolução.

Contrato:

- `tenantId` nunca vem do payload público;
- `providerMessageId` não é tenant;
- `persistResult` não pode alterar tenant;
- shadow não pode rodar como válido sem tenant backend resolvido;
- `persistResult` só é sinal de persistência/deduplicação, não autoridade de tenant.

## Contrato de não invenção

Proibido em W2B-2K e fases relacionadas:

- inventar `isDuplicate=false`;
- inventar `messageId`;
- inventar `payloadDigest`;
- inventar `fromPhoneHash`;
- inventar `receivedAt`;
- inventar `trackingId`;
- inventar tenant context;
- propagar `prohibitedPayloadKeys` sem sinal legítimo.

CONFIRMADO POR CÓDIGO: o mapper só inclui `safety.isDuplicate` quando `input.persistResult?.isDuplicate !== undefined`.

## Contrato de side effects

| Etapa | Arquivo/função | Lê banco? | Escreve banco? | Depende de env? | Depende do receipt write gate? | Pode alterar response HTTP? | Pode criar receipt? | Pode criar order? | Pode afetar attribution? | Pode afetar Radar? | Observação |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| `getInboundMessages` | `route.ts` | Não | Não | Não | Não | Não | Não | Não | Não | Não | Função local pura de extração |
| `persistWhatsappInboundEvent` | `persistWhatsappInboundEvent.ts` | Não diretamente | Sim, quando `WHATSAPP_INBOUND_WRITE_ENABLED=true` | Sim | Não | Não diretamente | Não | Não | Não | Não | Write inbound existente, não candidate |
| `parseMerchantReply` | `parseMerchantReply.ts` | Não encontrado | Não encontrado | Não encontrado | Não | Não | Não | Não | Não | Não | Parser puro pelos trechos lidos |
| `buildWhatsappSaleCandidateDryRunInput` | `buildWhatsappSaleCandidateDryRunInput.ts` | Não | Não | Não | Não | Não | Não | Não | Não | Não | Mapper puro |
| `buildWhatsappSaleCandidateDryRun` | `buildWhatsappSaleCandidateDryRun.ts` | Não | Não | Não | Não | Não | Não | Não | Não | Não | Retorna `mode: "dry_run"` e flags no-write false |
| `evaluateWhatsappReceiptWriteGate` | `whatsappReceiptWriteGate.ts` | Não encontrado nesta fase | Não encontrado nesta fase | Sim, por contrato de gate | É o gate | Pode influenciar receipt branch | Não cria sozinho | Não | Não | Não | Avalia permissão de write |
| `buildWhatsappReceiptPayload` | `buildWhatsappReceiptPayload.ts` | Não encontrado nesta fase | Não encontrado nesta fase | Não encontrado nesta fase | Sim, chamado dentro do branch | Não | Prepara payload | Não diretamente | Não diretamente | Não diretamente | Continua protegido pelo gate |
| `writeReceiptCore` | `lib/receipt/writeReceiptCore.ts` | Não lido nesta fase | Sim por contrato/nome e uso | Não encontrado nesta fase | Sim, chamado dentro do branch | Não diretamente | Sim | Pode criar fluxo de receipt/order conforme core | Pode afetar cadeia posterior | Pode afetar cadeia posterior | Fora do shadow; não tocar |

## Plano de validação futura

Para W2B-2K:

- `git status --short`;
- `git diff --name-only`;
- `git diff --stat`;
- `git diff --check`;
- `npm run smoke:whatsapp-sale-candidate-decision`;
- `npm run smoke:whatsapp-sale-candidate-dry-run`;
- `npm run lint`;
- `npm run build`;
- busca por `isDuplicate: false`;
- busca por `persistResult` dentro do shadow;
- busca por `payloadDigest|fromPhoneHash|receivedAt|trackingId|Date.now|new Date|createHash|randomUUID`;
- busca por `.insert(`, `.update(`, `.delete(`, `.upsert(` novos no diff;
- busca por response terms `dry_run|saleCandidate|parserSignal|shadow`;
- busca por `writeCanonicalOrder|enqueue_decision_job|Radar|attribution`.

Testes conceituais:

1. payload com uma mensagem duplicada passa `isDuplicate: true`;
2. payload com uma mensagem inserida omite `isDuplicate`;
3. payload com uma mensagem skipped/error omite `isDuplicate`;
4. payload multi-message omite `persistResult`;
5. response HTTP unchanged;
6. receipt flow unchanged;
7. parser single-call unchanged;
8. no storage/candidate persistence;
9. no order/attribution/Radar/AUTO_RECEIPT;
10. no PII leak.

## Critérios de aprovação futura

- alteração máxima de 2 arquivos;
- sem `package.json`;
- sem helper novo;
- sem storage;
- sem migration;
- sem endpoint;
- sem response change;
- sem logs novos;
- sem order;
- sem attribution;
- sem Radar;
- sem AUTO_RECEIPT;
- sem `isDuplicate=false` artificial;
- sem associar `persistResult` de mensagem diferente;
- smokes existentes PASS;
- lint/build PASS;
- `git diff --check` PASS.

## Critérios de reprovação futura

- passar `persistResult` em payload multi-message sem associação por mensagem;
- passar `isDuplicate=false`;
- tratar `inserted`, `skipped`, `error` ou write disabled como não duplicado explícito;
- usar `providerMessageId` de uma mensagem com `persistResult` de outra;
- alterar response HTTP;
- mover receipt core ou payload para fora do gate;
- criar storage, migration, endpoint, feature flag ou observabilidade runtime;
- tocar order, attribution, Radar ou AUTO_RECEIPT;
- falhar smokes, lint, build ou diff check.

## Riscos remanescentes

CONFIRMADO POR CÓDIGO: o receipt flow ainda usa `getFirstMessageText(payload)` e `getFirstMessageId(payload)` fora de `inboundMessages`.

INFERÊNCIA: se uma fase futura quiser shadow multi-message por completo, precisará decidir se o receipt flow continua first-message-only ou se a diferença de cardinalidade é aceitável para shadow.

BLOQUEADOR: candidate storage continua fora de escopo.

## W2B-2K pode começar?

SIM, com menor escopo seguro: **W2B-2K — Shadow PersistResult Single-Message No-Write**.

Escopo mínimo:

- `app/api/webhooks/whatsapp/route.ts`;
- `scripts/test-whatsapp-sale-candidate-dry-run.ts`;
- passar `isDuplicate: true` apenas quando `inboundMessages.length === 1` e `persistResult.status === "duplicate"`;
- omitir `persistResult` em todos os outros casos.

Bloqueadores:

- qualquer tentativa de multi-message completo;
- qualquer candidate storage;
- qualquer response/log/runtime observability;
- qualquer `isDuplicate=false` artificial.
