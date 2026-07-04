# WhatsApp Sale Candidate Dry-Run Contract

## Status

W2B-2C. no-write. pre-runtime. pre-persistence.

## Objetivo

Este contrato documenta o adapter dry-run do WhatsApp Sale Candidate.

O adapter apenas aproxima dados normalizados do decision object. Ele nao e webhook runtime, nao autoriza write, nao confirma venda, nao cria persistencia e nao promove candidate para order, attribution, Radar ou AUTO_RECEIPT.

## Entradas oficiais

- `tenantContext`
- `inboundMessage`
- `parsedSignal`
- `safety`

## Regra de autoridade

`tenantContext` representa contexto ja resolvido por backend, sessao ou fonte interna segura.

`tenant_id`, `tenantId` ou `x-tenant-id` vindos de payload publico nunca sao autoridade. Quando aparecem, devem ser tratados como sinal de bloqueio ou seguranca.

`prohibitedPayloadKeys` e sinal de seguranca. Ele nao e fonte de propriedades dinamicas, nao redefine `tenantContext` e nao deve criar chaves dinamicas no decision input.

## Saidas oficiais

O resultado oficial do dry-run deve conter:

- `ok`
- `mode="dry_run"`
- `decision`
- `acceptedForWrite=false`
- `touchedPersistence=false`
- `touchedOrder=false`
- `touchedAttribution=false`
- `touchedRadar=false`
- `touchedReceiptCore=false`
- `warnings`

`warnings` deve ser seguro para retorno operacional e nao pode substituir falha de contrato.

## Flags do decision object

As flags abaixo devem permanecer false:

- `saleConfirmed=false`
- `canWriteOrder=false`
- `canWriteAttribution=false`
- `canEnterRadar=false`
- `canAutoReceipt=false`

## O que este contrato nao permite

- webhook runtime
- persistence
- Supabase
- order
- attribution
- Radar
- AUTO_RECEIPT
- external API
- nova fonte de verdade
- tenant publico como autoridade

## Relacao com cadeia canonica

`tracking_links -> tracking_sessions/click_events -> orders -> attribution_results -> radar` continua sendo a cadeia canonica.

`tracking_links → tracking_sessions/click_events → orders → attribution_results → radar` e a mesma cadeia canonica expressa com seta visual para auditoria documental.

O dry-run nao entra nessa cadeia. O dry-run nao cria order, nao cria attribution_result e nao alimenta Radar.

## Politica de PII

O dry-run nao deve retornar:

- payload bruto
- telefone completo
- token
- secret
- conversa integral

`warnings` devem ser seguros, sem PII bruta, sem segredo e sem payload integral.

## Proxima fase permitida

A proxima fase permitida pode tratar apenas de contrato, boundary ou dry-run controlado.

Qualquer persistencia exige prompt proprio, migration propria, rollback proprio e prova de zero impacto em orders, attribution e Radar.

## Criterios de regressao

E regressao:

- qualquer `true` em flags no-write
- qualquer Supabase, `fetch` ou API externa
- qualquer write path
- qualquer uso de `prohibitedPayloadKeys` para criar chaves dinamicas
- qualquer interpretacao do dry-run como venda confirmada, runtime webhook, persistencia, order, attribution, Radar ou AUTO_RECEIPT
