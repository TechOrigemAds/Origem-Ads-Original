# Contrato - WhatsApp Receipt Candidate - Origem Assistant E3C

## 1. Estado

Este documento e contrato de payload/candidate.
E3C nao implementa nada.

Declaracoes explicitas:

* nao chama `/api/receipt`;
* nao chama `/api/sale`;
* nao chama `/api/webhooks/sale`;
* nao cria order;
* nao chama Core v0;
* nao persiste `conversation_events`;
* nao altera tracking/radar/billing/paywall/dashboard;
* nao chama Meta;
* nao testa mensagem real.

## 2. Base E2/E3A/E3B

Estado anterior consolidado:

* E2 validou inbound real sem writes;
* E2 exige HMAC, extrai `phone_number_id`, resolve tenant server-side por `resolveWhatsappTenant` e responde de forma sanitizada;
* E3A definiu a ponte WhatsApp -> Core v0 / receipt canonico sem liberar `/api/receipt`, order ou `conversation_events`;
* E3B identificou `/api/receipt` como caminho atual do Core v0 do Origem Assistant;
* E3B registrou blockers de cross-tenant guard e replay/idempotencia para qualquer write real.

## 3. Definicao de receipt candidate

`receipt candidate` e um objeto interno, sanitizado e sem side effect.

Ele pode representar:

* uma tentativa estruturada de traduzir contexto WhatsApp + mapping + tracking validado em shape compativel com o Core v0;
* um preflight para futura montagem de payload de receipt;
* um artefato de validacao para helper sem rede e sem banco.

Ele NAO representa:

* venda confirmada;
* order;
* receipt real;
* autorizacao para chamar `/api/receipt`;
* sinal canonico de revenue, attribution ou radar.

Conclusao:

* candidate serve apenas para preparar E3D/E3E sem writes;
* candidate ainda nao e venda/order porque o repo exige tenant confiavel, tracking validado, caminho canonico e idempotencia de write separada.

## 4. Fontes confiaveis permitidas

Fontes permitidas como entrada do candidate:

* `tenantId` resolvido server-side por `resolveWhatsappTenant`;
* `mappingId`;
* `salesSourceId`;
* `phone_number_id`;
* `business_account_id`, se presente e validado;
* payload Meta sanitizado;
* `tracking_id`, `short_ref`, tracking link ou sessao somente se validados contra tenant;
* campos derivados por `parseMerchantReply` e `buildAssistantSummary` quando houver match forte previsto no contrato.

## 5. Fontes proibidas como autoridade

Sao proibidas como autoridade:

* `tenant_id` publico;
* `messages[].from`;
* `display_phone_number`;
* nome de contato;
* texto livre;
* imagem/print/OCR;
* IA como prova de pagamento;
* source token como contrato final;
* Meta/WhatsApp como fonte canonica de revenue, attribution ou radar.

## 6. Payload minimo do receipt atual

Campos esperados por `/api/receipt` no estado atual do repo:

| Campo | Origem proposta | Obrigatorio? | Confianca | Observacao |
| ----- | --------------- | -----------: | --------- | ---------- |
| `tracking_id` | tracking validado ou `short_ref` normalizavel | sim | claro | `/api/receipt` aceita ref que resolva em `tracking_sessions`; `buildReceiptPayloadCandidate` hoje envia `shortRef` |
| `revenue` | parser estruturado quando houver valor explicito > 0 | sim | claro | rota rejeita ausente ou `<= 0` |
| `currency` | parser/contrato; default `BRL` | nao | claro | rota aplica default `BRL` |
| `external_order_id` | chave idempotente futura da ponte | nao | claro | rota aceita opcional; sem ela gera chave unica por chamada |
| `product_name` | derivacao futura explicita | nao | inferido | existe na rota, mas Core v0 atual nao produz esse campo |
| `notes` | tag controlada do helper | nao | claro | candidate atual usa `"Origem Assistant Core"` |
| tenant autenticado | nunca do body; vem do backend | sim | claro | nao e campo do body, mas e requisito real do write path |
| `ad_id` | nao necessario para `/api/receipt` | nao | claro | requerido em `/api/sale`, nao em `/api/receipt` |
| prova de venda confirmada | contrato posterior | sim para write real | bloqueado | E3C nao libera confirmacao automatica |

Nao ha blocker para definir o candidate sem writes, mas ha blocker para write real sem contrato posterior de confirmacao/idempotencia.

## 7. Payload do WhatsApp receipt candidate

Shape futuro sugerido, sem implementar:

```ts
type WhatsappReceiptCandidate = {
  tenantId: string;
  mappingId: string;
  salesSourceId: string;
  phoneNumberId: string;
  businessAccountId?: string;
  trackingId?: string;
  shortRef?: string;
  amount?: number;
  currency?: "BRL";
  externalOrderIdCandidate?: string;
  messageId?: string;
  providerEventId?: string;
  rawConfidence: "none" | "weak" | "structured";
  saleConfirmed: false;
};
```

Regra de campos:

* Minimos para candidate util:
  * `tenantId`
  * `mappingId`
  * `salesSourceId`
  * `phoneNumberId`
  * `rawConfidence`
  * `saleConfirmed: false`
