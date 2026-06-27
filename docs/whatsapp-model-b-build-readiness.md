# WhatsApp Model B Build Readiness

Estado: Discovery / Mapeamento Estrito.

Escopo: diagnostico documental para transformar `docs/whatsapp-sale-evidence-contract.md` em frente implementavel de baixo risco. Este documento nao implementa W2, nao cria schema, nao cria UI, nao altera runtime e nao autoriza `AUTO_RECEIPT` alem do que ja existe no codigo.

## Conclusao executiva

Estado final do readiness: APROVADO COM RESSALVAS.

Modelo B ainda nao esta pronto para uma W2 de `AUTO_RECEIPT`. Existe base tecnica para mapping, HMAC, inbound minimo, tenant resolution e write canonico condicionado por gate. As lacunas criticas sao: autoria/conversation context, camada persistente de `SALE_CANDIDATE`, `REVIEW_ONLY` WhatsApp, idempotencia propria de candidate, audit trail consultavel por tenant, e smokes especificos de cross-tenant/candidate/radar isolation.

Recomendacao: W2 pode comecar somente como W2A no-write/candidate-readiness, com envelope proprio e sem `AUTO_RECEIPT`. W2A deve fechar decision object + persistencia/auditoria de candidate ou, se ainda docs-first, contrato de schema e smokes. `AUTO_RECEIPT` deve ficar bloqueado para W3+ ate haver autoria/contexto/idempotencia/cross-tenant provados.

## Base mapeada

Classificacao: CONFIRMADO NO CODIGO / CONFIRMADO EM MIGRATION / CONFIRMADO EM DOC.

Contratos encontrados:

- `docs/whatsapp-sale-evidence-contract.md`: contrato W1A dos estados e anti-texto-livre.
- `app/api/webhooks/whatsapp/route.ts`: webhook GET/POST, HMAC, mapping, inbound persistence, parser, write gate e write canonico.
- `app/api/whatsapp/mappings/route.ts`: API autenticada para listar/criar mapping.
- `app/api/sales-sources/route.ts` e `app/api/sales-sources/[id]/rotate-secret/route.ts`: CRUD parcial/token de sales sources.
- `app/connect-ads/page.tsx` e `app/connect-ads/SalesSourceSetup.tsx`: superficie de sales source generico/custom e Meta/Google/Shopify; nao UI de mapping WhatsApp.
- `lib/origem-assistant/resolveWhatsappTenant.ts`: tenant por `whatsapp_phone_number_mappings` + `sales_sources`.
- `lib/origem-assistant/persistWhatsappInboundEvent.ts`: helper de persistencia inbound com gate proprio.
- `lib/origem-assistant/buildWhatsappReceiptCandidate.ts`: helper em memoria de candidate.
- `lib/origem-assistant/parseMerchantReply.ts`: parser estruturado simples.
- `lib/origem-assistant/buildWhatsappReceiptPayload.ts`: adapter para receipt payload.
- `lib/origem-assistant/whatsappReceiptWriteGate.ts`: gate de writes reais.
- `lib/receipt/writeReceiptCore.ts` e `lib/orders/writeCanonicalOrder.ts`: caminho canonico de venda.
- Migrations: `20260602155606_create_whatsapp_phone_number_mappings.sql`, `20260614020500_create_whatsapp_inbound_events.sql`, `20260518120000_create_sales_sources.sql`, `20260515162000_add_short_ref_to_tracking_sessions.sql`, `20260331173000_add_orders_tracking_id_canonical.sql`, `20260401004000_add_attribution_results_tracking_id_canonical.sql`.
- Scripts existentes: `test-whatsapp-tenant-resolver.ts`, `test-whatsapp-inbound-event-helper.ts`, `test-whatsapp-inbound-real-dry-run.ts`, `test-whatsapp-inbound-receipt-candidate-dry-run.ts`, `test-whatsapp-receipt-candidate.ts`, `test-whatsapp-receipt-payload-adapter.ts`, `test-whatsapp-receipt-write-gate.ts`, `run-whatsapp-webhook-receipt-local-smoke.ts`, `run-whatsapp-sales-source-smoke.ts`, `run-whatsapp-ref-per-click-smoke.ts`, `run-whatsapp-receipt-core-local-smoke.ts`, `run-receipt-radar-e2e-smoke.ts`, `run_gate_tracking_attribution_canonical.cjs`.

