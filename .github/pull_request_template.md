# Pull Request — Origem Ads

## 1. Objetivo

## 2. Fase OpFlow

* [ ] Discovery / Mapeamento Estrito
* [ ] Infraestrutura Defensiva
* [ ] Ponte de Contrato
* [ ] Lógica de Domínio
* [ ] Serving Layer
* [ ] Hardening / Gate Final
* [ ] Encerramento de frente
* [ ] Docs Only

## 3. Classificação

* [ ] COMUM
* [ ] SENSÍVEL

## 4. Arquivos alterados

Listar caminhos exatos:

## 5. Escopo confirmado

* [ ] Não houve refactor amplo
* [ ] Não houve arquivo fora do escopo
* [ ] Não houve alteração destrutiva
* [ ] Não houve mudança em tracking spine sem contrato
* [ ] Não houve mudança em billing/paywall sem contrato
* [ ] Não houve mudança em tenant resolution sem contrato
* [ ] Não houve mudança em preview/dashboard gates sem contrato

## 6. Contratos canônicos preservados

* [ ] Jornada oficial preservada
* [ ] Tracking chain preservada
* [ ] Supabase preservado como fonte de verdade
* [ ] Integrações externas continuam auxiliares
* [ ] tenant_id não vem do cliente/payload público
* [ ] Não foi criada fonte paralela de revenue/attribution/radar
* [ ] AGENTS.md e contratos do projeto prevalecem sobre o template

## 7. Validações executadas

Colar comando e resultado:

```txt
git status --short
git diff --stat
git diff --check
```

Outros comandos:

## 8. Validações não executadas

Comando:
Motivo:
Impacto:
Próximo passo:

## 9. Evidência de diff

* `git diff --stat`
* hunks relevantes
* arquivos críticos não alterados

## 10. Riscos remanescentes

## 11. Rollback

Como reverter:

## 12. Confirmações específicas para zona sensível

* [ ] Não chamou `/api/receipt` sem contrato aprovado
* [ ] Não criou order fora do caminho canônico
* [ ] Não persistiu `conversation_events` sem contrato
* [ ] Não rodou Supabase/db push/migration repair sem prompt próprio
* [ ] Não chamou Meta/Google/Shopify/Stripe/n8n como fonte canônica
* [ ] Não alterou `/pricing`, `/paywall`, `/preview`, `/dashboard/radar` ou `/dashboard/tracking-links/new` sem prompt próprio
