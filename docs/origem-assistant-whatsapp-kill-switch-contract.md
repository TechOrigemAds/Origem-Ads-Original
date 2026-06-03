# Contrato — Kill Switch WhatsApp Receipt Writes — Origem Assistant E4-KILL

## 1. Estado

E4-KILL e contrato documental.
E4-KILL nao implementa runtime.

Explicitamente:

- sem `/api/receipt`;
- sem `/api/sale`;
- sem `/api/webhooks/sale`;
- sem order;
- sem `tracking_events`;
- sem Core v0 runtime;
- sem `conversation_events`;
- sem tracking/radar/billing/paywall/dashboard;
- sem chamada Meta real;
- sem mensagem real;
- sem cleanup;
- sem smoke.

## 2. Problema que o kill switch resolve

Qualquer write originado do WhatsApp toca zona vermelha porque pode criar:

- `tracking_events`;
- `orders`;
- `decision_jobs`;
- attribution/radar downstream.

Contratos de confirmacao, idempotencia e cross-tenant guard nao bastam sem uma trava operacional server-side que mantenha o write desligado por padrao.

## 3. Nome contratado da flag

Nome contratual futuro:

`ORIGEM_ASSISTANT_WHATSAPP_RECEIPT_WRITES_ENABLED=false`

Regras:

- E4-KILL nao cria a env var;
- E4-KILL nao altera `.env.example`;
- E4-KILL nao altera Vercel;
- E4-KILL apenas torna esse nome requisito contratual para etapa futura.

## 4. Default obrigatorio

- default deve ser off;
- ausencia da variavel deve ser tratada como off;
- valor diferente de `"true"` deve ser tratado como off;
- producao deve continuar off ate gate proprio;
- preview/homolog so pode ligar com prompt proprio, validacao propria e cleanup/rollback definido.

## 5. Local obrigatorio da checagem futura

A checagem futura deve ocorrer server-side antes de qualquer:

- chamada a `/api/receipt`;
- criacao de order;
- criacao de `tracking_events`;
- chamada de Core v0 runtime;
- enqueue de decisao;
- attribution/radar downstream.

Regras:

- a checagem nao pode acontecer so no frontend;
- a checagem nao pode depender de resposta sanitizada ao cliente;
- a checagem precisa falhar fechado.

## 6. O que a flag NAO pode depender

O kill switch nao pode depender de:

- header publico;
- query param;
- body enviado pelo cliente;
- payload Meta;
- `messages[].from`;
- `display_phone_number`;
- `tenant_id` publico;
- texto livre;
- OCR/IA;
- role do usuario final;
- botao de UI;
- `localStorage`/`sessionStorage`;
- cookie controlavel pelo cliente.

## 7. Comportamento esperado quando OFF

Quando off:

- inbound WhatsApp pode continuar validando HMAC;
- pode continuar resolvendo tenant server-side;
- pode continuar gerando `receipt candidate`;
- deve continuar `saleConfirmed: false`;
- deve retornar resposta sanitizada;
- nao pode chamar `/api/receipt`;
- nao pode criar order;
- nao pode criar `tracking_events`;
- nao pode acionar Core v0 runtime;
- nao pode disparar cleanup;
- nao pode criar side effect canonico.

## 8. Comportamento esperado quando ON

ON sozinho nao libera write.

Mesmo com flag ON, write futuro so pode ocorrer se tambem passarem:

- confirmacao estruturada de venda;
- idempotencia/replay;
- cross-tenant guard;
- payload minimo para `/api/receipt`;
- tenant/auth/mapping de teste;
- cleanup/rollback;
- ambiente nao producao, enquanto nao houver rollout;
- smoke proprio aprovado.

## 9. Relacao com contratos anteriores

| Contrato | Papel | Status apos E4-KILL |
| -------- | ----- | ------------------- |
| E4A sale confirmation | bloquear confirmacao fraca de venda por WhatsApp | continua obrigatorio |
| E4B idempotency/replay | bloquear duplicidade e exigir `external_order_id` estavel | continua obrigatorio |
| E4C cross-tenant guard | exigir compatibilidade `mapping === tracking === receipt context` | continua obrigatorio |
| E4D-0 runtime compatibility | mapear dependencia de `requireTenantContext` e efeitos reais do receipt | continua obrigatorio |
| E4D-0B tenant/auth/cleanup discovery | mapear tenant, auth e cleanup de teste | continua obrigatorio |
| E4D-0C cleanup/rollback | definir filtros e limites de cleanup/rollback | continua obrigatorio |
| E4-KILL kill switch | exigir trava server-side off por padrao antes de qualquer write futuro | aprovado sem runtime |

## 10. Testes obrigatorios antes de implementacao futura

Sem implementar agora, a etapa futura precisa provar:

- flag ausente bloqueia write;
- flag `"false"` bloqueia write;
- flag valor inesperado bloqueia write;
- flag `"true"` sozinha nao cria write sem demais guards;
- tentativa com HMAC valido mas flag off nao cria order;
- tentativa com replay e flag off nao cria duplicidade;
- tentativa cross-tenant e flag on bloqueia por E4C;
- ausencia de `external_order_id` estavel bloqueia;
- busca final confirma zero `orders`;
- busca final confirma zero `tracking_events`.

## 11. Criterios de implementacao futura

Implementacao futura so pode ocorrer em prompt proprio e deve:

- alterar no maximo rota/helper estritamente necessarios;
- falhar fechado;
- ter teste isolado;
- rodar lint/build;
- rodar regressões WhatsApp existentes;
- provar zero writes quando off;
- nao liberar `/api/receipt` sem etapa propria.

## 12. Bloqueios explicitos

Continuam bloqueados:

- write real;
- `/api/receipt`;
- `/api/sale`;
- `/api/webhooks/sale`;
- order;
- `tracking_events`;
- Core v0 runtime;
- `conversation_events`;
- attribution real;
- radar update real;
- smoke que crie order;
- cleanup operacional;
- producao limitada.

## 13. Decisao E4-KILL

`E4KILL_CONTRACT_APPROVED_NO_RUNTIME`

## 14. Proxima etapa unica

`E4D-1 — implementar kill switch server-side em modo off, sem writes`

E4D-1:

- deve implementar apenas a leitura/checagem defensiva da flag;
- nao deve chamar `/api/receipt`;
- nao deve criar order;
- nao deve criar `tracking_events`;
- nao deve liberar Core v0 runtime;
- deve provar que flag off preserva zero writes.