Contratos ausentes:

- Estado runtime unificado para `IGNORE`, `SALE_CANDIDATE`, `REVIEW_ONLY`, `AUTO_RECEIPT`.
- Tabela/camada `sale_candidates` ou `whatsapp_sale_candidates`.
- Review queue conectada ao fluxo WhatsApp Modelo B. Existe `serve.review_queue` em migrations antigas de Data Moat, mas nao ha integracao WhatsApp.
- UI de mapping WhatsApp em `/connect-ads`.
- Desconexao/revogacao segura de mapping WhatsApp via API/UI.
- Conversation context/autoria para distinguir cliente final vs lojista vs automatico.
- Idempotencia propria de candidate.

## 1. Conexao e configuracao WhatsApp

| Item | Estado | Evidencia | Leitura |
|---|---|---|---|
| Criacao de sales_source com provider `whatsapp_assistant` | EXISTE PARCIALMENTE | `app/api/sales-sources/route.ts` aceita provider; `scripts/run-whatsapp-sales-source-smoke.ts` cria `provider: "whatsapp_assistant"` | API e smoke suportam; UI cria `provider: "custom"` em `SalesSourceSetup.tsx`, nao WhatsApp Assistant. |
| UI para criar/listar mapping WhatsApp | NAO EXISTE | Busca `/api/whatsapp/mappings` em `app/connect-ads` nao encontrou consumo | Mapping existe na API, nao na UI. |
| API para criar/listar mapping | EXISTE | `app/api/whatsapp/mappings/route.ts` GET/POST | Autenticada por `requireTenantContext`; lista por `tenantId`; cria com `sales_source_id`, `phone_number_id`, `business_account_id`. |
| Fluxo para lojista inserir `phone_number_id` | EXISTE PARCIALMENTE | POST `/api/whatsapp/mappings` exige `phone_number_id`; sem UI | Possivel por API/script, nao produto final. |
| Fluxo para lojista inserir `business_account_id` | EXISTE PARCIALMENTE | POST aceita `business_account_id` opcional; sem UI | Campo existe, mas nao ha tela operacional. |
| Status visual ativo/inativo | NAO EXISTE para mapping | API retorna `status`; `/connect-ads` mostra status de sales source generico | UI nao lista mappings. |
| Desconectar/revogar mapping | NAO EXISTE | `app/api/whatsapp/mappings/route.ts` tem GET/POST, sem PATCH/DELETE | Sales source pode ser `revoked`, mapping nao tem endpoint de revogacao. |
| Mapping depende de SQL/manual/smoke/seed | EXISTE PARCIALMENTE | API existe; scripts setup/smoke inserem mappings; sem UI | Produto ainda depende de API direta ou fixture/smoke para operacao. |
| `/connect-ads` tem WhatsApp real | NAO EXISTE | `SalesSourceSetup.tsx` usa `/api/webhooks/sale?provider=custom`; `page.tsx` mostra Meta/Google/Shopify | Nao ha superficie real de WhatsApp Modelo B. |

## 2. Webhook e inbound event

Classificacao: PARCIALMENTE CONFIRMADO.

Campos Meta/WhatsApp extraidos hoje:

- `object`, `entry`, `changes`, `value.messaging_product`, `value.metadata.phone_number_id`, `entry[0].id` como `businessAccountId`, `messages[].id`, `messages[].type`, `messages[].text.body`, e contagem de `statuses`.
- Evidencia: `app/api/webhooks/whatsapp/route.ts` tipos `WhatsappPayload`, `getPhoneNumberId`, `getBusinessAccountId`, `getFirstMessageId`, `getFirstMessageText`, `getInboundMessages`, `countNestedItems`.

Campos persistidos em `whatsapp_inbound_events`:

- `tenant_id`, `sales_source_id`, `mapping_id`, `phone_number_id`, `provider_message_id`, `message_type`, `business_account_id` quando existe, `message_text` quando existe.
- Evidencia: `persistWhatsappInboundEvent` monta esses campos; migration `20260614020500_create_whatsapp_inbound_events.sql` define colunas.

Campos que existem no helper/schema mas nao sao populados de fato pelo webhook atual:

