# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

---

## Project Overview

Origem Ads is a B2B SaaS attribution and decision platform for businesses that advertise online and sell via WhatsApp. It tells users **what to scale, adjust, or pause** by tracking the full chain from ad click to sale. The product is oriented entirely toward proving attribution truthfulness — not displaying pretty metrics.

---

## Commands

```bash
# Development
npm run dev              # Start dev server (Turbopack)
npm run dev:stable       # Alternative stable dev mode

# Build & Quality
npm run build
npm run lint

# Smoke tests (integration validation — not unit tests)
npm run smoke:tracking-spine          # Core chain validation
npm run smoke:webhook-sale            # Sale webhook
npm run smoke:sales-sources-api       # Sales sources
npm run smoke:receipt-minimal         # Receipt flow
npm run smoke:receipt-radar-e2e       # Full radar E2E

# Deployment gates (must pass before deploy)
npm run predeploy:preview
npm run predeploy:prod
npm run gate:tracking-attribution:canonical

# Deploy
npm run deploy:preview
npm run deploy:prod
```

---

## Architecture

**Stack:** Next.js 16 (App Router) + React 19 + TypeScript + Supabase (Postgres) + Vercel  
**Styling:** Tailwind CSS v4 with CSS variables from `app/landing-theme.css`  
**Billing:** Stripe (`lib/billingConfig.ts`, `lib/billing/`)  
**Rate limiting:** Upstash Redis (`lib/rate-limit.ts`, `proxy.ts`)  
**Path alias:** `@/*` maps to project root

### The Tracking Spine

The core of the system is a chain that must be end-to-end provable:

```
tracking_link → tracking_session → click_event → identity → order → attribution_result → /api/radar → dashboard
```

Nothing is "done" until this chain works with real data. UI rendering, a `200` response, or a non-empty table in isolation is **not proof**.

**Key files for the spine:**
- `app/r/[slug]/` — public redirect route (creates `tracking_session` + `click_event`, then redirects)
- `lib/radar-serving.ts` — core attribution serving logic (~37KB)
- `app/api/radar/` — attribution query endpoint
- `app/api/track/` — click tracking
- `app/api/sale/` — sale/order ingestion
- `app/api/attribution/` — attribution calculation
- `app/api/receipt/` — order receipts

**Routing discipline for `/r/[slug]`:**
1. Fetch `tracking_link` by slug
2. Create `tracking_session` (critical — failure here is a blocking failure)
3. Attempt `click_event` (best-effort — must not block redirect)
4. Redirect

### Tenant Discipline

`tenant_id` **must never be trusted from the client**. Always resolve on the backend from:
- Authenticated session
- Secure internal context
- Existing canonical functions in the project

### Supabase Clients

- `lib/supabase/server.ts` — SSR client (cookie-based sessions, for server components and API routes)
- `lib/supabase.ts` — browser client (for client-side queries, RLS enforced)
- `lib/supabase-admin.ts` — admin client with service role key (bypasses RLS, server-only)

### Authentication & Flow

Auth uses Supabase with email/password, Google OAuth, and phone verification.

The official product flow is:
```
landing → pricing → auth → onboarding → first origin → limited preview → paywall → billing → dashboard
```

Rules:
- No parallel paths that bypass the paywall
- New users never go directly to the full dashboard
- `tenant_capabilities` is the canonical source for plan-based gating — always server-side

### Visual Identity

All auth, password recovery, onboarding, and product-entry screens must be a direct continuation of the landing page. Creating a parallel visual identity for these screens is prohibited.

Design tokens live in `lib/theme/landing-theme.ts` and `app/landing-theme.css`. Screens must use `--oa-*` CSS variables. Every new auth/entry surface must pass: *"Does this look like the same product shown on the landing?"*

---

## Discipline Rules

These are non-negotiable when making changes:

1. **No cosmetic changes** until the tracking spine is proven.
2. **No new abstractions** without necessity.
3. **No broad refactors** to fix a localized bug — minimum patch only.
4. **No silent fallbacks** that mask tracking failures.
5. **No success declarations** without verifiable evidence.
6. **No competing revenue sources** — define one canonical source (`sales` vs `orders`) and use it.
7. **No mock/fallback data** in `/api/radar` or dashboard — if the chain is empty, show that explicitly.
8. **Prefer the smallest, safest, most reversible patch** when there's ambiguity.
9. **Validate in the database** — don't assume the app is correct because a route returned `200`.

---

## Definition of Done

A feature or fix is only complete when this sequence is provable with real data:

1. Create `tracking_link`
2. Access `/r/[slug]`
3. `tracking_session` persists
4. `click_event` persists
5. Order registered and linkable
6. `attribution_result` generated
7. `/api/radar` returns real data
8. Dashboard reflects the same truth

---

## Environment Variables

See `.env.example` for the full list (~57 variables). Key groups:
- `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` / `SUPABASE_SERVICE_ROLE_KEY`
- `STRIPE_SECRET_KEY` + plan price IDs
- `META_APP_ID` / `META_APP_SECRET` / `META_REDIRECT_URI`
- `CRON_SECRET` / `CONTROL_ROOM_SECRET`
- `SALES_SOURCE_SECRET_PEPPER` — HMAC key for `POST /api/sales-sources`
- Upstash Redis credentials for rate limiting

---

## Agent skills

Claude may use agent skills as workflow aids, but repository authority remains defined by `AGENTS.md`.

Skills must not override:
- Origem Ads project rules
- `AGENTS.md`
- this `CLAUDE.md`
- `CONTEXT.md`
- ADRs in `docs/adr/`
- existing product contracts
- validated behavior

### Issue tracker

Issues are managed through GitHub Issues using `gh`. See `docs/agents/issue-tracker.md`.

### Triage labels

Triage uses the canonical labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Domain context uses the `single-context` layout: primary context in root `CONTEXT.md`, with ADRs in `docs/adr/`. See `docs/agents/domain.md`.