* Minimos para candidate potencialmente compatibilizavel com receipt futuro:
  * um entre `trackingId` ou `shortRef` validado;
  * `amount > 0`;
  * `currency = "BRL"` quando houver valor;
  * `externalOrderIdCandidate` somente como proposta de dedupe futura.
* Opcionais:
  * `businessAccountId`
  * `messageId`
  * `providerEventId`
* Derivados:
  * `trackingId` e/ou `shortRef` vindos de contexto validado, nunca inventados;
  * `amount` e `currency` apenas quando o parser retornar estrutura compativel;
  * `externalOrderIdCandidate` a partir de chave de replay futura, nunca de timestamp solto sem contrato.
* Proibidos:
  * `tenant_id` publico;
  * `messages[].from`;
  * `display_phone_number`;
  * `contact name`;
  * payload de OCR;
  * qualquer flag `saleConfirmed: true`.

## 8. Politica de confirmacao de venda

Regras obrigatorias:

* texto livre nao confirma venda;
* OCR/IA nao confirma venda;
* mensagem do cliente nao confirma pagamento;
* frases como `paguei`, `feito`, `mande o recibo`, `ok`, `agora foi`, `ja caiu` ou similares nao bastam;
* WhatsApp sozinho nao e fonte de verdade de venda no v1;
* E3C nao aprova venda automatica por WhatsApp.

Venda real so pode existir depois de contrato posterior que defina:

* confirmacao de venda aceitavel;
* chave de idempotencia obrigatoria;
* cross-tenant guard;
* caminho canonico de write.

## 9. Idempotencia e replay

Premissas:

* Meta pode reenviar eventos;
* candidate nao cria order, entao nao precisa gravar idempotencia ainda;
* antes de qualquer write real, E4 deve definir idempotency key obrigatoria.

Componentes candidatos de chave futura, sem implementar:

* `provider = whatsapp`;
* `phone_number_id`;
* `message.id`, quando existir;
* `business_account_id`, quando existir;
* `tracking_id` ou `short_ref` validado;
* hash sanitizado de campos estruturais estaveis, se necessario.

Regras:

* a chave futura nao pode depender so de texto livre;
* a chave futura nao pode depender so de timestamp;
* a chave futura nao pode depender de `messages[].from` como autoridade;
* reentrega Meta deve reconhecer candidate ja visto antes de qualquer write.

Blockers obrigatorios:

* `E4_BLOCKED_IDEMPOTENCY_CONTRACT_REQUIRED`
* `E4_BLOCKED_REPLAY_POLICY_REQUIRED`

## 10. Cross-tenant guard

Guard obrigatorio antes de qualquer write real:

* tenant do WhatsApp mapping deve bater com tenant do tracking/link/session;
* tenant do candidate deve bater com tenant esperado por `/api/receipt`;
* `shortRef` ou `trackingId` so entram no candidate como entrada forte se ja houver validacao contra o tenant resolvido;
* mismatch bloqueia;
* mismatch nao chama `/api/receipt`;
* mismatch nao cria order;
* mismatch retorna erro sanitizado.

Blocker obrigatorio:

* `E4_BLOCKED_CROSS_TENANT_GUARD_REQUIRED`

## 11. Erros seguros sugeridos

* `whatsapp_candidate_tenant_not_resolved`
* `whatsapp_candidate_payload_unsupported`
* `whatsapp_candidate_tracking_missing`
* `whatsapp_candidate_tracking_tenant_mismatch`
* `whatsapp_candidate_receipt_payload_unclear`
* `whatsapp_candidate_sale_not_confirmed`
* `whatsapp_candidate_idempotency_required`
* `whatsapp_candidate_write_blocked`
* `whatsapp_candidate_server_error`

## 12. Criterios para E3D

E3D helper candidate sem writes so pode avancar se:

* este contrato estiver commitado;
* helper nao chamar endpoints;
* helper nao criar order;
* helper nao acessar Supabase, salvo contrato futuro proprio;
* helper usar apenas input ja resolvido/sanitizado;
* helper retornar candidate ou erro seguro;
* helper mantiver `saleConfirmed: false`;
* teste isolado sem rede/banco for criado.

## 13. Criterios de bloqueio para prompts futuros

Bloquear prompts que:

* chamem `/api/receipt` em E3D;
* criem order;
* usem texto livre como venda confirmada;
* usem OCR/IA como prova de pagamento;
* aceitem `tenant_id` publico;
* usem `messages[].from` como tenant;
* usem `display_phone_number` como tenant;
* ignorem idempotencia;
* ignorem cross-tenant guard;
* criem fonte paralela de revenue/attribution/radar;
* persistam `conversation_events` antes de contrato proprio.

## 14. Decisao E3C

`E3C_CONTRACT_APPROVED_FOR_HELPER_NO_WRITES`

Justificativa conservadora:

* o candidate pode ser definido com clareza suficiente sem gravar nada;
* `buildReceiptPayloadCandidate` e `parseMerchantReply` ja mostram o nucleo do shape esperado;
* os blockers restantes sao de write real, nao de helper sem writes;
* `saleConfirmed` permanece obrigatoriamente `false`.

## 15. Proxima etapa

`E3D - helper buildWhatsappReceiptCandidate sem writes`