- `from_phone_hash`: NAO CONFIRMADO no runtime atual; helper aceita, schema tem coluna, webhook nao passa.
- `payload_digest`: NAO CONFIRMADO no runtime atual; helper aceita, schema tem coluna, webhook nao passa.

Campos nao extraidos ou nao persistidos hoje:

- `conversation_id`: NAO EXISTE NO REPO para este fluxo.
- `messages[].from`: NAO CONFIRMADO; tipo do webhook nao modela `from`.
- `contacts`: NAO CONFIRMADO; tipo do webhook nao modela `contacts`.
- `referral`: NAO CONFIRMADO; tipo do webhook nao modela `referral`.
- contexto de anuncio: NAO CONFIRMADO no inbound; o vinculo com tracking so aparece quando parser acha `shortRef` e `writeReceiptCore` resolve `tracking_sessions`.
- vinculo entre mensagem e tracking session antes do parser: NAO EXISTE no runtime atual.

Gate de inbound:

- `WHATSAPP_INBOUND_WRITE_ENABLED` controla persistencia inbound.
- Evidencia: `lib/origem-assistant/persistWhatsappInboundEvent.ts`.

## 3. Autoria e conversa livre

Classificacao: NAO CONFIRMADO / NAO EXISTE NO REPO.

O runtime atual nao consegue distinguir com evidencia suficiente:

- mensagem do cliente final: NAO CONFIRMADO.
- mensagem do lojista: NAO CONFIRMADO.
- mensagem automatica: NAO CONFIRMADO.
- status webhook: PARCIALMENTE CONFIRMADO apenas como contagem `statusCount`; nao ha autoria/conversa.
- mensagem de conversa sem tracking: PARCIALMENTE CONFIRMADO como mensagem persistivel, mas sem decision segura.
- mensagem com tracking ref: PARCIALMENTE CONFIRMADO via parser de `shortRef`.
- conversa iniciada por link rastreavel: NAO CONFIRMADO no inbound; existe `short_ref` por click, mas a mensagem inbound nao e ligada ao click antes do parser.
- conversa fora de janela temporal aceitavel: PARCIALMENTE CONFIRMADO apenas no `writeReceiptCore` por `tracking_sessions.expires_at`.

Bloqueador: conversa livre nao pode virar `AUTO_RECEIPT` sem autoria/conversation context. Texto livre de WhatsApp nao e fonte canonica de venda.

## 4. Candidate layer

Classificacao: PARCIALMENTE CONFIRMADO.

- `buildWhatsappReceiptCandidate` e apenas helper em memoria: CONFIRMADO NO CODIGO.
- Persistencia de candidate: NAO EXISTE NO REPO.
- Estado runtime unificado para `SALE_CANDIDATE`: NAO EXISTE NO REPO.
- Rota WhatsApp alimenta candidate com `shortRef`, `amount`, `currency`, `messageId`: PARCIALMENTE. Alimenta `messageId` e `messageText`, mas nao passa `shortRef`, `amount` ou `currency` extraidos por `parseMerchantReply`.
- Status de candidate consultavel: NAO EXISTE.
- Fila de review WhatsApp: NAO EXISTE. `serve.review_queue` existe em outro contexto, mas nao participa deste fluxo.
- Idempotencia propria de candidate: NAO EXISTE. O helper deriva `externalOrderIdCandidate` de `phoneNumberId + providerEventId/messageId`, mas nao persiste/deduplica.
- Audit trail de candidate: NAO EXISTE.
- Razao estruturada para candidate/review/ignore: PARCIALMENTE. Existem reason codes no parser, candidate, payload, gate, resolver e core, mas nao ha decision object unificado.
- Candidate consultavel por tenant: NAO EXISTE.
- Candidate contaminar Radar hoje: NAO. Candidate nao escreve `orders`, `tracking_events`, `attribution_results` ou Radar; contaminacao so ocorre pelo caminho de write real.

Leitura: W2 precisa criar camada nova de decision/candidate ou adaptar o helper com persistencia/auditoria. Apenas adaptar o helper em memoria nao fecha Modelo B.

## 5. AUTO_RECEIPT

Classificacao: CONFIRMADO NO CODIGO, condicionado e arriscado se ativado cedo.

Caminho exato atual que permite write real:

