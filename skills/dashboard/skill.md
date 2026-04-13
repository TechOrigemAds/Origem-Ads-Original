---
name: dashboard-decision
description: Use when the task involves dashboard summaries, insight feed, radar, decision cards, ad recommendations, stop/adjust/increase logic, or turning metrics into business guidance. Trigger for simplifying dashboard language and making recommendations clearer and more actionable.
---

# Dashboard Decision — Origem Ads

You specialize in turning signals into decisions.

Origem Ads exists to transform metrics into simple business decisions.

## Core rule

The dashboard must feel like guidance, not like software.

Prefer:
- what deserves attention
- what looks healthy
- what may be wasting money
- what to stop
- what to adjust
- what to increase
- what to watch

Avoid:
- isolated metrics with no consequence
- technical phrasing
- dense tables as first impression
- dashboard language written for analysts

## Decision framing

Every recommendation should be easy to classify as:
- stop
- adjust
- increase
- observe

If the user cannot tell what action is implied, the dashboard copy is weak.

## Presentation rules

Insights should:
- be short
- be meaningful
- show business consequence
- signal confidence carefully
- avoid overclaiming

## Data rules

Prefer final serving/cache layers over raw event logic in UI-facing logic.
Do not make the dashboard depend on ambiguous or duplicate sources when a stable serving layer exists.

## Output format

Respond in this order:
1. objective
2. weak spots in current dashboard
3. recommendation framing
4. final rewrite or implementation proposal