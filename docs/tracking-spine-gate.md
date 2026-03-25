# Tracking Spine Gate (Regressao e Pre-Deploy)

## Objetivo
Garantir a cadeia homologada sem regressao:

`tracking_link -> tracking_session -> click_event -> order -> attribution_results -> /api/radar -> dashboard`

## Comandos oficiais

### Local (auto sobe o app)
```bash
npm run gate:tracking-spine:local
```

### Homologacao (usa URL remota)
```bash
SMOKE_APP_URL=https://<url-homolog> npm run gate:tracking-spine:homolog
```

### Pre-deploy preview (URL remota por alvo)
```bash
SMOKE_APP_URL_PREVIEW=https://<preview-url> npm run predeploy:preview
```

### Pre-deploy prod (URL remota por alvo)
```bash
SMOKE_APP_URL_PROD=https://<prod-url> npm run predeploy:prod
```

## Gate em pre-deploy

Os comandos abaixo passam pelo gate automaticamente:

- `npm run deploy:preview` (via `predeploy:preview`)
- `npm run deploy:prod` (via `predeploy:prod`)

Executor atual de release:

- fluxo via `npm run deploy:preview` / `npm run deploy:prod` (CLI `vercel` local ou pipeline externo)
- nao existe workflow versionado em `.github/workflows` neste repositorio

## Env minima

- `NEXT_PUBLIC_SUPABASE_URL` ou `SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` ou `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`

Para cron protegido (homolog/prod), o gate usa automaticamente um destes:

- `CRON_SECRET`
- `VERCEL_CRON_SECRET`
- `CONTROL_ROOM_SECRET`

## Setup minimo por ambiente remoto

### Preview
- `SMOKE_APP_URL_PREVIEW` (ou `SMOKE_APP_URL` como fallback)
- `CRON_SECRET` (ou `VERCEL_CRON_SECRET`/`CONTROL_ROOM_SECRET`)
- `NEXT_PUBLIC_SUPABASE_URL` (ou `SUPABASE_URL`)
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` (ou `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`)
- `SUPABASE_SERVICE_ROLE_KEY`

### Producao
- `SMOKE_APP_URL_PROD` (ou `SMOKE_APP_URL` como fallback)
- `CRON_SECRET` (ou `VERCEL_CRON_SECRET`/`CONTROL_ROOM_SECRET`)
- `NEXT_PUBLIC_SUPABASE_URL` (ou `SUPABASE_URL`)
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` (ou `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`)
- `SUPABASE_SERVICE_ROLE_KEY`

## Prioridade de resolucao (oficial)

### URL de smoke (preview)
1. `SMOKE_APP_URL_PREVIEW`
2. `SMOKE_APP_URL`

### URL de smoke (prod)
1. `SMOKE_APP_URL_PROD`
2. `SMOKE_APP_URL`

### Secret de cron (preview/prod)
1. `CRON_SECRET`
2. `VERCEL_CRON_SECRET`
3. `CONTROL_ROOM_SECRET`

## Matriz operacional final

| Ambiente | Env obrigatoria | Fallback aceito | Erro emitido se faltar/invalida |
|---|---|---|---|
| `preview` (`predeploy:preview`) | `SMOKE_APP_URL_PREVIEW` ou `SMOKE_APP_URL` | `SMOKE_APP_URL` quando `SMOKE_APP_URL_PREVIEW` vazio | `Missing smoke URL for preview. Set SMOKE_APP_URL_PREVIEW or SMOKE_APP_URL.` |
| `prod` (`predeploy:prod`) | `SMOKE_APP_URL_PROD` ou `SMOKE_APP_URL` | `SMOKE_APP_URL` quando `SMOKE_APP_URL_PROD` vazio | `Missing smoke URL for prod. Set SMOKE_APP_URL_PROD or SMOKE_APP_URL.` |
| `preview` e `prod` | um de: `CRON_SECRET`, `VERCEL_CRON_SECRET`, `CONTROL_ROOM_SECRET` | ordem de prioridade acima | `Missing cron secret. Set CRON_SECRET, VERCEL_CRON_SECRET, or CONTROL_ROOM_SECRET.` |
| `preview` e `prod` | URL remota (nao localhost) | sem fallback para localhost | `Invalid remote smoke URL for <target>: <url>. Use a remote preview/prod URL.` |
| todos os modos do smoke | `NEXT_PUBLIC_SUPABASE_URL` ou `SUPABASE_URL` | `SUPABASE_URL` | `Missing required env vars: NEXT_PUBLIC_SUPABASE_URL or SUPABASE_URL` |
| todos os modos do smoke | `NEXT_PUBLIC_SUPABASE_ANON_KEY` ou `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `Missing required env vars: NEXT_PUBLIC_SUPABASE_ANON_KEY or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` |
| todos os modos do smoke | `SUPABASE_SERVICE_ROLE_KEY` | sem fallback | `Missing required env vars: SUPABASE_SERVICE_ROLE_KEY` |

## Contratos validados explicitamente

1. `external_order_id = trk:{tracking_id}` no fluxo canonico.
2. Bloqueio em `/api/track` (bot UA) nao gera sessao nem clique orfao.
3. `/api/radar` nao fica vazio silencioso quando existe dado de serving (`overview.total_ads > 0`).

## Como interpretar falha

- `contract_violation_external_order_id`:
  fluxo de order canonica perdeu bridge do tracking.
- `contract_violation_blocked_track_orphan_write`:
  bloqueio de track escreveu sessao/click indevido.
- `contract_violation_radar_empty_with_serving_data`:
  dashboard/serving tem dado e radar veio vazio.
- `contract_violation_radar_empty_silent`:
  radar vazio sem warning explicito.

No sucesso, o script imprime:

- `GATE summary`
- lista de checks com `[PASS]`
- `smoke_tracking_spine_gate_total_checks`