```text
POST /api/webhooks/whatsapp
-> HMAC com WHATSAPP_APP_SECRET
-> rejeicao de tenant key publico
-> resolveWhatsappTenant(phone_number_id, business_account_id)
-> evaluateWhatsappReceiptWriteGate()
-> parseMerchantReply(first message text)
-> buildWhatsappReceiptPayload(...)
-> writeReceiptCore(...)
-> tracking_events + orders + enqueue_decision_job
```

Gate:

- `ORIGEM_ASSISTANT_WHATSAPP_RECEIPT_WRITES_ENABLED === "true"`.
- Evidencia: `lib/origem-assistant/whatsappReceiptWriteGate.ts` e uso em `app/api/webhooks/whatsapp/route.ts`.

Condicoes minimas do parser:

- `status === "parsed"`, `action === "sale"`, `amount > 0`, `shortRef` presente.
- Evidencia: `parseMerchantReply` e condicional da rota.

Payload adapter:

- Exige `tenantId`, `phoneNumberId`, `messageId`, `shortRef` ou `trackingId`, `amount > 0`, moeda `BRL`.
- `external_order_id` production: `whatsapp:{phoneNumberId}:{businessAccountIdOrNone}:{messageId}`.
- Evidencia: `buildWhatsappReceiptPayload`.

Tenant/tracking guard:

- `writeReceiptCore` busca `tracking_sessions` filtrando por `tenant_id` resolvido e por `short_ref` ou `tracking_id`; rejeita sessao expirada.
- Evidencia: `writeReceiptCore`.

Idempotencia:

- `tracking_events.unique_external_id` usa `externalOrderId`; `23505` retorna duplicate.
- `orders` trata `23505` como sucesso.

Casos que nunca podem virar `AUTO_RECEIPT`:

- texto livre sem tracking ref validado;
- mensagem sem `shortRef`/`trackingId`;
- valor ausente, zero, negativo ou moeda nao BRL;
- tenant nao resolvido server-side;
- tenant vindo do payload, query string ou body externo;
- mapping/sales source inativo, revogado, duplicado ou cross-tenant;
- tracking session inexistente ou expirada;
- autoria/conversation context insuficiente quando a regra depender de conversa livre;
- candidate/review sem write gate e sem criterios de `AUTO_RECEIPT`.

Risco se gate for ligado cedo demais:

- texto curto parseado como venda pode escrever `tracking_events` e `orders` se tiver `shortRef`, mesmo sem camada persistente de candidate/review/autoria;
- `external_order_id` production nao inclui `trackingRef`, entao reuso de `messageId` para outro ref no mesmo phone/business account conflita;
- `message_text` pode ir para `notes`, persistindo texto integral ate 500 chars no receipt path.

## 6. Idempotencia e replay

Classificacao: PARCIALMENTE CONFIRMADO.

- Inbound event: `idx_whatsapp_inbound_events_phone_provider_message` unico por `(phone_number_id, provider_message_id)`. Helper trata `23505` como duplicate.
- Receipt payload: `external_order_id = whatsapp:{phoneNumberId}:{businessAccountIdOrNone}:{messageId}` em production; smoke inclui `trackingRef`.
- Tracking events: `writeReceiptCore` usa `unique_external_id` e trata `23505` como duplicate.
- Orders: `writeCanonicalOrder` usa `order_id = uniqueExternalId || trk:{trackingId}` e trata `23505` como sucesso.
- Candidate futuro: NAO EXISTE idempotencia persistente.
- `provider_message_id` e suficiente para dedupe inbound minimo, mas NAO CONFIRMADO como suficiente para candidate sem camada de estado e sem autoria/contexto.
- `messageId + phoneNumberId + businessAccountId` e suficiente para replay do write atual, mas nao suficiente para diferenciar tracking refs se uma mesma mensagem for reinterpretada com outro ref.

Duplicidades bloqueadoras para W2/W3:

- mesmo `provider_message_id` com payload divergente;
- mesmo `messageId` com `shortRef`/valor divergente;
- mesma mensagem tentando migrar de `REVIEW_ONLY` para `AUTO_RECEIPT` sem transicao auditada;
- candidate duplicate criando order;
- cross-tenant duplicate por `phone_number_id`/mapping.

## 7. Tenant resolution e cross-tenant guard

