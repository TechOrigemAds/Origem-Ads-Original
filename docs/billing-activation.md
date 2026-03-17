# Billing MVP — Ativação operacional (Stripe)

Esta checklist liga o núcleo de billing já implementado: checkout, webhook, portal e snapshot local.

## Variáveis obrigatórias
- `STRIPE_SECRET_KEY`: chave secret da conta Stripe (modo correspondente ao ambiente).
- `STRIPE_WEBHOOK_SECRET`: secret do endpoint de webhook criado no Stripe.
- Preço por plano (escolha **uma** das opções):
  - Opção 1 (recomendada, price multi-moeda único por plano):
    - `STRIPE_PRICE_PROTECAO`
    - `STRIPE_PRICE_LUCRO`
  - Opção 2 (fallback por bucket):
    - `STRIPE_PRICE_BR_PROTECAO`, `STRIPE_PRICE_BR_LUCRO`
    - `STRIPE_PRICE_EMERGING_PROTECAO`, `STRIPE_PRICE_EMERGING_LUCRO`
    - `STRIPE_PRICE_US_PROTECAO`, `STRIPE_PRICE_US_LUCRO`
    - `STRIPE_PRICE_EU_PROTECAO`, `STRIPE_PRICE_EU_LUCRO`
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`

Preencha em:
- local: `.env.local` (use `.env.example` como guia).
- Vercel: `vercel env add` para `production` e `preview`.

## Migration obrigatória (remota)
Aplicar `20260317173000_billing_core_snapshot.sql` no banco remoto:
- cria/atualiza `subscriptions` com `plan`, `billing_bucket`, `cancel_at_period_end`, `checkout_session_id` único.
- cria `stripe_webhook_events` para deduplicação.

Execute com credenciais corretas do Supabase CLI (não rodou porque o CLI local falhou com `cli_login_postgres`):
```
supabase db push
```
ou rode a SQL manualmente no painel remoto.

## Webhook Stripe
- Endpoint: `https://origemads.com.br/api/webhooks/stripe`
- Eventos mínimos:
  - `checkout.session.completed`
  - `customer.subscription.created`
  - `customer.subscription.updated`
  - `customer.subscription.deleted`
  - `invoice.paid`
  - `invoice.payment_failed`
- Configure no Stripe com o secret copiado para `STRIPE_WEBHOOK_SECRET`.

## Fluxo esperado
1) Pricing → plano Proteção/Lucro → `/billing/checkout?plan=...`
2) Auth (se necessário) → checkout Stripe (trial 7 dias configurado no checkout)
3) Stripe cria session e assinatura; webhook grava snapshot em `subscriptions`
4) Entitlement:
   - ativo = `protecao` → acesso Proteção
   - ativo = `lucro` → acesso Lucro e Proteção
5) Portal: `/api/billing/portal?return_to=/dashboard/account` abre portal Stripe para customer existente.

## Smoke end-to-end (staging)
1. Preencher `.env.local` com todos `STRIPE_*` e `SUPABASE_*` válidos.
2. Subir local: `npm run dev` ou `npm run start` + `stripe listen --forward-to localhost:3000/api/webhooks/stripe`.
3. Criar usuário novo:
   - pricing → clicar Lucro
   - passar pelo auth → deve redirecionar para o checkout
4. Concluir checkout Stripe (cartão de teste) → confirmar trial 7 dias no painel Stripe.
5. Conferir logs do webhook (Stripe CLI) sem erro e sem duplicação.
6. Verificar snapshot local:
   - `subscriptions` tem `plan`, `billing_bucket`, `stripe_subscription_id`, `active=true`, `trial_ends_at`, `current_period_end`, `checkout_session_id` único.
7. Abrir `/dashboard`:
   - Proteção acessível
   - Lucro acessível apenas se `plan=lucro`
8. Abrir portal:
   - `/api/billing/portal?return_to=/dashboard/account` → portal Stripe carregando a subscription.

## Observações
- Se o webhook receber evento repetido, a deduplicação usa `stripe_webhook_events.event_id`.
- Sem as envs Stripe reais, o fluxo não funciona: checkout falha e webhook não valida.
- Enquanto a migration não estiver no remoto, o snapshot ficará incompleto e a deduplicação não funciona.
