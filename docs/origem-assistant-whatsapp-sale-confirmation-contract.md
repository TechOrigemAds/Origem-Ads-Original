# Contrato — Confirmação de Venda WhatsApp — Origem Assistant E4A

## 1. Estado

E4A é contrato documental.
E4A não implementa write.

Estado explícito desta fase:

* sem `/api/receipt`;
* sem `/api/sale`;
* sem `/api/webhooks/sale`;
* sem order;
* sem Core v0 runtime;
* sem `conversation_events`;
* sem tracking/radar/billing/paywall/dashboard;
* sem chamada Meta real;
* sem mensagem real.

## 2. Base validada

* E3 fechou a ponte WhatsApp -> `receipt candidate` sem writes;
* `receipt candidate` existe;
* a rota retorna `receiptCandidate`;
* a rota mantém `saleConfirmed: false`;
* E3 não libera write real;
* E3 não prova venda real.

## 3. Princípio central

WhatsApp sozinho NÃO confirma venda no v1.

Não confirmam venda:

* `paguei`;
* `feito`;
* `mande o recibo`;
* `pode emitir`;
* `já mandei`;
* texto livre;
* imagem;
* print;
* OCR;
* interpretação de IA;
* áudio;
* nome do contato;
* remetente `messages[].from`;
* `display_phone_number`;
* `tenant_id` público;
* Meta/WhatsApp como fonte canônica de revenue.

## 4. O que pode virar apenas candidate sem write

Pode virar `receipt candidate` sem write:

* tenant resolvido server-side;
* mapping WhatsApp;
* `phone_number_id`;
* `business_account_id` validado;
* `trackingId` ou `shortRef`, se validado;
* valor estruturado, se vier de fonte permitida;
* `messageId` e `providerEventId` como hint de dedupe futuro, nunca como autorização de write.

O candidate:

* não é venda;
* não é order;
* não é receipt real;
* não chama `/api/receipt`;
* não muda radar;
* não altera attribution.

## 5. Matriz de fontes de confirmação

| Fonte de confirmação | Status para v1 | Pode gerar candidate? | Pode gerar write? | Observação |
| -------------------- | -------------- | --------------------: | ----------------: | ---------- |
| WhatsApp texto livre | bloqueado para write | sim, quando sanitizado | não | não prova pagamento nem venda confirmada |
| OCR/IA | bloqueado para write | não | não | interpretação probabilística não vira revenue canônico |
| imagem/print | bloqueado para write | não | não | evidência não estruturada, sujeita a fraude e ambiguidade |
| gateway/webhook de pagamento | candidato futuro, contrato próprio | não nesta fase | não nesta fase | precisa contrato específico e prova de fonte |
| operador/admin manual | candidato futuro, contrato próprio | não nesta fase | não nesta fase | exige trilha autorizada e auditável separada |
| payload estruturado validado | candidato futuro, exige E4B/E4C | sim | não | ainda depende de replay/idempotência e cross-tenant guard |
| `/api/receipt` | bloqueado agora | não | não | writer canônico do assistant, mas fora do escopo atual |
| `/api/sale` | bloqueado para ponte WhatsApp | não | não | writer mais amplo, com side effects extras |
| `/api/webhooks/sale` | não canônico para esta ponte sem discovery próprio | não | não | trust model de webhook/source token, não do inbound WhatsApp |

## 6. Kill switch obrigatório antes de qualquer write

Qualquer write real futuro originado pelo WhatsApp exige kill switch server-side obrigatório, desligado por padrão.

Nome sugerido apenas como contrato, sem implementação neste prompt:

`ORIGEM_ASSISTANT_WHATSAPP_RECEIPT_WRITES_ENABLED=false`

Regras obrigatórias:

* default off;
* não pode depender de header público;
* não pode depender de flag enviada pelo cliente;
* não pode ser ativado por payload Meta;
* deve ser validado no backend/server-side;
* deve bloquear antes de `/api/receipt`;
* deve bloquear antes de order;
* deve bloquear antes de Core v0 runtime;
* deve ter teste/smoke próprio antes de qualquer produção;
* deve ter rollback claro.

E4A não cria env var, não altera `.env.example` e não implementa kill switch.
E4A apenas torna o kill switch requisito obrigatório para E4 futuro.

## 7. Critérios mínimos antes de qualquer write futuro

* confirmação estruturada aprovada;
* idempotência/replay aprovado;
* cross-tenant guard aprovado;
* `trackingId` ou `shortRef` validado contra tenant;
* payload mínimo para `/api/receipt` validado;
* kill switch server-side implementado e testado;
* ambiente/tenant de teste;
* rollback/cleanup;
* prova de não duplicidade;
* gate antes de produção.

## 8. Bloqueios explícitos

Permanecem bloqueados:

* write real;
* `/api/receipt`;
* `/api/sale`;
* `/api/webhooks/sale`;
* order;
* Core v0 runtime;
* `conversation_events`;
* attribution real;
* radar update real;
* produção limitada;
* mensagem real;
* smoke que crie order.

## 9. Decisão E4A

`E4A_SALE_CONFIRMATION_CONTRACT_APPROVED_NO_WRITES`

## 10. Próxima etapa

`E4B-Discovery — mapear idempotência/replay real antes de contrato fechado`

A próxima etapa não deve implementar idempotência.
A próxima etapa não deve criar migration.
A próxima etapa não deve chamar `/api/receipt`.

Ela deve mapear:

* `external_order_id`;
* `unique_external_id`;
* `messageId`;
* `providerEventId`;
* comportamento de duplicidade em `writeCanonicalOrder`;
* riscos para replay Meta.