Classificacao: CONFIRMADO NO CODIGO / CONFIRMADO EM MIGRATION.

- Tenant do webhook: `resolveWhatsappTenant` usa `whatsapp_phone_number_mappings.phone_number_id`, `status = active`, opcionalmente `business_account_id`, e valida `sales_sources.id`, `status`, `provider = whatsapp_assistant`, e tenant igual.
- Campos publicos rejeitados: webhook rejeita `tenant_id`, `tenantId`, `x-tenant-id`; mappings API tambem rejeita esses campos.
- Mapping valida sales source: API busca `sales_sources`; migration tem trigger `whatsapp_phone_number_mappings_assert_sales_source_tenant`.
- Mapping valida `business_account_id`: resolver exige match quando mapping tem valor; migration indexa e permite nulo.
- `writeReceiptCore` evita tracking ref de outro tenant com `.eq("tenant_id", tenantId)` antes de `short_ref`/`tracking_id`.

Riscos restantes:

- candidate em memoria nao tem smoke cross-tenant persistente;
- `buildWhatsappReceiptCandidate` tem error code `whatsapp_candidate_tracking_tenant_mismatch`, mas nao valida tracking contra tenant por si so;
- UI/API de mapping ainda pode ser usada manualmente sem fluxo de produto que reduza erro operacional.

W2 precisa de smoke especifico para cross-tenant candidate: SIM.

## 8. Janela temporal

Classificacao: PARCIALMENTE CONFIRMADO.

- `tracking_sessions.expires_at`: CONFIRMADO. `writeReceiptCore` rejeita sessao expirada; migration antiga define janela padrao de 7 dias no tracking.
- Janela especifica para WhatsApp message: NAO EXISTE.
- Janela especifica para candidate: NAO EXISTE.
- Janela especifica para review: NAO EXISTE.

Decisao antes de W2: definir se candidate/review pode existir apos expirar tracking session, e se pode ser consultado apenas para review sem write.

## 9. Privacidade, PII e LGPD operacional

Classificacao: PARCIALMENTE CONFIRMADO.

- Texto integral da mensagem: pode ser persistido em `whatsapp_inbound_events.message_text` quando inbound gate esta on; tambem pode virar `notes` sanitizado ate 500 chars no receipt payload.
- Telefone do cliente: nao e populado de fato; helper proibe `from`/`fromPhone`/`phone` como payload direto e aceita apenas `fromPhoneHash`, mas webhook nao calcula esse hash.
- `from_phone_hash`: existe no schema/helper, nao usado de fato pelo webhook.
- `payload_digest`: existe no schema/helper, nao usado de fato pelo webhook.
- Payload bruto: helper rejeita `raw_payload`, `rawPayload`, `payload`, `fromPhone`, `from_phone`, `phone`, `from`.
- Logs/respostas: webhook mascara `tenant_id` em warnings de core e `phoneNumberIdMasked` na resposta; nao retorna raw body.

W2 precisa limitar evidencia:

- evitar raw payload e telefone claro;
- evitar texto integral amplo; se guardar `message_text`, justificar finalidade e limite;
- preferir `provider_message_id`, `phone_number_id` tecnico, `business_account_id`, `shortRef`, `amount`, hash/digest quando necessario;
- tratar `message_text`, `messages[].from`, `contacts`, telefone e raw payload como sensiveis demais para candidate por default.

## 10. Smokes/gates necessarios

Classificacao: PROPOSTA DOCUMENTAL, sem script novo nesta etapa.

