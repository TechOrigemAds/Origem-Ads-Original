# OpFlow Task — Origem Ads

## 1. Objetivo

* O que será feito.
* O que NÃO será feito.

## 2. Fase OpFlow

Marcar uma:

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

Motivo:

## 4. Escopo permitido

* Arquivos/superfícies permitidos:
* Limite de arquivos:
* Pode criar arquivo novo?
* Pode alterar código?
* Pode alterar schema?

## 5. Escopo proibido

Checklist obrigatório:

* [ ] Não alterar tracking spine sem prompt próprio
* [ ] Não alterar attribution sem prompt próprio
* [ ] Não alterar orders sem prompt próprio
* [ ] Não alterar billing/paywall sem prompt próprio
* [ ] Não alterar tenant resolution sem prompt próprio
* [ ] Não alterar preview/dashboard gates sem prompt próprio
* [ ] Não criar fonte paralela de revenue
* [ ] Não criar attribution paralelo
* [ ] Não criar radar paralelo
* [ ] Não aceitar tenant_id público
* [ ] Não chamar endpoints reais sem autorização explícita
* [ ] Não rodar Supabase/db push/migration repair sem prompt próprio

## 6. Contratos canônicos a preservar

* Jornada: Landing → Auth → /dashboard/tracking-links/new → /preview → /paywall → /dashboard/radar
* Tracking: tracking_links → tracking_sessions/click_events → orders → attribution_results → radar
* Supabase é fonte de verdade
* Integrações externas são auxiliares, não fontes canônicas
* AGENTS.md e contratos do projeto prevalecem sobre o template

## 7. Arquivos relevantes

* Ler antes:
* Não tocar:
* Arquivos esperados no diff:

## 8. Comandos de mapeamento

```txt
git status --short
git branch --show-current
git log --oneline -8
```

Adicionar `rg` específicos da tarefa.

## 9. Validações obrigatórias

* [ ] git status --short
* [ ] git diff --stat
* [ ] git diff --check
* [ ] diff auditável dos arquivos alterados

Validações específicas:

## 10. Critérios de aprovação

* [ ] Escopo respeitado
* [ ] Validações passaram
* [ ] Diff auditável
* [ ] Nenhum contrato canônico quebrado
* [ ] Riscos remanescentes declarados

## 11. Critérios de reprovação

* [ ] Alterou arquivo fora do escopo
* [ ] Omitiu validação obrigatória
* [ ] Criou fonte paralela de verdade
* [ ] Tocou zona crítica sem contrato
* [ ] Usou validação narrativa sem prova

## 12. Resultado esperado do Codex

* Estado final:
* Arquivos alterados:
* Resumo:
* Diff:
* Validações:
* Riscos:
* Commit:
