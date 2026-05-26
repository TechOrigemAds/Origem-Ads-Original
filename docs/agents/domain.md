# Domain docs

This repo is configured as single-context.

## Primary sources

- `CONTEXT.md` at the repo root (primary domain glossary and rules)
- `docs/adr/` for architectural decisions

## Consumer rules for skills

- Read `CONTEXT.md` first when it exists.
- Read relevant ADRs in `docs/adr/` before proposing architecture changes.
- Do not override project contracts defined in `AGENTS.md`, `CLAUDE.md`, `CONTEXT.md`, or ADRs.
- If a term is missing from `CONTEXT.md`, prefer existing repo vocabulary and flag the gap explicitly.