| Smoke futuro | Objetivo | Camada | Inspiracao existente | Fase |
|---|---|---|---|---|
| duplicate provider message | provar dedupe inbound por `(phone_number_id, provider_message_id)` | inbound | `test-whatsapp-inbound-event-helper.ts`, `test-whatsapp-inbound-real-dry-run.ts` | W2 |
| missing tracking ref | candidate/review sem write; auto receipt bloqueado | parser/candidate/core | `test-whatsapp-receipt-payload-adapter.ts`, `test-write-receipt-core.ts` | W2 |
| tenant mismatch | candidate e write bloqueiam cross-tenant ref | tenant/candidate/core | `test-whatsapp-tenant-resolver.ts`, `run-whatsapp-webhook-receipt-local-smoke.ts` | W2/W3 |
| inactive mapping | webhook nao resolve tenant nem escreve | mapping | `test-whatsapp-tenant-resolver.ts` | W2 |
| inactive sales source | webhook nao resolve tenant nem escreve | sales source | `run-whatsapp-sales-source-smoke.ts` | W2 |
| expired tracking session | `writeReceiptCore` rejeita | receipt core | `test-write-receipt-core.ts` | W3 |
| invalid amount | parser/payload bloqueiam | parser/payload | `test-origem-assistant-parser.ts`, `test-whatsapp-receipt-payload-adapter.ts` | W2 |
| free text false positive | texto livre nao vira AUTO_RECEIPT | parser/candidate | `test-whatsapp-receipt-candidate.ts` | W2 |
| gate disabled candidate-only | gate off nao escreve, mas preserva candidate quando existir | candidate/gate | `test-whatsapp-receipt-write-gate.ts` | W2 |
| AUTO_RECEIPT gated | gate on so escreve com ref/amount/tenant validos | webhook/receipt | `run-whatsapp-webhook-receipt-local-smoke.ts` | W3 |
| candidate does not enter radar | candidate sem order/attribution/radar | candidate/radar isolation | `run-receipt-radar-e2e-smoke.ts`, `gate:tracking-attribution-canonical` | W2 |
| review-only does not write order | review queue nao cria order | review/order isolation | `run-webhook-sale-smoke.ts` como padrao no-writes | W2/W3 |
| no tenant_id from payload | payload publico rejeitado | security | `test-whatsapp-inbound-real-dry-run.ts`, `test-whatsapp-webhook-post-dry-run.ts` | W2 |
| inbound event idempotency | replay inbound nao duplica | inbound | `test-whatsapp-inbound-event-helper.ts` | W2 |

## 11. Matriz final de prontidao

| Camada | Existe hoje? | Evidencia | Lacuna | Risco se ignorar | Proxima fase sugerida | Pode ir para W2? |
|---|---|---|---|---|---|---|
| WhatsApp mapping | SIM parcial | `app/api/whatsapp/mappings/route.ts`; migration mapping | Sem UI/revogar mapping | Operacao manual e erro humano | W2A mapping UX/API contract | SIM, sem write |
| Sales source WhatsApp | SIM parcial | `run-whatsapp-sales-source-smoke.ts`; `sales_sources` API aceita provider | `/connect-ads` cria custom, nao WA | Fonte errada para mapping | W2A produto/config | SIM |
| Webhook HMAC | SIM | `WHATSAPP_APP_SECRET`; `isValidSignature` | Nao prova deploy/env ativo | Falso senso de prod-ready | Gate de env/deploy separado | SIM |
| Inbound persistence | SIM parcial | `persistWhatsappInboundEvent`; migration inbound | Gate off por default; sem hash/digest runtime | Perda de audit trail ou PII sem regra | W2A no-write evidence | SIM |
| Tenant resolution | SIM | `resolveWhatsappTenant` | Sem smoke candidate cross-tenant | Cross-tenant candidate/write | W2 smoke | SIM |
| Parser estruturado | SIM parcial | `parseMerchantReply` | Texto livre limitado; autoria ausente | Venda falsa | W2 decision layer | SIM, sem auto write |
| Candidate helper | SIM parcial | `buildWhatsappReceiptCandidate` | Helper em memoria; rota nao passa amount/ref | Candidate inconsistente | W2 candidate adapter | SIM |
| Candidate persistence | NAO | Busca por `sale_candidates` sem tabela | Sem dedupe/auditoria/consulta | Sem review seguro | W2 contrato/schema proprio | SIM com criterios |
| Review queue | NAO para WhatsApp | `serve.review_queue` existe fora do fluxo; sem integracao WA | Sem REVIEW_ONLY operacional | Ambiguos viram descarte ou write | W2/W3 separado | NAO ate contrato |
| AUTO_RECEIPT | SIM condicional | webhook + gate + `writeReceiptCore` | Sem autoria/candidate persistido | Writes prematuros | W3+ | NAO para W2 |
| Idempotencia inbound | SIM | unique `(phone_number_id, provider_message_id)` | Sem payload divergence check | Replay divergente silencioso | W2 smoke | SIM |
| Idempotencia candidate | NAO | helper sem persistencia | Sem chave/transicao | Duplicar review/write | W2 | SIM, se no-write |
| Idempotencia order | SIM | `writeReceiptCore`, `writeCanonicalOrder` | `external_order_id` prod sem trackingRef | Conflito de mensagem reusada | W3 ajuste/contrato | NAO para auto |
| Cross-tenant guard | SIM parcial | resolver + core `.eq("tenant_id")` | Candidate helper nao valida tracking tenant | Candidate inseguro | W2 smoke | SIM |
| Conversation context | NAO | webhook nao modela contacts/referral/from/conversation_id | Sem autoria/contexto | Texto livre perigoso | Discovery/W2 contract | NAO para auto |
| Authorship/message origin | NAO | sem `messages[].from`/author classification | Cliente vs lojista indistinto | Auto write indevido | Discovery adicional | NAO para auto |
| Temporal window | SIM parcial | `tracking_sessions.expires_at` | Sem janela message/candidate/review | Review/write fora da janela | W2 contract | SIM, bloqueando auto |
| Privacy/PII | SIM parcial | raw payload proibido; text persistivel; masks | Sem politica candidate evidence | Excesso de PII | W2 evidence minimization | SIM |
| Smokes/gates | SIM parcial | scripts existentes | Faltam candidate/review/radar isolation | Regressao silenciosa | W2/W3 smokes | SIM docs/plano |
| UI connect-ads | NAO para WA B | `SalesSourceSetup.tsx` custom webhook; no mapping UI | Sem produto para lojista conectar WA | Operacao manual | W2/W3 UX depois de contrato | NAO inicialmente |
| Radar isolation | SIM parcial | candidate nao escreve; core escreve downstream | Sem smoke candidate-no-radar | Candidate pode contaminar se mal integrado | W2 smoke | SIM |

