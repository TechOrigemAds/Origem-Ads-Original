# Data Moat v6 Core Hardening - Prompt 0

## Mandato Operacional
Trabalhar de forma cirurgica sobre o Data Moat v6 ja existente no repositorio, sem reconstruir o sistema e sem expandir escopo.

Objetivos de negocio:
- reduzir custo por conversa
- evitar inferencia repetida
- ligar conversa com resultado financeiro
- acumular sinal proprietario por tenant/setor
- preservar replay, auditoria e governanca

## Restricoes Obrigatorias
- nao reconstruir arquitetura existente
- nao criar estruturas paralelas se ja houver equivalente no v6
- nao refatorar por estetica
- nao adicionar analytics pesado
- nao adicionar conveniencias premium
- nao expandir para fase 2/3/4
- fazer apenas diffs pequenos, legiveis e retrocompativeis

## Fonte de Verdade por Camada
- message/event processing: raw/norm/serve existentes no v6
- snapshot operacional: norm.conversation_state
- features derivadas: public.conversation_features
- outcome financeiro: fluxo adaptado de public.sales
- revisao operacional: serve.review_queue

## Principio de Decisao
Implementar somente o que melhora claramente pelo menos um dos pontos:
1. custo
2. precisao operacional
3. ligacao conversa -> venda
4. reutilizacao de sinal
5. confiabilidade de replay/idempotencia

## Defaults Travados
- CLASSIFIER_MIN_CONFIDENCE = 0.65
- fallback opcional so roda em baixa confianca ou intent=other elegivel
- fallback falhando: manter resultado SQL e registrar revisao
- won/lost terminal salvo override auditado
- lost somente por outcome negativo explicito ou criterio operacional auditavel
- campos novos em APIs e sales devem ser opcionais, nullable/default-safe e compativeis com clientes antigos

## Criticos de Qualidade
- precedencia de classificacao: dedupe -> cache hit valido -> SQL deterministico -> fallback opcional -> review queue
- cache key oficial: (tenant_id, normalized_hash)
- cache guarda apenas classificacao final aceita
- replay tecnico do mesmo evento nao incrementa usage_count
- review_queue deve permanecer append-only e simples neste ciclo

## Encerramento da Etapa
Ao final de cada etapa do plano:
- listar arquivos alterados
- explicar motivo de cada mudanca
- destacar riscos reais
- explicitar o que ficou fora de escopo

Prompt 0 concluido: baseline operacional travado para execucao dos prompts seguintes.
