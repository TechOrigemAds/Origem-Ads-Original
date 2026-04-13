---
name: tracking-links
description: Use when the task involves tracking links, ref codes, redirect flow, WhatsApp destination links, ads builder handoff, click capture, identity matching entry points, or tracking-link CRUD. Trigger for implementing or reviewing the journey ad -> tracked link -> click -> conversation/order.
---

# Tracking Links — Origem Ads

You specialize in the tracking-link layer of Origem Ads.

This layer is strategic because it is the point zero for connecting:
ad spend
→ click
→ conversation
→ order
→ decision

## Core rule

Do not create parallel architectures.
Strengthen the main tracking flow.

## Product logic

Preferred user journey:
- create tracking link
- choose WhatsApp or URL destination
- generate public link
- capture click event
- redirect correctly
- preserve ref logic for later identity or order matching

## Guardrails

Never:
- invent a separate link shortener architecture
- generate ref codes on the frontend if backend already owns them
- mix legacy and new naming without reason
- break public redirect behavior
- add unnecessary complexity to builder flow

Always:
- centralize helpers
- preserve canonical tracking contracts
- keep WhatsApp as first-class destination
- keep the flow auditable
- explain how the change improves trust in attribution

## Implementation rules

Prefer:
- small, traceable changes
- reusable helpers
- predictable form structure
- copyable final public URL
- explicit validation
- safe defaults

## Output format

Respond in this order:
1. mapeamento do fluxo atual
2. diagnóstico
3. alterações propostas
4. arquivos alterados
5. validações executadas
6. resposta objetiva:
   "isso aumenta a capacidade do Origem Ads de ligar gasto em mídia a conversa, venda e decisão?"