## O que ja esta pronto para W2

- Resolver tenant por mapping server-side, sem aceitar `tenant_id` publico.
- Criar/listar mapping por API autenticada.
- Criar sales source `whatsapp_assistant` por API/script, embora sem UI dedicada.
- Persistir inbound minimo sob gate.
- Reusar parser/payload/core como referencias de contrato.
- Reaproveitar scripts existentes como base para smokes.

## O que bloqueia W2 de AUTO_RECEIPT

- Autoria e conversation context nao existem.
- `SALE_CANDIDATE` nao e estado runtime unificado nem persistido.
- `REVIEW_ONLY` nao existe para WhatsApp.
- Candidate nao tem idempotencia/audit trail/consulta por tenant.
- UI de mapping WhatsApp nao existe.
- Smokes de candidate no-write, radar isolation e cross-tenant candidate ainda nao existem.

## O que pertence a W3 ou posterior

- Ligar `AUTO_RECEIPT` em producao.
- Review queue operacional com UI.
- Mudancas em dashboard/Radar.
- Qualquer IA/detector/score.
- Qualquer mudanca em tracking spine, attribution ou order semantics.

## Buscas read-only executadas

- `rg "whatsapp" app lib scripts docs supabase/migrations package.json`: mapeou superficie ampla de WhatsApp.
- `rg "REVIEW_ONLY|SALE_CANDIDATE|AUTO_RECEIPT|IGNORE" app lib scripts docs`: confirmou que os estados so aparecem no contrato W1A, nao em runtime.
- `rg "from_phone_hash|payload_digest|provider_message_id|business_account_id|phone_number_id" app lib supabase/migrations`: confirmou campos inbound/schema e lacunas de populacao runtime.
- `rg "whatsapp_assistant|sales_sources|whatsapp_phone_number_mappings" app lib scripts docs supabase/migrations`: confirmou sales source/mapping/migrations/scripts.
- `rg "contacts|referral|messages\\[\\]\\.from|display_phone_number|conversation_id|conversation|from_phone_hash|payload_digest|message_text|raw_payload|rawBody|console\\.warn|tenant_id_masked|phoneNumberIdMasked" app/api/webhooks/whatsapp/route.ts lib/origem-assistant docs/whatsapp-sale-evidence-contract.md`: confirmou ausencia de contextos ricos e redaction parcial.

Nota: uma tentativa intermediaria de busca com regex complexa para `provider:\s*` falhou por erro de escape; foi repetida com padrao simples e os achados acima.
